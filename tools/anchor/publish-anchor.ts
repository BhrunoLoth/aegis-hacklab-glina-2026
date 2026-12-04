/**
 * EP-04B — Script LOCAL de publicação da ancoragem. NÃO transmite nada para nenhuma rede.
 *
 * Modos:
 *   --dry-run   (padrão) monta o compromisso do registro de demonstração atual e mostra a transação
 *               não assinada e a delegação a ser assinada pela raiz de confiança. Nada é assinado.
 *   --simulate  assina a delegação com a raiz de confiança DE DEMONSTRAÇÃO (chave local fictícia), usa uma
 *               carteira de ancoragem EFÊMERA, "publica" numa cadeia SIMULADA em memória, verifica pelo mesmo
 *               núcleo (viem + transporte custom) e grava evidence/ep04/anchoring-sim.json.
 *   --broadcast recusado: transmissão em rede pública (ex.: Sepolia) exige autorização específica,
 *               carteira dedicada, provedor RPC aprovado e revisão da política de conexão externa.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type AnchoringDelegation,
  anchorTransactionRequest,
  delegationHash,
  delegationTypedData,
  verifyAnchor,
  viemAnchorRpc,
} from "@aegis/core";
import { createPublicClient, custom, getAddress, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";
import { loadKey } from "../issuer/keys.ts";
import { SIMULATED_LABEL, SimChain } from "./sim-chain.ts";

const SIM_CHAIN_ID = 31337n; // rede LOCAL de desenvolvimento; nunca apresentada como testnet pública
const has = (f: string) => process.argv.includes(`--${f}`);

if (has("broadcast")) {
  console.error("Transmissão desativada nesta etapa (EP-04B): requer autorização específica do participante, carteira dedicada, provedor RPC aprovado e revisão da política de conexão externa.");
  process.exit(2);
}

const anchorJson = JSON.parse(readFileSync(join(REPO_ROOT, "apps", "web", "public", "registry", "anchor.json"), "utf8")) as { environment: string; issuerId: string; registryVersion: number; manifestHash: Hex };
const trustRoot = JSON.parse(readFileSync(join(REPO_ROOT, "apps", "web", "src", "trust-root.json"), "utf8")) as { registryAuthority: Hex; issuerId: string };

const anchorer = privateKeyToAccount(generatePrivateKey()); // efêmera: descartada ao fim do processo
const delegation: AnchoringDelegation = {
  issuerId: trustRoot.issuerId,
  registryAuthority: getAddress(trustRoot.registryAuthority),
  anchorer: anchorer.address,
  anchorChainId: SIM_CHAIN_ID,
  firstNonce: 0n,
  fromVersion: BigInt(anchorJson.registryVersion),
  notAfter: BigInt(Math.floor(Date.now() / 1000) + 30 * 86400),
};
const req = anchorTransactionRequest({ delegation, registryEnvironment: anchorJson.environment, registryVersion: anchorJson.registryVersion, manifestHash: anchorJson.manifestHash });
const show = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x), 2);

if (!has("simulate")) {
  console.log(`# DRY-RUN — ${SIMULATED_LABEL}`);
  console.log(show({ registro: { issuerId: anchorJson.issuerId, versao: anchorJson.registryVersion, manifestHash: anchorJson.manifestHash }, delegacaoASerAssinadaPelaRaiz: delegationTypedData(delegation), transacaoNaoAssinada: { to: req.to, value: "0", chainId: req.chainId, data: req.data } }));
  process.exit(0);
}

// --simulate
const chain = new SimChain({ chainId: Number(SIM_CHAIN_ID), finalizedLag: 2 });
let rootKey: Hex;
try {
  rootKey = loadKey("registry-authority");
} catch {
  console.error("Chave de demonstração da raiz de confiança ausente: rode `npm run issue:demo` antes (chaves fictícias locais).");
  process.exit(1);
}
const root = privateKeyToAccount(rootKey);
if (getAddress(root.address) !== getAddress(trustRoot.registryAuthority)) throw new Error("a chave local não corresponde à raiz de confiança publicada");
const sd = { delegation, signature: await root.signTypedData(delegationTypedData(delegation)) };
const txHash = await chain.send(anchorer, { to: req.to, data: req.data });
const rpc = viemAnchorRpc(createPublicClient({ transport: custom(chain, { retryCount: 0 }) }), "cadeia-simulada");
const q = { registryEnvironment: anchorJson.environment, issuerId: anchorJson.issuerId, registryVersion: anchorJson.registryVersion, manifestHash: anchorJson.manifestHash, registryAuthority: getAddress(trustRoot.registryAuthority), delegation: sd, claimedTxHash: txHash, now: new Date() };
const policy = { chainId: SIM_CHAIN_ID, finality: { mode: "finalized" as const } };
const pending = await verifyAnchor(q, policy, [rpc]);
chain.mineEmpty(2);
const confirmed = await verifyAnchor(q, policy, [rpc]);
chain.down = true;
const offline = await verifyAnchor(q, policy, [rpc]);

let commit = "sem-commit";
try {
  const { execFileSync } = await import("node:child_process");
  commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
} catch {
  // mantém "sem-commit"
}
const results: Evidence["results"] = [
  { check: "compromisso AEGIS-ANCHOR/1 do registro de demonstração", status: "PASS", detail: `versão ${anchorJson.registryVersion}, hash ${anchorJson.manifestHash.slice(0, 18)}…, delegação ${delegationHash(delegation).slice(0, 18)}…` },
  { check: "logo após a inclusão: aguardando finalidade", status: pending.anchor === "AGUARDANDO_CONFIRMACOES" && pending.freshness === "NAO_CONFIRMADA" ? "PASS" : "FAIL", detail: `${pending.anchor} / ${pending.freshness}` },
  { check: "após 2 blocos (finalizado): ancoragem confirmada e atualidade no escopo", status: confirmed.anchor === "CONFIRMADA" && confirmed.freshness === "CONFIRMADA_NO_ESCOPO" ? "PASS" : "FAIL", detail: `${confirmed.anchor} / ${confirmed.freshness}; bloco de corte ${confirmed.scope?.checkedBlock ?? "-"}; nonces conferidos ${confirmed.scope?.confirmedNonceCount ?? "-"}` },
  { check: "RPC indisponível: atualidade não confirmada", status: offline.anchor === "NAO_VERIFICADA" && offline.freshness === "NAO_CONFIRMADA" ? "PASS" : "FAIL", detail: `${offline.anchor} / ${offline.freshness}` },
];
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep04-anchoring-sim",
  stage: "EP-04B",
  scenario: `Ancoragem EOA + viem do registro de demonstração numa cadeia SIMULADA (${SIMULATED_LABEL})`,
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, runner: "tools/anchor/publish-anchor.ts --simulate" },
  results,
  limitations: [
    SIMULATED_LABEL,
    "Carteira de ancoragem efêmera (descartada); raiz de confiança de demonstração (chave fictícia local).",
    "Rede local 31337: não é Sepolia nem qualquer rede pública. Nenhuma transação foi transmitida.",
    ...confirmed.limitations,
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "ep04", "anchoring-sim.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
