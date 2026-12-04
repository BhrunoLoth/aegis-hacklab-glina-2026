/**
 * EP-04 — Execução EVM REAL e LOCAL do token de referência (EDR em processo, Hardhat 3) com comparação
 * caso a caso contra o modelo semântico da EP-04A (packages/core/src/tx/effects-model.ts).
 *
 * Isolamento e restauração: cada caso roda entre evm_snapshot e evm_revert; o estado inicial é conferido
 * depois de cada restauração. Nada sai da máquina (guarda de fetch). Contas = contas de teste públicas do
 * simulador. Grava:
 *   evidence/ep04-evm/observations.json  (registro estruturado; exibido na demo como EVIDÊNCIA REGISTRADA)
 *   evidence/ep04-evm/execution.json     (resumo no schema de evidência)
 * Uso: npm run evm:execution --prefix contracts   (exige `npx hardhat build` antes)
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { simulateErc20, type EffectCall, type TokenState } from "../../packages/core/src/tx/effects-model.ts";
import { writeFileAtomic } from "../../tools/lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../../tools/lib/evidence.ts";
import { externalAttempts, gitCommit, json, loadArtifact, lockVersions, maskImmutables, repoRoot } from "./lib.ts";

const { network } = await import("hardhat");
const { createPublicClient, createTestClient, createWalletClient, custom, decodeErrorResult, encodeFunctionData, getAddress, keccak256, maxUint256 } = await import("viem");

type Addr = `0x${string}`;
export const EVM_LABEL = "Execução EVM local registrada (EDR em processo) — não é execução ao vivo nem estado atual de blockchain pública";

const conn = await network.connect();
const transport = custom(conn.provider);
const pub = createPublicClient({ transport });
const test = createTestClient({ mode: "hardhat", transport });
const art = loadArtifact("AegisReferenceToken");
const abi = art.abi as never;

const accounts = ((await conn.provider.request({ method: "eth_accounts" })) as Addr[]).map((a) => getAddress(a));
const [deployer, investidor, spender, destinatario, terceiro] = accounts as [Addr, Addr, Addr, Addr, Addr];
const SUPPLY = 5_000_000_000n; // 5.000,000000 aBRL-REF (6 decimais), mesmo estado fictício da interface

const deployHash = await createWalletClient({ account: deployer, transport }).deployContract({ abi, bytecode: art.bytecode, args: [investidor, SUPPLY], chain: null });
const deployReceipt = await pub.waitForTransactionReceipt({ hash: deployHash });
const token = deployReceipt.contractAddress as Addr;
const runtimeCode = (await pub.getCode({ address: token })) as `0x${string}`;
const chainId = await pub.getChainId();

type Call =
  | { fn: "transfer"; from: Addr; to: Addr; amount: bigint }
  | { fn: "approve"; from: Addr; spender: Addr; amount: bigint }
  | { fn: "transferFrom"; from: Addr; owner: Addr; to: Addr; amount: bigint }
  | { fn: "raw"; from: Addr; data: `0x${string}`; note: string };

interface CaseDef {
  id: string;
  title: string;
  setup?: Call[];
  call: Call;
  watchBalances: Addr[];
  watchAllowances: Array<[Addr, Addr]>;
}

const ZERO = "0x0000000000000000000000000000000000000000" as Addr;
const names: Record<string, string> = { [investidor]: "investidor", [spender]: "spender", [destinatario]: "destinatario", [terceiro]: "terceiro", [ZERO]: "endereco_zero" };
const label = (a: Addr) => names[getAddress(a)] ?? a;

function dataOf(c: Call): `0x${string}` {
  switch (c.fn) {
    case "transfer":
      return encodeFunctionData({ abi, functionName: "transfer", args: [c.to, c.amount] } as never);
    case "approve":
      return encodeFunctionData({ abi, functionName: "approve", args: [c.spender, c.amount] } as never);
    case "transferFrom":
      return encodeFunctionData({ abi, functionName: "transferFrom", args: [c.owner, c.to, c.amount] } as never);
    case "raw":
      return c.data;
  }
}

/** Procura, em profundidade limitada, o campo transactionHash no erro devolvido pelo simulador. */
function findTxHash(e: unknown, depth = 0, seen = new Set<unknown>()): `0x${string}` | undefined {
  if (!e || typeof e !== "object" || depth > 8 || seen.has(e)) return undefined;
  seen.add(e);
  const o = e as Record<string, unknown>;
  if (typeof o.transactionHash === "string" && /^0x[0-9a-f]{64}$/i.test(o.transactionHash)) return o.transactionHash as `0x${string}`;
  for (const k of ["cause", "data", "error", "details"]) {
    const found = findTxHash(o[k], depth + 1, seen);
    if (found) return found;
  }
  return undefined;
}

