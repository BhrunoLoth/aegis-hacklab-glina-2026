/**
 * Preparação da publicação em REDE DE TESTE Sepolia (chainId 11155111). Ativos fictícios; ETH de teste sem valor.
 *
 * Modos:
 *   --plan        (padrão) mede o gás de cada operação prevista na EVM LOCAL (EDR) com o mesmo bytecode e grava
 *                 evidence/sepolia/plan.json com cenários de custo. Nenhuma conexão externa.
 *   --new-wallet  gera a carteira DEDICADA de teste em ~/.aegis-d10-keys/sepolia/publisher.key (fora do repositório,
 *                 ACL só do usuário) se ainda não existir. Mostra apenas o endereço. Nunca imprime a chave.
 *   --execute --rpc <url> [--rpc <url2>] --confirm "AUTORIZO PUBLICACAO SEPOLIA"
 *                 executa as operações na Sepolia. Exige aprovação operacional do participante, confere a rede em
 *                 todos os provedores e o saldo antes de enviar, e grava evidence/sepolia/deployment.json.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { restrictToCurrentUser } from "../../tools/issuer/keys.ts";
import { writeFileAtomic } from "../../tools/lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../../tools/lib/evidence.ts";
import { REGISTRY_DOMAIN_LOCAL } from "../../packages/core/src/trust/eip712.ts";
import { allowExternalHosts, gitCommit, loadArtifact, lockVersions, repoRoot } from "./lib.ts";

const { createPublicClient, createWalletClient, custom, encodeFunctionData, formatEther, getAddress, http, keccak256 } = await import("viem");
const { generatePrivateKey, privateKeyToAccount } = await import("viem/accounts");

type Addr = `0x${string}`;
type Hex = `0x${string}`;
export const SEPOLIA_CHAIN_ID = 11155111;
export const SEPOLIA_CONFIRMATION = "AUTORIZO PUBLICACAO SEPOLIA";
const KEY_DIR = join(process.env.AEGIS_SEPOLIA_KEY_DIR ?? join(homedir(), ".aegis-d10-keys", "sepolia"));
const KEY_FILE = join(KEY_DIR, "publisher.key");
/** Destinatário e spender FICTÍCIOS (sem chave conhecida): só demonstram a semântica on-chain. */
const FICT_SPENDER = getAddress("0x000000000000000000000000000000000000ae61");
const FICT_RECIPIENT = getAddress("0x000000000000000000000000000000000000b0b0");
const SUPPLY = 5_000_000_000n;

const args = process.argv.slice(2);
const has = (f: string) => args.includes(`--${f}`);
const all = (f: string) => args.flatMap((a, i) => (a === `--${f}` && args[i + 1] ? [args[i + 1] as string] : []));

const registry = loadArtifact("AegisTrustRegistry");
const token = loadArtifact("AegisReferenceToken");
const anchorJson = JSON.parse(readFileSync(join(repoRoot, "apps", "web", "public", "registry", "anchor.json"), "utf8")) as { environment: string; issuerId: string; registryVersion: number; manifestHash: Hex; issuedAt: string; expiresAt: string; signature: Hex };
const trustRoot = JSON.parse(readFileSync(join(repoRoot, "apps", "web", "src", "trust-root.json"), "utf8")) as { registryAuthority: Addr; issuerId: string; environment: string };
const sec = (x: string) => BigInt(Math.floor(Date.parse(x) / 1000));

const publisherAddress = (): Addr | null => (existsSync(KEY_FILE) ? privateKeyToAccount(readFileSync(KEY_FILE, "utf8").trim() as Hex).address : null);

/** Operações previstas, em ordem. `deps` recebe os endereços implantados nas etapas anteriores. */
function operations(publisher: Addr) {
  const regArgs = [trustRoot.registryAuthority, publisher, trustRoot.environment, trustRoot.issuerId, REGISTRY_DOMAIN_LOCAL.name, REGISTRY_DOMAIN_LOCAL.version, BigInt(REGISTRY_DOMAIN_LOCAL.chainId), REGISTRY_DOMAIN_LOCAL.salt] as const;
  return [
    { id: "deploy-registry", what: "Implantar AegisTrustRegistry (instituição = raiz de confiança de demonstração; publicador = carteira dedicada)", kind: "deploy" as const, artifact: registry, args: regArgs },
    {
      id: "publish-v5",
      what: `Ancorar o registro de demonstração v${anchorJson.registryVersion} (assinatura institucional já existente no anchor.json)`,
      kind: "call" as const,
      target: "registry" as const,
      data: encodeFunctionData({ abi: registry.abi as never, functionName: "publish", args: [BigInt(anchorJson.registryVersion), anchorJson.manifestHash, sec(anchorJson.issuedAt), sec(anchorJson.expiresAt), anchorJson.signature] } as never),
    },
    { id: "deploy-token", what: "Implantar AegisReferenceToken fictício (5.000 aBRL-REF para a carteira dedicada)", kind: "deploy" as const, artifact: token, args: [publisher, SUPPLY] as const },
    { id: "approve-unlimited", what: "approve ilimitado para spender fictício (autoriza, não movimenta)", kind: "call" as const, target: "token" as const, data: encodeFunctionData({ abi: token.abi as never, functionName: "approve", args: [FICT_SPENDER, 2n ** 256n - 1n] } as never) },
    { id: "approve-zero", what: "approve(0): revogação da permissão", kind: "call" as const, target: "token" as const, data: encodeFunctionData({ abi: token.abi as never, functionName: "approve", args: [FICT_SPENDER, 0n] } as never) },
    { id: "transfer", what: "transfer de 1.500 aBRL-REF para destinatário fictício", kind: "call" as const, target: "token" as const, data: encodeFunctionData({ abi: token.abi as never, functionName: "transfer", args: [FICT_RECIPIENT, 1_500_000_000n] } as never) },
  ];
}

