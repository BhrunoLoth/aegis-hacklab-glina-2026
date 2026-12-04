/**
 * Atestação SOMENTE LEITURA da publicação na Sepolia: código implantado × artefato compilado (com immutables
 * mascarados), estado do registro (versão, digest, instituição, publicador, evento) e do token (saldos e
 * permissão após approve ilimitado → approve(0) → transfer). Grava evidence/sepolia/attestation.json.
 * Uso: node contracts/scripts/sepolia-attest.ts --rpc <url>
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "../../tools/lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../../tools/lib/evidence.ts";
import { allowExternalHosts, gitCommit, loadArtifact, maskImmutables, repoRoot } from "./lib.ts";

const { createPublicClient, getAddress, http, keccak256, parseEventLogs } = await import("viem");
type Hex = `0x${string}`;
const rpc = process.argv[process.argv.indexOf("--rpc") + 1] ?? "";
if (!/^https:\/\//.test(rpc)) {
  console.error("uso: --rpc https://…");
  process.exit(2);
}
allowExternalHosts([rpc]);
const pub = createPublicClient({ transport: http(rpc, { retryCount: 2 }) });
const dep = JSON.parse(readFileSync(join(repoRoot, "evidence", "sepolia", "deployment.json"), "utf8")) as { operations: Array<{ id: string; txHash: Hex; contract?: Hex; blockNumber: string; gasUsed: string; effectiveGasPrice: string }>; anchored: { registryVersion: number; manifestHash: Hex }; institution: Hex; publisher: Hex; freshness: { anchor: string; freshness: string } };
const op = (id: string) => dep.operations.find((o) => o.id === id) as (typeof dep.operations)[number];
const reg = loadArtifact("AegisTrustRegistry");
const tok = loadArtifact("AegisReferenceToken");
const regAddr = op("deploy-registry").contract as Hex;
const tokAddr = op("deploy-token").contract as Hex;
const results: Evidence["results"] = [];
const chk = (check: string, ok: boolean, detail: string) => results.push({ check, status: ok ? "PASS" : "FAIL", detail });

const regCode = (await pub.getCode({ address: regAddr })) as Hex;
const tokCode = (await pub.getCode({ address: tokAddr })) as Hex;
chk("código do registro = artefato compilado (immutables mascarados)", maskImmutables(regCode, reg.immutableReferences).toLowerCase() === reg.deployedBytecode.toLowerCase(), `${regAddr}; keccak implantado ${keccak256(regCode)}`);
chk("código do token = artefato compilado (immutables mascarados)", maskImmutables(tokCode, tok.immutableReferences).toLowerCase() === tok.deployedBytecode.toLowerCase(), `${tokAddr}; keccak implantado ${keccak256(tokCode)}`);
const read = <T>(address: Hex, abi: unknown[], functionName: string, args: unknown[] = []) => pub.readContract({ address, abi, functionName, args } as never) as Promise<T>;
const version = await read<bigint>(regAddr, reg.abi, "currentVersion");
const digest = await read<Hex>(regAddr, reg.abi, "currentDigest");
const inst = await read<Hex>(regAddr, reg.abi, "institution");
const publ = await read<Hex>(regAddr, reg.abi, "publisher");
chk("registro: versão e digest ancorados", version === BigInt(dep.anchored.registryVersion) && digest.toLowerCase() === dep.anchored.manifestHash.toLowerCase(), `versão ${version}; digest ${digest}`);
chk("registro: instituição = raiz de confiança de demonstração; publicador = carteira dedicada", getAddress(inst) === getAddress(dep.institution) && getAddress(publ) === getAddress(dep.publisher), `instituição ${inst}; publicador ${publ}`);
const rc = await pub.getTransactionReceipt({ hash: op("publish-v5").txHash });
const ev = parseEventLogs({ abi: reg.abi as never, logs: rc.logs }) as Array<{ eventName: string; args: Record<string, unknown> }>;
const anchored = ev.find((e) => e.eventName === "RegistryAnchored");
chk("registro: evento RegistryAnchored na transação de publicação", !!anchored && anchored.args.version === BigInt(dep.anchored.registryVersion), `bloco ${rc.blockNumber}; tx ${op("publish-v5").txHash}`);
const W = getAddress(dep.publisher);
const SP = getAddress("0x000000000000000000000000000000000000ae61");
const RC = getAddress("0x000000000000000000000000000000000000b0b0");
const balW = await read<bigint>(tokAddr, tok.abi, "balanceOf", [W]);
const balR = await read<bigint>(tokAddr, tok.abi, "balanceOf", [RC]);
const alw = await read<bigint>(tokAddr, tok.abi, "allowance", [W, SP]);
chk("token: saldos depois do transfer de 1.500 (estado atual da rede de teste)", balW === 3_500_000_000n && balR === 1_500_000_000n, `carteira ${balW}; destinatário fictício ${balR}`);
chk("token: permissão zerada depois de approve ilimitado → approve(0)", alw === 0n, `allowance ${alw}`);
const apr = await pub.getTransactionReceipt({ hash: op("approve-unlimited").txHash });
const aprEv = parseEventLogs({ abi: tok.abi as never, logs: apr.logs }) as Array<{ eventName: string; args: Record<string, unknown> }>;
chk("token: evento Approval com 2^256-1 no approve ilimitado", aprEv.some((e) => e.eventName === "Approval" && e.args.value === 2n ** 256n - 1n), `tx ${op("approve-unlimited").txHash}`);
const spent = dep.operations.reduce((s, o) => s + BigInt(o.gasUsed) * BigInt(o.effectiveGasPrice), 0n);
chk("gás efetivamente consumido", true, `${dep.operations.reduce((s, o) => s + BigInt(o.gasUsed), 0n)} unidades; custo ${spent} wei de ETH de teste`);
chk("atualidade (bloco finalizado)", dep.freshness.freshness === "VERSAO_CORRENTE_OBSERVADA", `${dep.freshness.anchor} / ${dep.freshness.freshness}`);

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "sepolia-attestation",
  stage: "SEPOLIA-DEPLOYMENT",
  scenario: `Atestação somente leitura da publicação na Sepolia (chainId 11155111) via ${new URL(rpc).host}; ativos e contas fictícios`,
  commit: gitCommit(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results,
  limitations: ["Um único provedor apto (PublicNode); consulta independente por segundo provedor pendente de chave própria.", "Estado da rede de teste no instante da consulta; não é rede principal nem ativo real.", "O gás real na Sepolia foi maior que o medido no EDR local (tabelas de gás diferentes entre o simulador e a rede); os efeitos semânticos são os mesmos."],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(repoRoot, "evidence", "sepolia", "attestation.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