async function exec(c: Call) {
  const data = dataOf(c);
  let revertError: string | null = null;
  try {
    await pub.call({ account: c.from, to: token, data });
  } catch (e) {
    const raw = (e as { walk?: (f: (x: unknown) => boolean) => unknown }).walk?.((x) => typeof (x as { data?: unknown }).data === "string") as { data?: `0x${string}` } | undefined;
    try {
      revertError = raw?.data && raw.data !== "0x" ? decodeErrorResult({ abi, data: raw.data }).errorName : "revert sem dados (decodificação de ABI falhou)";
    } catch {
      revertError = "revert não decodificado";
    }
  }
  // gás fixo: a transação é minerada mesmo quando reverte, e o recibo registra o status
  // O simulador minera a transação revertida e devolve erro com o hash: o recibo é lido mesmo assim.
  let hash: `0x${string}`;
  try {
    hash = await createWalletClient({ account: c.from, transport }).sendTransaction({ to: token, data, gas: 200_000n, chain: null });
  } catch (e) {
    const h = findTxHash(e);
    if (!h) throw e;
    hash = h;
  }
  const r = await pub.waitForTransactionReceipt({ hash });
  return { hash, status: r.status, blockNumber: r.blockNumber, gasUsed: r.gasUsed, revertError };
}

const bal = (a: Addr) => pub.readContract({ address: token, abi, functionName: "balanceOf", args: [a] } as never) as Promise<bigint>;
const alw = (o: Addr, s: Addr) => pub.readContract({ address: token, abi, functionName: "allowance", args: [o, s] } as never) as Promise<bigint>;

async function measure(d: CaseDef) {
  const balances: Record<string, bigint> = {};
  const allowances: Record<string, bigint> = {};
  for (const a of d.watchBalances) balances[label(a)] = await bal(a);
  for (const [o, s] of d.watchAllowances) allowances[`${label(o)}→${label(s)}`] = await alw(o, s);
  return { balances, allowances };
}

function modelCall(c: Call): EffectCall | null {
  switch (c.fn) {
    case "transfer":
      return { functionName: "transfer", sender: c.from, to: c.to, amount: c.amount };
    case "approve":
      return { functionName: "approve", sender: c.from, spender: c.spender, amount: c.amount };
    case "transferFrom":
      return { functionName: "transferFrom", sender: c.from, from: c.owner, to: c.to, amount: c.amount };
    case "raw":
      return null;
  }
}