async function runOps(pub: ReturnType<typeof createPublicClient>, wallet: ReturnType<typeof createWalletClient>, from: Addr, confirmations: number) {
  const out: Array<{ id: string; what: string; txHash: Hex; status: string; blockNumber: bigint; gasUsed: bigint; contract?: Addr; runtimeCodeKeccak256?: Hex }> = [];
  const addr: Record<string, Addr> = {};
  for (const op of operations(from)) {
    let hash: Hex;
    if (op.kind === "deploy") hash = await wallet.deployContract({ abi: op.artifact.abi as never, bytecode: op.artifact.bytecode, args: op.args as never, account: from, chain: null });
    else hash = await wallet.sendTransaction({ to: addr[op.target] as Addr, data: op.data, account: from, chain: null });
    const r = await pub.waitForTransactionReceipt({ hash, confirmations });
    if (r.status !== "success") throw new Error(`${op.id}: transação revertida (${hash})`);
    const row: (typeof out)[number] = { id: op.id, what: op.what, txHash: hash, status: r.status, blockNumber: r.blockNumber, gasUsed: r.gasUsed };
    if (op.kind === "deploy" && r.contractAddress) {
      addr[op.id === "deploy-registry" ? "registry" : "token"] = r.contractAddress;
      row.contract = r.contractAddress;
      row.runtimeCodeKeccak256 = keccak256((await pub.getCode({ address: r.contractAddress })) as Hex);
    }
    out.push(row);
  }
  return out;
}

if (has("new-wallet")) {
  if (existsSync(KEY_FILE)) {
    console.log(`Carteira dedicada já existe: ${publisherAddress()}`);
  } else {
    mkdirSync(KEY_DIR, { recursive: true });
    writeFileSync(KEY_FILE, `${generatePrivateKey()}\n`, { mode: 0o600, flag: "wx" });
    restrictToCurrentUser(KEY_FILE);
    console.log(`Carteira dedicada de TESTE criada (chave fora do repositório). Endereço: ${publisherAddress()}`);
  }
  process.exit(0);
}

