/**
 * Pré-voo da publicação na Sepolia — SOMENTE LEITURA (nenhuma assinatura, nenhuma transmissão).
 * Confere o recibo do abastecimento, o saldo, o nonce, as taxas atuais e estima o gás das implantações na
 * própria rede (eth_estimateGas da criação dos contratos a partir da carteira dedicada). Gás das chamadas ao
 * token depende do endereço implantado e vem da medição local. Grava evidence/sepolia/preflight.json.
 * Uso: node scripts/sepolia-preflight.ts --rpc <url> --funding-tx <hash>
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REGISTRY_DOMAIN_LOCAL } from "../../packages/core/src/trust/eip712.ts";
import { writeFileAtomic } from "../../tools/lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../../tools/lib/evidence.ts";
import { allowExternalHosts, gitCommit, loadArtifact, repoRoot } from "./lib.ts";

const { createPublicClient, encodeDeployData, formatEther, formatGwei, getAddress, http, keccak256 } = await import("viem");
type Hex = `0x${string}`;
const args = process.argv.slice(2);
const arg = (k: string) => args[args.indexOf(`--${k}`) + 1];
const rpc = arg("rpc") ?? "";
const fundingTx = (arg("funding-tx") ?? "") as Hex;
if (!/^https:\/\//.test(rpc) || !/^0x[0-9a-f]{64}$/i.test(fundingTx)) {
  console.error("uso: --rpc https://… --funding-tx 0x…");
  process.exit(2);
}
allowExternalHosts([rpc]);
const WALLET = getAddress("0xE35e8994f7A93b726Bb34c579e5794a434621DB8");
const pub = createPublicClient({ transport: http(rpc, { retryCount: 2 }) });
const registry = loadArtifact("AegisTrustRegistry");
const token = loadArtifact("AegisReferenceToken");
const trustRoot = JSON.parse(readFileSync(join(repoRoot, "apps", "web", "src", "trust-root.json"), "utf8")) as { registryAuthority: Hex; issuerId: string; environment: string };
const plan = JSON.parse(readFileSync(join(repoRoot, "evidence", "sepolia", "plan.json"), "utf8")) as Evidence;
const localGas = (id: string) => BigInt(/gás medido (\d+)/.exec(plan.results.find((r) => r.check.startsWith(id))?.detail ?? "")?.[1] ?? "0");

const results: Evidence["results"] = [];
const chk = (check: string, ok: boolean, detail: string) => results.push({ check, status: ok ? "PASS" : "FAIL", detail });

const chainId = await pub.getChainId();
chk("rede", chainId === 11155111, `chainId ${chainId}`);
const tx = await pub.getTransaction({ hash: fundingTx });
const rc = await pub.getTransactionReceipt({ hash: fundingTx });
const head = await pub.getBlockNumber();
const finalized = (await pub.getBlock({ blockTag: "finalized" })).number;
chk("recibo do abastecimento", rc.status === "success", `status ${rc.status}; bloco ${rc.blockNumber}; ${head - rc.blockNumber + 1n} confirmações; ${rc.blockNumber <= finalized ? "finalizado" : "ainda não finalizado"}`);
chk("destinatário", tx.to !== null && getAddress(tx.to) === WALLET, `para ${tx.to}; de ${tx.from}`);
chk("valor recebido", tx.value === 50_000_000_000_000_000n, `${formatEther(tx.value)} ETH de teste`);
const balance = await pub.getBalance({ address: WALLET });
const nonce = await pub.getTransactionCount({ address: WALLET, blockTag: "pending" });
chk("saldo disponível", balance > 0n, `${formatEther(balance)} ETH de teste`);
chk("nonce da carteira (nenhum envio anterior)", nonce === 0, `nonce ${nonce}`);

const fees = await pub.estimateFeesPerGas();
const regData = encodeDeployData({ abi: registry.abi, bytecode: registry.bytecode, args: [trustRoot.registryAuthority, WALLET, trustRoot.environment, trustRoot.issuerId, REGISTRY_DOMAIN_LOCAL.name, REGISTRY_DOMAIN_LOCAL.version, BigInt(REGISTRY_DOMAIN_LOCAL.chainId), REGISTRY_DOMAIN_LOCAL.salt] } as never);
const tokData = encodeDeployData({ abi: token.abi, bytecode: token.bytecode, args: [WALLET, 5_000_000_000n] } as never);
const gasReg = await pub.estimateGas({ account: WALLET, data: regData });
const gasTok = await pub.estimateGas({ account: WALLET, data: tokData });
const rest = localGas("publish-v5") + localGas("approve-unlimited") + localGas("approve-zero") + localGas("transfer");
const total = gasReg + gasTok + rest;
const worst = total * (fees.maxFeePerGas ?? 0n);
chk("integridade do bytecode a implantar", keccak256(registry.bytecode) === "0x135892033339d2ccbfc92cdf22893b1fc90c197a05fe71a5c4a3230fb9c695c0" && keccak256(token.bytecode) === "0x98cf9490573637d2a5ab92fc2a6a62a120af020bc69408360313195a05ff8cd1", `registro ${keccak256(registry.bytecode)}; token ${keccak256(token.bytecode)}`);
chk("gás estimado na rede: implantação do registro", gasReg > 0n, `${gasReg} (local ${localGas("deploy-registry")})`);
chk("gás estimado na rede: implantação do token", gasTok > 0n, `${gasTok} (local ${localGas("deploy-token")})`);
chk("gás total das 6 operações", true, `${total} (implantações estimadas na rede; publish, approve, approve(0) e transfer medidos localmente: ${rest})`);
chk("taxas atuais", true, `maxFeePerGas ${formatGwei(fees.maxFeePerGas ?? 0n)} gwei; priority ${formatGwei(fees.maxPriorityFeePerGas ?? 0n)} gwei`);
chk("custo máximo (pior caso, taxas atuais) dentro do teto de 0,01 ETH e do saldo", worst <= 10_000_000_000_000_000n && worst < balance, `${formatEther(worst)} ETH de teste; saldo ${formatEther(balance)}; folga para retentativas com taxas 100× maiores: ${worst * 100n < balance ? "sim" : "não"}`);

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "sepolia-preflight",
  stage: "SEPOLIA-READINESS",
  scenario: `Pré-voo somente leitura na Sepolia via ${new URL(rpc).host}: abastecimento, saldo, nonce, taxas e gás; nenhuma transação enviada`,
  commit: gitCommit(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results,
  limitations: ["Instantâneo: taxas variam; o script de execução reestima antes de cada envio.", "Gás de publish/approve/transfer medido em EVM local, pois depende dos endereços implantados."],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(repoRoot, "evidence", "sepolia", "preflight.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