const M = (n: number) => BigInt(n) * 1_000_000n;
const CASES: CaseDef[] = [
  { id: "C01", title: "transfer de 1.500 aBRL-REF", call: { fn: "transfer", from: investidor, to: destinatario, amount: M(1500) }, watchBalances: [investidor, destinatario], watchAllowances: [] },
  { id: "C02", title: "transfer acima do saldo (5.000,000001)", call: { fn: "transfer", from: investidor, to: destinatario, amount: SUPPLY + 1n }, watchBalances: [investidor, destinatario], watchAllowances: [] },
  { id: "C03", title: "transfer do saldo exato (fronteira)", call: { fn: "transfer", from: investidor, to: destinatario, amount: SUPPLY }, watchBalances: [investidor, destinatario], watchAllowances: [] },
  { id: "C04", title: "transfer de valor zero (fronteira)", call: { fn: "transfer", from: investidor, to: destinatario, amount: 0n }, watchBalances: [investidor, destinatario], watchAllowances: [] },
  { id: "C05", title: "transfer para o endereço zero (parâmetro inválido)", call: { fn: "transfer", from: investidor, to: ZERO, amount: 1n }, watchBalances: [investidor], watchAllowances: [] },
  { id: "C06", title: "approve limitado de 2.000 (nenhum saldo se move)", call: { fn: "approve", from: investidor, spender, amount: M(2000) }, watchBalances: [investidor, spender], watchAllowances: [[investidor, spender]] },
  { id: "C07", title: "approve de 300 depois de 2.000 (substitui, não soma)", setup: [{ fn: "approve", from: investidor, spender, amount: M(2000) }], call: { fn: "approve", from: investidor, spender, amount: M(300) }, watchBalances: [investidor], watchAllowances: [[investidor, spender]] },
  { id: "C08", title: "approve ilimitado (2^256-1): autoriza, mas não movimenta", call: { fn: "approve", from: investidor, spender, amount: maxUint256 }, watchBalances: [investidor, spender], watchAllowances: [[investidor, spender]] },
  { id: "C09", title: "approve(0) revoga permissão ilimitada", setup: [{ fn: "approve", from: investidor, spender, amount: maxUint256 }], call: { fn: "approve", from: investidor, spender, amount: 0n }, watchBalances: [investidor], watchAllowances: [[investidor, spender]] },
  { id: "C10", title: "approve para o endereço zero (parâmetro inválido)", call: { fn: "approve", from: investidor, spender: ZERO, amount: 1n }, watchBalances: [investidor], watchAllowances: [] },
  { id: "C11", title: "transferFrom com permissão ilimitada: movimentação efetiva de todo o saldo", setup: [{ fn: "approve", from: investidor, spender, amount: maxUint256 }], call: { fn: "transferFrom", from: spender, owner: investidor, to: terceiro, amount: SUPPLY }, watchBalances: [investidor, terceiro], watchAllowances: [[investidor, spender]] },
  { id: "C12", title: "transferFrom consome permissão limitada (1.000 → 600)", setup: [{ fn: "approve", from: investidor, spender, amount: M(1000) }], call: { fn: "transferFrom", from: spender, owner: investidor, to: terceiro, amount: M(400) }, watchBalances: [investidor, terceiro], watchAllowances: [[investidor, spender]] },
  { id: "C13", title: "transferFrom acima da permissão (revertida)", setup: [{ fn: "approve", from: investidor, spender, amount: M(10) }], call: { fn: "transferFrom", from: spender, owner: investidor, to: terceiro, amount: M(10) + 1n }, watchBalances: [investidor, terceiro], watchAllowances: [[investidor, spender]] },
  { id: "C14", title: "transferFrom acima do saldo com permissão ilimitada (revertida)", setup: [{ fn: "approve", from: investidor, spender, amount: maxUint256 }], call: { fn: "transferFrom", from: spender, owner: investidor, to: terceiro, amount: SUPPLY + 1n }, watchBalances: [investidor, terceiro], watchAllowances: [[investidor, spender]] },
  { id: "C15", title: "transferFrom sem nenhuma permissão (revertida)", call: { fn: "transferFrom", from: spender, owner: investidor, to: terceiro, amount: 1n }, watchBalances: [investidor, terceiro], watchAllowances: [[investidor, spender]] },
  {
    id: "C16",
    title: "calldata truncada para transfer (parâmetros malformados)",
    call: { fn: "raw", from: investidor, data: "0xa9059cbb0000", note: "seletor de transfer com argumentos incompletos" },
    watchBalances: [investidor, destinatario],
    watchAllowances: [],
  },
];

