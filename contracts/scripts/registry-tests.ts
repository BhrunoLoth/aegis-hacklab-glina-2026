/**
 * AEGIS Trust Registry — testes LOCAIS do contrato próprio de ancoragem (EDR em processo) e do verificador
 * de atualidade do núcleo (packages/core/src/anchor/registry-contract.ts) contra a EVM real.
 * Autoridade institucional de teste: chave EFÊMERA gerada neste processo (descartada ao fim).
 * Compatibilidade: o anchor.json REAL do registro de demonstração (assinado pela raiz de demonstração)
 * é aceito pelo contrato sem reassinatura.
 * Grava evidence/ep04-registry/registry-local.json.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { verifyRegistryFreshness, viemRegistryRpc, type RegistryContractPolicy, type RegistryRpc } from "../../packages/core/src/anchor/registry-contract.ts";
import { anchorTypedData, REGISTRY_DOMAIN_LOCAL } from "../../packages/core/src/trust/eip712.ts";
import { writeFileAtomic } from "../../tools/lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../../tools/lib/evidence.ts";
import { externalAttempts, gitCommit, loadArtifact, lockVersions, repoRoot } from "./lib.ts";

const { network } = await import("hardhat");
const { createPublicClient, createTestClient, createWalletClient, custom, decodeErrorResult, encodeFunctionData, getAddress, keccak256, parseEventLogs, toHex, stringToHex } = await import("viem");
const { generatePrivateKey, privateKeyToAccount } = await import("viem/accounts");

type Addr = `0x${string}`;
type Hex = `0x${string}`;
const conn = await network.connect();
const transport = custom(conn.provider);
const pub = createPublicClient({ transport });
const testClient = createTestClient({ mode: "hardhat", transport });
const art = loadArtifact("AegisTrustRegistry");
const abi = art.abi as never;
const accounts = ((await conn.provider.request({ method: "eth_accounts" })) as Addr[]).map((a) => getAddress(a));
const [deployer, publisher, attacker, newPublisher] = accounts as [Addr, Addr, Addr, Addr];
const institution = privateKeyToAccount(generatePrivateKey());
const ENV = "local-preview";
const ISSUER = "aurora-ficticia";

const results: Evidence["results"] = [];
const check = (name: string, ok: boolean, detail: string) => results.push({ check: name, status: ok ? "PASS" : "FAIL", detail });
const gas: Record<string, bigint> = {};

function findTxHash(e: unknown, depth = 0, seen = new Set<unknown>()): Hex | undefined {
  if (!e || typeof e !== "object" || depth > 8 || seen.has(e)) return undefined;
  seen.add(e);
  const o = e as Record<string, unknown>;
  if (typeof o.transactionHash === "string" && /^0x[0-9a-f]{64}$/i.test(o.transactionHash)) return o.transactionHash as Hex;
  for (const k of ["cause", "data", "error", "details"]) {
    const f = findTxHash(o[k], depth + 1, seen);
    if (f) return f;
  }
  return undefined;
}

async function send(from: Addr, to: Addr, data: Hex) {
  let revertError: string | null = null;
  try {
    await pub.call({ account: from, to, data });
  } catch (e) {
    const raw = (e as { walk?: (f: (x: unknown) => boolean) => unknown }).walk?.((x) => typeof (x as { data?: unknown }).data === "string") as { data?: Hex } | undefined;
    try {
      revertError = raw?.data && raw.data !== "0x" ? decodeErrorResult({ abi, data: raw.data }).errorName : "revert sem dados";
    } catch {
      revertError = "revert não decodificado";
    }
  }
  let hash: Hex;
  try {
    hash = await createWalletClient({ account: from, transport }).sendTransaction({ to, data, gas: 300_000n, chain: null });
  } catch (e) {
    const h = findTxHash(e);
    if (!h) throw e;
    hash = h;
  }
  const receipt = await pub.waitForTransactionReceipt({ hash });
  return { receipt, revertError, events: parseEventLogs({ abi, logs: receipt.logs }) as Array<{ eventName: string; args: Record<string, unknown> }> };
}

async function deploy(inst: Addr, pubr: Addr) {
  const hash = await createWalletClient({ account: deployer, transport }).deployContract({
    abi,
    bytecode: art.bytecode,
    args: [inst, pubr, ENV, ISSUER, REGISTRY_DOMAIN_LOCAL.name, REGISTRY_DOMAIN_LOCAL.version, BigInt(REGISTRY_DOMAIN_LOCAL.chainId), REGISTRY_DOMAIN_LOCAL.salt],
    chain: null,
  });
  const r = await pub.waitForTransactionReceipt({ hash });
  return { address: r.contractAddress as Addr, gasUsed: r.gasUsed };
}

const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.000Z$/, "Z");
const ISSUED = 1_800_000_000;
const EXPIRES = ISSUED + 45 * 86400;
const H = (n: string): Hex => keccak256(stringToHex(`manifesto-ficticio-${n}`));
async function sign(version: number, hash: Hex, by = institution, env = ENV, issuer = ISSUER): Promise<Hex> {
  return by.signTypedData(anchorTypedData({ environment: env as "local-preview", issuerId: issuer, registryVersion: version, manifestHash: hash, issuedAt: iso(ISSUED), expiresAt: iso(EXPIRES) }) as never);
}
const publishData = (version: number, hash: Hex, sig: Hex) => encodeFunctionData({ abi, functionName: "publish", args: [BigInt(version), hash, BigInt(ISSUED), BigInt(EXPIRES), sig] } as never);
const read = async <T>(address: Addr, fn: string, args: unknown[] = []) => (await pub.readContract({ address, abi, functionName: fn, args } as never)) as T;

// ---------------------------------------------------------------- implantação
const reg = await deploy(institution.address, publisher);
gas.deploy = reg.gasUsed;
const codeHash = keccak256((await pub.getCode({ address: reg.address })) as Hex);
const rpc: RegistryRpc = viemRegistryRpc(pub as never, "edr-local");
const policy: RegistryContractPolicy = { chainId: 31337n, address: reg.address, runtimeCodeHash: codeHash, institution: institution.address, finality: { mode: "confirmations", confirmations: 1 } };

// R01 publicação autorizada + evento
const r1 = await send(publisher, reg.address, publishData(1, H("v1"), await sign(1, H("v1"))));
gas.publish = r1.receipt.gasUsed;
const ev1 = r1.events.find((e) => e.eventName === "RegistryAnchored");
check("R01 publicação autorizada (publicador + assinatura institucional)", r1.receipt.status === "success" && (await read<bigint>(reg.address, "currentVersion")) === 1n, `status ${r1.receipt.status}; gás ${r1.receipt.gasUsed}`);
check("R01b evento RegistryAnchored emitido com versão, digest e digest anterior", !!ev1 && ev1.args.version === 1n && ev1.args.manifestHash === H("v1") && /^0x0{64}$/.test(String(ev1.args.prevManifestHash)), `versão ${String(ev1?.args.version)}`);

// R02 remetente não autorizado
const r2 = await send(attacker, reg.address, publishData(2, H("v2"), await sign(2, H("v2"))));
check("R02 publicação por remetente não autorizado é rejeitada", r2.receipt.status === "reverted" && r2.revertError === "UnauthorizedPublisher", String(r2.revertError));

// R03 digest incorreto (assinatura de outro digest) — publicador comprometido não ancora digest não assinado
const r3 = await send(publisher, reg.address, publishData(2, H("adulterado"), await sign(2, H("v2"))));
check("R03 digest incorreto (sem assinatura institucional correspondente) é rejeitado", r3.receipt.status === "reverted" && r3.revertError === "InvalidInstitutionSignature", String(r3.revertError));

// R03b assinatura de outra chave / outro emissor / outro ambiente
const other = privateKeyToAccount(generatePrivateKey());
const r3b = await send(publisher, reg.address, publishData(2, H("v2"), await sign(2, H("v2"), other)));
const r3c = await send(publisher, reg.address, publishData(2, H("v2"), await sign(2, H("v2"), institution, ENV, "outro-emissor")));
check("R03b assinatura de outra chave ou de outro emissor é rejeitada", r3b.revertError === "InvalidInstitutionSignature" && r3c.revertError === "InvalidInstitutionSignature", `${r3b.revertError} / ${r3c.revertError}`);

// R03c maleabilidade (s alto)
const good = await sign(2, H("v2"));
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const s = BigInt(`0x${good.slice(66, 130)}`);
const v = Number.parseInt(good.slice(130, 132), 16);
const malleable = `${good.slice(0, 66)}${toHex(N - s, { size: 32 }).slice(2)}${(v === 27 ? 28 : 27).toString(16)}` as Hex;
const r3d = await send(publisher, reg.address, publishData(2, H("v2"), malleable));
check("R03c assinatura maleável (s alto) é rejeitada", r3d.revertError === "InvalidInstitutionSignature", String(r3d.revertError));

// R04 versão duplicada
const r4 = await send(publisher, reg.address, publishData(1, H("v1-bis"), await sign(1, H("v1-bis"))));
check("R04 versão duplicada é rejeitada", r4.revertError === "DuplicateVersion", String(r4.revertError));

// R05 versão regressiva
const r5a = await send(publisher, reg.address, publishData(3, H("v3"), await sign(3, H("v3"))));
const r5 = await send(publisher, reg.address, publishData(2, H("v2"), await sign(2, H("v2"))));
check("R05 versão regressiva é rejeitada (depois da v3, a v2 não entra)", r5a.receipt.status === "success" && r5.revertError === "RegressiveVersion", String(r5.revertError));

// R06 consulta da versão atual
const rec3 = await read<{ manifestHash: Hex; blockNumber: bigint }>(reg.address, "recordOf", [3n]);
check("R06 consulta da versão corrente e do registro da versão", (await read<bigint>(reg.address, "currentVersion")) === 3n && (await read<Hex>(reg.address, "currentDigest")) === H("v3") && rec3.manifestHash === H("v3"), `corrente 3; bloco ${rec3.blockNumber}`);

// R07 atualização após revogação (v4 = registro que revoga uma entrada da v3)
await send(publisher, reg.address, publishData(4, H("v4-revoga-carteira"), await sign(4, H("v4-revoga-carteira"))));
const f3 = await verifyRegistryFreshness({ registryVersion: 3, manifestHash: H("v3") }, policy, [rpc]);
const f4 = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, policy, [rpc]);
check("R07 após a revogação publicada na v4, a v3 aparece como superada e a v4 como corrente observada", f3.freshness === "VERSAO_SUPERADA" && f3.anchor === "CONFIRMADA" && f4.freshness === "VERSAO_CORRENTE_OBSERVADA", `${f3.anchor}/${f3.freshness}; ${f4.anchor}/${f4.freshness}; bloco ${f4.observed?.block}`);

// R08 verificador: digest divergente, não encontrada, finalidade
const fd = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("outro") }, policy, [rpc]);
const fn = await verifyRegistryFreshness({ registryVersion: 9, manifestHash: H("v9") }, policy, [rpc]);
const fpend = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, { ...policy, finality: { mode: "confirmations", confirmations: 3 } }, [rpc]);
check("R08 verificador: digest divergente, versão não ancorada e finalidade insuficiente", fd.anchor === "DIGEST_DIVERGENTE" && fn.anchor === "NAO_ENCONTRADA" && fn.freshness === "NAO_CONFIRMADA" && fpend.anchor === "AGUARDANDO_FINALIDADE" && fpend.freshness === "NAO_CONFIRMADA", `${fd.anchor}; ${fn.anchor}; ${fpend.anchor}`);

// R09 falhas: RPC indisponível, rede incorreta, contrato inesperado, provedores divergentes, offline
const down: RegistryRpc = { ...rpc, label: "fora-do-ar", chainId: () => Promise.reject(new Error("indisponível")) };
const wrongNet: RegistryRpc = { ...rpc, label: "outra-rede", chainId: async () => 11155111 };
const liar: RegistryRpc = { ...rpc, label: "mentiroso", blockNumber: async (t) => (await rpc.blockNumber(t)) - 1n };
const fdown = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, policy, [down]);
const fnet = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, policy, [wrongNet]);
const fcode = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, { ...policy, runtimeCodeHash: H("outro-codigo") }, [rpc]);
const finst = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, { ...policy, institution: other.address }, [rpc]);
const fdiv = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, policy, [rpc, liar]);
const foff = await verifyRegistryFreshness({ registryVersion: 4, manifestHash: H("v4-revoga-carteira") }, policy, []);
check(
  "R09 falhas: RPC indisponível, rede incorreta, contrato ou instituição inesperados, provedores divergentes e modo offline → atualidade não confirmada",
  fdown.failure === "RPC_INDISPONIVEL" && fnet.failure === "REDE_INCORRETA" && fcode.anchor === "CONTRATO_INESPERADO" && finst.anchor === "CONTRATO_INESPERADO" && fdiv.failure === "PROVEDORES_DIVERGENTES" && foff.failure === "RPC_INDISPONIVEL" && [fdown, fnet, fcode, finst, fdiv, foff].every((x) => x.freshness === "NAO_CONFIRMADA"),
  `${fdown.failure}; ${fnet.failure}; ${fcode.anchor}; ${finst.anchor}; ${fdiv.failure}; ${foff.failure}`,
);

// R10 limites do publicador: rotação assinada pela instituição revoga o anterior; replay e assinatura errada rejeitados
const rotTyped = (nonce: bigint, next: Addr) => ({
  domain: REGISTRY_DOMAIN_LOCAL,
  types: { PublisherRotation: [{ name: "registryContract", type: "address" }, { name: "chainId", type: "uint256" }, { name: "newPublisher", type: "address" }, { name: "nonce", type: "uint64" }] },
  primaryType: "PublisherRotation" as const,
  message: { registryContract: reg.address, chainId: 31337n, newPublisher: next, nonce },
});
const rotSig = await institution.signTypedData(rotTyped(0n, newPublisher) as never);
const rot = await send(attacker, reg.address, encodeFunctionData({ abi, functionName: "rotatePublisher", args: [newPublisher, 0n, rotSig] } as never));
gas.rotate = rot.receipt.gasUsed;
const rotEv = rot.events.find((e) => e.eventName === "PublisherRotated");
const replay = await send(attacker, reg.address, encodeFunctionData({ abi, functionName: "rotatePublisher", args: [attacker, 0n, rotSig] } as never));
const badRot = await send(attacker, reg.address, encodeFunctionData({ abi, functionName: "rotatePublisher", args: [attacker, 1n, await other.signTypedData(rotTyped(1n, attacker) as never)] } as never));
const oldPub = await send(publisher, reg.address, publishData(5, H("v5"), await sign(5, H("v5"))));
const newPub = await send(newPublisher, reg.address, publishData(5, H("v5"), await sign(5, H("v5"))));
check(
  "R10 rotação do publicador exige assinatura institucional; publicador antigo perde acesso; replay e assinatura de terceiro rejeitados; evento PublisherRotated",
  rot.receipt.status === "success" && !!rotEv && replay.revertError === "InvalidRotation" && badRot.revertError === "InvalidInstitutionSignature" && oldPub.revertError === "UnauthorizedPublisher" && newPub.receipt.status === "success",
  `rotação gás ${rot.receipt.gasUsed}; replay ${replay.revertError}; terceiro ${badRot.revertError}; antigo ${oldPub.revertError}`,
);

// R11 compatibilidade com o registro de demonstração REAL (assinatura existente da raiz de demonstração)
const anchorJson = JSON.parse(readFileSync(join(repoRoot, "apps", "web", "public", "registry", "anchor.json"), "utf8")) as { environment: string; issuerId: string; registryVersion: number; manifestHash: Hex; issuedAt: string; expiresAt: string; signature: Hex };
const trustRoot = JSON.parse(readFileSync(join(repoRoot, "apps", "web", "src", "trust-root.json"), "utf8")) as { registryAuthority: Addr };
const demo = await deploy(trustRoot.registryAuthority, publisher);
const sec = (x: string) => BigInt(Math.floor(Date.parse(x) / 1000));
const rDemo = await send(publisher, demo.address, encodeFunctionData({ abi, functionName: "publish", args: [BigInt(anchorJson.registryVersion), anchorJson.manifestHash, sec(anchorJson.issuedAt), sec(anchorJson.expiresAt), anchorJson.signature] } as never));
const demoPolicy: RegistryContractPolicy = { ...policy, address: demo.address, runtimeCodeHash: keccak256((await pub.getCode({ address: demo.address })) as Hex), institution: trustRoot.registryAuthority };
const fDemo = await verifyRegistryFreshness({ registryVersion: anchorJson.registryVersion, manifestHash: anchorJson.manifestHash }, demoPolicy, [rpc]);
check("R11 o anchor.json real do registro de demonstração (assinado pela raiz) é aceito sem reassinatura e verificado como versão corrente", rDemo.receipt.status === "success" && fDemo.freshness === "VERSAO_CORRENTE_OBSERVADA", `v${anchorJson.registryVersion}; ${fDemo.anchor}/${fDemo.freshness}`);

// R12 restauração (ambiente descartável)
const snap = await testClient.snapshot();
await send(newPublisher, reg.address, publishData(6, H("v6"), await sign(6, H("v6"))));
await testClient.revert({ id: snap });
check("R12 snapshot/revert restaura o estado do contrato", (await read<bigint>(reg.address, "currentVersion")) === 5n, "versão corrente 5 após revert");
check("R13 nenhuma requisição externa (fetch)", externalAttempts.length === 0, String(externalAttempts.length));
await conn.close();

const versions = lockVersions();
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep04-trust-registry-local",
  stage: "EP-04",
  scenario: `AegisTrustRegistry (solc ${art.compiler.longVersion}) em EVM LOCAL (EDR em processo, chainId 31337) e verificador de atualidade do núcleo; autoridade institucional de teste efêmera`,
  commit: gitCommit(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, hardhat: versions.hardhat, edr: versions.edr, viem: versions.viem, solc: art.compiler.longVersion },
  results: [
    { check: "artefato: hashes do código", status: "PASS", detail: `fonte sha256 ${art.sourceSha256.slice(0, 16)}…; criação keccak ${keccak256(art.bytecode).slice(0, 18)}…` },
    ...results,
    { check: "gás medido (EVM local, referência para a estimativa em rede de teste)", status: "PASS", detail: `implantação ${gas.deploy}; publicação ${gas.publish}; rotação ${gas.rotate}` },
  ],
  limitations: [
    "Rede simulada local: não representa a Sepolia nem qualquer rede pública.",
    "Comprometer a chave institucional compromete o registro (como no Trust Core); rotação da chave institucional exige novo contrato.",
    "Validade e expiração continuam verificadas pelo Trust Core; o contrato só ancora compromissos.",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(repoRoot, "evidence", "ep04-registry", "registry-local.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of evidence.results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
if (evidence.results.some((r) => r.status === "FAIL")) process.exitCode = 1;