if (has("execute") || has("verify")) {
  const rpcs = all("rpc");
  if (rpcs.length === 0 || !rpcs.every((u) => /^https:\/\//.test(u))) {
    console.error("Recusado: informe ao menos um --rpc https://… aprovado.");
    process.exit(2);
  }
  allowExternalHosts(rpcs); // só os provedores informados; todo o resto continua bloqueado
  const pubs = rpcs.map((u) => createPublicClient({ transport: http(u, { retryCount: 2 }) }));
  const ids = await Promise.all(pubs.map((p) => p.getChainId()));
  if (!ids.every((i) => i === SEPOLIA_CHAIN_ID)) {
    console.error(`Recusado: rede diferente da Sepolia (${ids.join(", ")}).`);
    process.exit(2);
  }
  const pub = pubs[0] as (typeof pubs)[number];
  const progressFile = join(repoRoot, "evidence", "sepolia", "deployment.progress.json");
  type Done = { id: string; what: string; txHash: Hex; status?: string; blockNumber?: string; gasUsed?: string; effectiveGasPrice?: string; contract?: Addr; runtimeCodeKeccak256?: Hex };
  const progress: { schema: string; publisher: Addr; ops: Done[] } = existsSync(progressFile) ? JSON.parse(readFileSync(progressFile, "utf8")) : { schema: "aegis.sepolia-progress/v1", publisher: publisherAddress() as Addr, ops: [] };
  const save = () => writeFileAtomic(progressFile, `${JSON.stringify(progress, null, 2)}\n`);

  if (has("execute")) {
    if (args[args.indexOf("--confirm") + 1] !== SEPOLIA_CONFIRMATION) {
      console.error(`Recusado: a execução na Sepolia exige --confirm "${SEPOLIA_CONFIRMATION}" (aprovação operacional do participante).`);
      process.exit(2);
    }
    if (!existsSync(KEY_FILE)) {
      console.error("Recusado: carteira dedicada ausente.");
      process.exit(2);
    }
    // Integridade: o bytecode a implantar tem de ser o do artefato verificado (mesmo hash do plano).
    const expected = { registry: all("registry-creation-keccak")[0], token: all("token-creation-keccak")[0] };
    if (expected.registry !== keccak256(registry.bytecode) || expected.token !== keccak256(token.bytecode)) {
      console.error(`Recusado: informe --registry-creation-keccak ${keccak256(registry.bytecode)} e --token-creation-keccak ${keccak256(token.bytecode)} (conferência explícita do bytecode).`);
      process.exit(2);
    }
    const maxEth = Number(all("max-eth")[0] ?? "0.01");
    if (!(maxEth > 0 && maxEth <= 0.05)) {
      console.error("Recusado: --max-eth deve estar entre 0 e 0,05 ETH de teste.");
      process.exit(2);
    }
    const capWei = BigInt(Math.round(maxEth * 1e9)) * 1_000_000_000n;
    const account = privateKeyToAccount(readFileSync(KEY_FILE, "utf8").trim() as Hex);
    if (progress.publisher && getAddress(progress.publisher) !== account.address) throw new Error("progresso pertence a outra carteira");
    const wallet = createWalletClient({ account, transport: http(rpcs[0] as string) });
    const balance = await pub.getBalance({ address: account.address });
    console.log(`Saldo: ${formatEther(balance)} ETH de teste; teto desta execução: ${maxEth} ETH`);
    let spent = progress.ops.reduce((s, o) => s + (o.gasUsed && o.effectiveGasPrice ? BigInt(o.gasUsed) * BigInt(o.effectiveGasPrice) : 0n), 0n);
    const addr: Record<string, Addr> = {};
    for (const o of progress.ops) if (o.contract) addr[o.id === "deploy-registry" ? "registry" : "token"] = o.contract;
    for (const op of operations(account.address)) {
      let done = progress.ops.find((o) => o.id === op.id);
      if (done?.status === "success") {
        console.log(`${op.id}: já confirmada (${done.txHash}); não será repetida`);
        continue;
      }
      if (!done) {
        // Nonce esperado = operações já enviadas; divergência indica envio fora deste controle.
        const nonce = await pub.getTransactionCount({ address: account.address, blockTag: "pending" });
        if (nonce !== progress.ops.length) throw new Error(`nonce ${nonce} difere das ${progress.ops.length} operações registradas: reconciliação manual necessária`);
        const fees = await pub.estimateFeesPerGas();
        const request = op.kind === "deploy" ? { data: (await import("viem")).encodeDeployData({ abi: op.artifact.abi, bytecode: op.artifact.bytecode, args: op.args } as never) } : { to: addr[op.target] as Addr, data: op.data };
        const gas = await pub.estimateGas({ account: account.address, ...request });
        const worst = gas * (fees.maxFeePerGas ?? 0n);
        if (spent + worst > capWei) throw new Error(`teto de ${maxEth} ETH seria excedido em ${op.id} (gasto ${formatEther(spent)}, estimativa ${formatEther(worst)})`);
        const hash = await wallet.sendTransaction({ ...request, gas: (gas * 12n) / 10n, maxFeePerGas: fees.maxFeePerGas, maxPriorityFeePerGas: fees.maxPriorityFeePerGas, chain: null } as never);
        done = { id: op.id, what: op.what, txHash: hash };
        progress.ops.push(done);
        save(); // registrado ANTES de esperar: uma queda não leva a reenvio
        console.log(`${op.id}: enviada ${hash}`);
      }
      const r = await pub.waitForTransactionReceipt({ hash: done.txHash, confirmations: 3, timeout: 600_000 });
      if (r.status !== "success") throw new Error(`${op.id}: transação revertida (${done.txHash})`);
      Object.assign(done, { status: r.status, blockNumber: r.blockNumber.toString(), gasUsed: r.gasUsed.toString(), effectiveGasPrice: r.effectiveGasPrice.toString() });
      if (op.kind === "deploy" && r.contractAddress) {
        addr[op.id === "deploy-registry" ? "registry" : "token"] = r.contractAddress;
        done.contract = r.contractAddress;
        done.runtimeCodeKeccak256 = keccak256((await pub.getCode({ address: r.contractAddress })) as Hex);
      }
      spent += r.gasUsed * r.effectiveGasPrice;
      save();
      console.log(`${op.id}: confirmada no bloco ${r.blockNumber} (gás ${r.gasUsed}, 3 confirmações)`);
    }
  }

  // Verificação independente (todos os provedores informados) — também disponível sozinha com --verify.
  const reg = progress.ops.find((o) => o.id === "deploy-registry");
  if (!reg?.contract || !reg.runtimeCodeKeccak256) {
    console.error("Sem registro implantado no progresso.");
    process.exit(1);
  }
  const { verifyRegistryFreshness, viemRegistryRpc } = await import("../../packages/core/src/anchor/registry-contract.ts");
  const fresh = await verifyRegistryFreshness(
    { registryVersion: anchorJson.registryVersion, manifestHash: anchorJson.manifestHash },
    { chainId: BigInt(SEPOLIA_CHAIN_ID), address: reg.contract, runtimeCodeHash: reg.runtimeCodeKeccak256, institution: trustRoot.registryAuthority, finality: { mode: "finalized" } },
    pubs.map((p, i) => viemRegistryRpc(p as never, new URL(rpcs[i] as string).host)),
  );
  const finalized = (await pub.getBlock({ blockTag: "finalized" })).number;
  const deployment = {
    schema: "aegis.sepolia-deployment/v1",
    network: { name: "sepolia", chainId: SEPOLIA_CHAIN_ID },
    label: "Rede de teste pública Sepolia: ativos e contas fictícios; ETH de teste sem valor",
    commit: gitCommit(),
    timestamp: new Date().toISOString(),
    publisher: progress.publisher,
    institution: trustRoot.registryAuthority,
    anchored: { registryVersion: anchorJson.registryVersion, manifestHash: anchorJson.manifestHash },
    compiler: registry.compiler.longVersion,
    creationKeccak: { registry: keccak256(registry.bytecode), referenceToken: keccak256(token.bytecode) },
    finalityPolicy: "3 confirmações para cada envio; atualidade conferida no bloco 'finalized'",
    finalizedBlockAtVerification: finalized.toString(),
    providers: rpcs.map((u) => new URL(u).host),
    operations: progress.ops,
    freshness: fresh,
  };
  writeFileAtomic(join(repoRoot, "evidence", "sepolia", "deployment.json"), `${JSON.stringify(deployment, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2)}\n`);
  console.log(`Atualidade: ${fresh.anchor} / ${fresh.freshness}${fresh.failure ? ` (${fresh.failure})` : ""}; bloco finalizado ${finalized}`);
  process.exit(0);
}

// --plan (padrão): medição LOCAL, sem rede.
const { network } = await import("hardhat");
const conn = await network.connect();
const transport = custom(conn.provider);
const pub = createPublicClient({ transport });
const [localFrom] = (await conn.provider.request({ method: "eth_accounts" })) as Addr[];
const planned = publisherAddress() ?? (localFrom as Addr);
// Na EVM local o "publicador" é a conta de teste; o gás medido não depende de qual conta envia.
const rows = await runOps(pub, createWalletClient({ account: localFrom as Addr, transport }), localFrom as Addr, 1);
await conn.close();
const totalGas = rows.reduce((s, r) => s + r.gasUsed, 0n);
const scenario = (gwei: bigint) => formatEther(totalGas * gwei * 1_000_000_000n);
const v = lockVersions();
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "sepolia-plan",
  stage: "SEPOLIA-READINESS",
  scenario: "Plano de publicação na Sepolia (chainId 11155111): gás medido na EVM LOCAL com o mesmo bytecode; nada foi enviado à rede",
  commit: gitCommit(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, hardhat: v.hardhat, edr: v.edr, viem: v.viem, solc: registry.compiler.longVersion },
  results: [
    ...rows.map((r) => ({ check: `${r.id}: ${r.what}`, status: "PASS" as const, detail: `gás medido ${r.gasUsed}` })),
    { check: "gás total previsto", status: "PASS", detail: `${totalGas} unidades; custo em ETH de teste: ${scenario(1n)} (1 gwei), ${scenario(5n)} (5 gwei), ${scenario(20n)} (20 gwei)` },
    { check: "carteira dedicada de teste", status: publisherAddress() ? "PASS" : "SKIPPED", detail: publisherAddress() ? `endereço ${planned}` : "ainda não criada (--new-wallet)" },
    { check: "código do registro e do token", status: "PASS", detail: `registro: criação keccak ${keccak256(registry.bytecode).slice(0, 18)}…, fonte sha256 ${registry.sourceSha256.slice(0, 16)}…; token: criação keccak ${keccak256(token.bytecode).slice(0, 18)}…` },
  ],
  limitations: [
    "Gás medido localmente (EDR, alvo cancun); na Sepolia o consumo deve ser igual para o mesmo bytecode e estado, mas o preço do gás varia: os custos são cenários, não cotação.",
    "Execução externa pendente de aprovação operacional do participante (rede, contrato, carteira, RPC, termos e operações).",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(repoRoot, "evidence", "sepolia", "plan.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of evidence.results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