const initial = await measure({ id: "-", title: "-", call: CASES[0]?.call as Call, watchBalances: [investidor, spender, destinatario, terceiro], watchAllowances: [[investidor, spender]] });
const rows = [];
for (const d of CASES) {
  const snap = await test.snapshot();
  for (const s of d.setup ?? []) {
    const r = await exec(s);
    if (r.status !== "success") throw new Error(`${d.id}: preparação falhou`);
  }
  const before = await measure(d);
  const tx = await exec(d.call);
  const after = await measure(d);

  // Modelo semântico sobre o MESMO estado medido antes da chamada.
  const state: TokenState = { balances: {}, allowances: {} };
  for (const a of d.watchBalances) state.balances[a.toLowerCase()] = await (async () => before.balances[label(a)] as bigint)();
  for (const [o, s] of d.watchAllowances) state.allowances[`${o.toLowerCase()}:${s.toLowerCase()}`] = before.allowances[`${label(o)}→${label(s)}`] as bigint;
  const mc = modelCall(d.call);
  const model = mc ? simulateErc20(state, mc) : null;
  const modelAfter = { balances: {} as Record<string, bigint>, allowances: {} as Record<string, bigint> };
  for (const a of d.watchBalances) modelAfter.balances[label(a)] = model ? (model.after.balances[a.toLowerCase()] ?? 0n) : (before.balances[label(a)] as bigint);
  for (const [o, s] of d.watchAllowances) modelAfter.allowances[`${label(o)}→${label(s)}`] = model ? (model.after.allowances[`${o.toLowerCase()}:${s.toLowerCase()}`] ?? 0n) : (before.allowances[`${label(o)}→${label(s)}`] as bigint);
  const modelStatus = model ? model.status : "NAO_MODELADO";
  const statusAgrees = tx.status === "success" ? modelStatus === "APLICADO" : modelStatus !== "APLICADO";
  const stateAgrees = json(after) === json(modelAfter);
  const divergences: string[] = [];
  if (!statusAgrees) divergences.push(`status: EVM ${tx.status}, modelo ${modelStatus}`);
  if (!stateAgrees) divergences.push(`estado: EVM ${json(after)} × modelo ${json(modelAfter)}`);

  await test.revert({ id: snap });
  const restored = json(await measure({ ...d, watchBalances: [investidor, spender, destinatario, terceiro], watchAllowances: [[investidor, spender]] })) === json(initial);
  rows.push({
    id: d.id,
    title: d.title,
    call: { fn: d.call.fn, from: label(d.call.from), ...("to" in d.call ? { to: label(d.call.to) } : {}), ...("spender" in d.call ? { spender: label(d.call.spender) } : {}), ...("owner" in d.call ? { owner: label(d.call.owner) } : {}), ...("amount" in d.call ? { amount: d.call.amount === maxUint256 ? "2^256-1" : d.call.amount.toString() } : {}), ...("note" in d.call ? { note: d.call.note } : {}) },
    setup: (d.setup ?? []).map((s) => `${s.fn}(${"spender" in s ? label(s.spender) : ""}, ${"amount" in s ? (s.amount === maxUint256 ? "2^256-1" : s.amount.toString()) : ""})`),
    receipt: { txHash: tx.hash, status: tx.status, blockNumber: tx.blockNumber, gasUsed: tx.gasUsed, revertError: tx.revertError },
    before,
    after,
    model: { status: modelStatus, after: modelAfter },
    agrees: statusAgrees && stateAgrees,
    divergences,
    restoredToInitialState: restored,
  });
}
await conn.close();

