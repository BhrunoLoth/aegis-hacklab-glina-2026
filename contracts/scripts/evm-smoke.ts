/**
 * Smoke EVM da EP-00 — execução local descartável (EDR em processo), SEM compilação Solidity.
 * Verifica: chainId local, contas de teste locais, transferência nativa com estado antes/depois
 * e snapshot/restauração. Grava evidence/ep00/evm-smoke.json (sanitizado).
 *
 * Contas: as contas padrão do simulador local do Hardhat (chaves públicas e conhecidas, nunca
 * usar em rede pública). Nenhuma chave é lida, gravada ou impressa por este script.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EVIDENCE_SCHEMA_VERSION,
  type Evidence,
  validateEvidence,
} from "../../tools/lib/evidence.ts";

process.env.HARDHAT_DISABLE_TELEMETRY = "true";

const here = dirname(fileURLToPath(import.meta.url));
const contractsDir = resolve(here, "..");
const repoRoot = resolve(contractsDir, "..");

// Guarda de rede: qualquer fetch fora de loopback durante o smoke é bloqueado e registrado.
const externalAttempts: string[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    externalAttempts.push(url.host);
    throw new Error(`requisição externa bloqueada no smoke: ${url.host}`);
  }
  return realFetch(input, init);
}) as typeof fetch;

const results: Evidence["results"] = [];
const record = (check: string, ok: boolean, detail?: string) => {
  results.push(
    detail
      ? { check, status: ok ? "PASS" : "FAIL", detail }
      : { check, status: ok ? "PASS" : "FAIL" },
  );
};

const { network } = await import("hardhat");
const { createPublicClient, createTestClient, createWalletClient, custom, parseEther } =
  await import("viem");

const conn = await network.connect();
const transport = custom(conn.provider);
const pub = createPublicClient({ transport });
const testClient = createTestClient({ mode: "hardhat", transport });

const chainId = await pub.getChainId();
record("chainId local (31337)", chainId === 31337, String(chainId));

const accounts = (await conn.provider.request({ method: "eth_accounts" })) as `0x${string}`[];
record("contas de teste locais disponíveis", accounts.length >= 2, `${accounts.length} contas`);
const [from, to] = accounts as [`0x${string}`, `0x${string}`];
const wallet = createWalletClient({ account: from, transport });

const before = {
  from: await pub.getBalance({ address: from }),
  to: await pub.getBalance({ address: to }),
};
const blockBefore = await pub.getBlockNumber();
const snapshotId = await testClient.snapshot();

const amount = parseEther("1");
const hash = await wallet.sendTransaction({ to, value: amount, chain: null });
const receipt = await pub.waitForTransactionReceipt({ hash });
record("transação local confirmada", receipt.status === "success", `bloco ${receipt.blockNumber}`);

const after = {
  from: await pub.getBalance({ address: from }),
  to: await pub.getBalance({ address: to }),
};
const gasCost = receipt.gasUsed * receipt.effectiveGasPrice;
record("destino recebeu exatamente 1 ETH de teste", after.to - before.to === amount);
record(
  "origem debitada em 1 ETH + gás",
  before.from - after.from === amount + gasCost,
  `gás ${receipt.gasUsed} unidades`,
);

await testClient.revert({ id: snapshotId });
const restored = {
  from: await pub.getBalance({ address: from }),
  to: await pub.getBalance({ address: to }),
};
record(
  "snapshot/revert restaura saldos e bloco",
  restored.from === before.from &&
    restored.to === before.to &&
    (await pub.getBlockNumber()) === blockBefore,
);

record(
  "nenhum artefato de compilação gerado (sem solc)",
  !existsSync(join(contractsDir, "artifacts")) && !existsSync(join(contractsDir, "cache")),
);
record(
  "nenhuma requisição externa durante o smoke (fetch)",
  externalAttempts.length === 0,
  externalAttempts.join(",") || "0",
);

await conn.close();

const lock = JSON.parse(readFileSync(join(contractsDir, "package-lock.json"), "utf8"));
let commit = "sem-commit";
try {
  const { execFileSync } = await import("node:child_process");
  commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repoRoot, stdio: "pipe" })
    .toString()
    .trim();
} catch {}

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep00-evm-smoke",
  stage: "EP-00",
  scenario: "EVM local descartável (Hardhat 3 / EDR em processo), sem compilação Solidity",
  commit,
  timestamp: new Date().toISOString(),
  tools: {
    node: process.versions.node,
    hardhat: lock.packages["node_modules/hardhat"].version,
    edr: lock.packages["node_modules/@nomicfoundation/edr"].version,
    viem: lock.packages["node_modules/viem"].version,
  },
  results,
  limitations: [
    "Valores em ETH de teste do simulador local; nenhum ativo real ou rede pública.",
    "Sem contratos: transferência nativa apenas. ERC-20 e allowance dependem de compilação (solc pendente).",
    "A guarda de rede cobre apenas fetch global; não é prova de isolamento total de rede.",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(`evidência inválida: ${problems.join("; ")}`);
mkdirSync(join(repoRoot, "evidence", "ep00"), { recursive: true });
writeFileSync(
  join(repoRoot, "evidence", "ep00", "evm-smoke.json"),
  `${JSON.stringify(evidence, null, 2)}\n`,
);

for (const r of results) console.log(`${r.status}  ${r.check}${r.detail ? ` — ${r.detail}` : ""}`);
if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