const versions = lockVersions();
const commit = gitCommit();
const outDir = join(repoRoot, "evidence", "ep04-evm");
mkdirSync(outDir, { recursive: true });
const observations = {
  schema: "aegis.evm-observations/v1",
  label: EVM_LABEL,
  commit,
  timestamp: new Date().toISOString(),
  engine: { runtime: "EDR em processo (Hardhat 3, rede simulada)", hardhat: versions.hardhat, edr: versions.edr, viem: versions.viem, chainId },
  compiler: art.compiler,
  contract: {
    name: art.contractName,
    source: `contracts/${art.sourceName}`,
    sourceSha256: art.sourceSha256,
    creationBytecodeKeccak256: keccak256(art.bytecode),
    runtimeBytecodeKeccak256: keccak256(runtimeCode),
    runtimeMatchesArtifact: maskImmutables(runtimeCode, art.immutableReferences).toLowerCase() === art.deployedBytecode.toLowerCase(),
    immutablesNote: "comparação com posições de immutables (totalSupply) zeradas, conforme immutableReferences do compilador",
    address: token,
    deployTxHash: deployHash,
  },
  accounts: { note: "Contas de teste PÚBLICAS do simulador Hardhat (nunca usar fora do simulador)", investidor, spender, destinatario, terceiro },
  initialState: initial,
  isolation: "evm_snapshot antes de cada caso e evm_revert depois; estado inicial conferido após cada restauração",
  cases: rows,
  summary: { cases: rows.length, agreements: rows.filter((r) => r.agrees).length, divergences: rows.filter((r) => !r.agrees).map((r) => r.id), allRestored: rows.every((r) => r.restoredToInitialState), externalRequests: externalAttempts.length },
  limitations: [
    "Token de referência próprio: o resultado não vale para contratos arbitrários (taxas, bloqueios, hooks, proxies, retorno sem revert).",
    "Rede simulada local (chainId 31337): não representa o estado atual de nenhuma blockchain pública.",
    "Evidência registrada: a demonstração pública exibe este registro; nenhuma EVM é distribuída nem executada no navegador.",
  ],
};
writeFileAtomic(join(outDir, "observations.json"), `${json(observations)}\n`);

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep04-evm-execution",
  stage: "EP-04",
  scenario: `${EVM_LABEL}. Token ${art.contractName} (solc ${art.compiler.longVersion}), ${rows.length} casos com snapshot/revert, comparados ao modelo semântico`,
  commit,
  timestamp: observations.timestamp,
  tools: { node: process.versions.node, hardhat: versions.hardhat, edr: versions.edr, viem: versions.viem, solc: art.compiler.longVersion },
  results: [
    { check: "binário do solc confere com a lista oficial (sha256)", status: art.compiler.binarySha256 !== null && art.compiler.binarySha256 === art.compiler.officialListSha256 ? "PASS" : "FAIL", detail: `${art.compiler.binary}: ${art.compiler.binarySha256?.slice(0, 16) ?? "?"}…` },
    { check: "bytecode implantado = artefato compilado", status: observations.contract.runtimeMatchesArtifact ? "PASS" : "FAIL", detail: `runtime keccak ${observations.contract.runtimeBytecodeKeccak256.slice(0, 18)}…` },
    ...rows.map((r) => ({
      check: `${r.id} ${r.title}`,
      status: r.agrees && r.restoredToInitialState ? ("PASS" as const) : ("FAIL" as const),
      detail: `EVM ${r.receipt.status}${r.receipt.revertError ? ` (${r.receipt.revertError})` : ""}; modelo ${r.model.status}; ${r.agrees ? "concorda" : r.divergences.join("; ")}`,
    })),
    { check: "nenhuma requisição externa (fetch)", status: externalAttempts.length === 0 ? "PASS" : "FAIL", detail: String(externalAttempts.length) },
  ],
  limitations: observations.limitations,
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(outDir, "execution.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of evidence.results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
if (evidence.results.some((r) => r.status === "FAIL")) process.exitCode = 1;
