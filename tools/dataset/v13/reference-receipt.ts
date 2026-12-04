/**
 * Recibo de aceite técnico do ambiente de referência v13 (bytes auditados, custódia privada).
 * Executa o verificador de aceite versionado (reference-acceptance.ts, inalterado) e acrescenta:
 *  - identidade dos artefatos (ZIP, fixture, declaração) contra os hashes informados pelo coordenador;
 *  - contagens exigidas (69 entradas, 38 comunicados), relógio científico, limites (256 entradas, 65.536 bytes);
 *  - manifesto mapeado PRIVADO (gravado só fora do repositório) com tamanho e SHA-256/keccak exatos;
 *  - assinatura EIP-712 determinística (duas assinaturas idênticas) e ida e volta criptográfica, com controle
 *    negativo (1 byte alterado no manifesto → não reconhecido).
 * NÃO executa as heurísticas sobre os comunicados (sem medição de desempenho nem seleção de conteúdo).
 * Uso: node tools/dataset/v13/reference-receipt.ts <dir-privado> <sha-zip> <sha-fixture> <sha-declaracao>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { memoryCheckpointStore, serializeManifest, signRegistry, type TrustedConfig, verifyUrl } from "@aegis/core";
import { keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { fixtureToManifest } from "../ep03-env.ts";
import { sha256Hex } from "./contract.ts";
import { type CapacityDeclaration, checkReferenceFixture } from "./reference-acceptance.ts";

export const REQUIRED = { entries: 69, notices: 38, maxEntries: 256, maxManifestBytes: 65_536 } as const;

export interface Receipt {
  schema: "aegis-v13-reference-acceptance-receipt/1.0";
  verdict: "ACEITO" | "RECUSADO";
  checks: Array<{ check: string; status: "PASS" | "FAIL"; detail: string }>;
  artifacts: { zip_sha256: string; fixture_sha256: string; capacity_declaration_sha256: string; fixture_bytes: number };
  mapped_manifest: { bytes: number; sha256: string; keccak256: string; entries: number; registry_version: number; storage: "privado, fora do repositório" };
  evaluation_clock: string;
  signature: { scheme: "EIP-712 (aegis.anchor/v1)"; deterministic: boolean; anchor_sha256: string; authority_derivation: string };
  counts: Record<string, number>;
  limitations: string[];
}

export async function buildReceipt(dir: string, expected: { zip: string; fixture: string; declaration: string }): Promise<{ receipt: Receipt; manifestText: string }> {
  const checks: Receipt["checks"] = [];
  const chk = (check: string, ok: boolean, detail: string) => checks.push({ check, status: ok ? "PASS" : "FAIL", detail });
  const zip = readFileSync(join(dir, "AEGIS_V13_REFERENCE_ENVIRONMENT_CANDIDATE_V1_1.zip"));
  const fx = readFileSync(join(dir, "AEGIS_V13_REFERENCE_REGISTRY.json"));
  const declBytes = readFileSync(join(dir, "AEGIS_V13_REFERENCE_CAPACITY_DECLARATION.json"));
  const shas = { zip: sha256Hex(zip), fixture: sha256Hex(fx), declaration: sha256Hex(declBytes) };
  chk("identidade do ZIP auditado", shas.zip === expected.zip, shas.zip);
  chk("identidade do fixture", shas.fixture === expected.fixture, shas.fixture);
  chk("identidade da declaração de capacidade", shas.declaration === expected.declaration, shas.declaration);

  const decl = JSON.parse(declBytes.toString("utf8")) as CapacityDeclaration;
  const acc = await checkReferenceFixture(fx, decl);
  chk("verificador de aceite versionado (adaptador congelado, schema estrito, capacidade e relações de revogação)", acc.errors.length === 0, acc.errors.length === 0 ? "ACEITO" : acc.errors.join(" · "));

  const f = JSON.parse(fx.toString("utf8")) as Parameters<typeof fixtureToManifest>[0] & { evaluation_clock: string; communiques: unknown[] };
  const manifest = fixtureToManifest(f);
  const manifestText = serializeManifest(manifest);
  const mBytes = new TextEncoder().encode(manifestText);
  chk(`entradas do manifesto = ${REQUIRED.entries}`, manifest.entries.length === REQUIRED.entries, String(manifest.entries.length));
  chk(`comunicados = ${REQUIRED.notices}`, f.communiques.length === REQUIRED.notices, String(f.communiques.length));
  chk(`limite de ${REQUIRED.maxEntries} entradas`, manifest.entries.length <= REQUIRED.maxEntries, `${manifest.entries.length}/${REQUIRED.maxEntries}`);
  chk(`limite de ${REQUIRED.maxManifestBytes} bytes do manifesto mapeado`, mBytes.length <= REQUIRED.maxManifestBytes, `${mBytes.length}/${REQUIRED.maxManifestBytes}`);
  const clock = Date.parse(f.evaluation_clock);
  chk("relógio científico fixo dentro da validade do registro", Number.isFinite(clock) && Date.parse(manifest.issuedAt) <= clock && clock < Date.parse(manifest.expiresAt), `${f.evaluation_clock} ∈ [${manifest.issuedAt}, ${manifest.expiresAt})`);

  // Mesma derivação de autoridade exclusiva usada pelo ambiente de execução (env.ts), com rótulo de aceite.
  const label = "aceite-tecnico-v1.1";
  const authority = privateKeyToAccount(keccak256(stringToBytes(`aegis-v13-reference-authority:${label}`)));
  const approver = privateKeyToAccount(keccak256(stringToBytes(`aegis-v13-reference-approver:${label}`)));
  const s1 = await signRegistry(manifestText, authority, manifest);
  const s2 = await signRegistry(manifestText, authority, manifest);
  const deterministic = s1.anchorText === s2.anchorText && s1.anchor.signature === s2.anchor.signature;
  chk("assinatura interna EIP-712 determinística (duas assinaturas idênticas)", deterministic, sha256Hex(new TextEncoder().encode(s1.anchorText)));
  const config: TrustedConfig = { environment: "local-preview", issuerId: manifest.issuerId, registryAuthority: authority.address, writeApprover: approver.address, minRegistryVersion: 1 };
  const enc = new TextEncoder();
  const firstUrl = (f.urls as Array<{ url: string; status: string }>).find((u) => u.status === "ACTIVE");
  const verifyWith = async (mText: string) =>
    firstUrl
      ? (await verifyUrl(firstUrl.url, { config, now: new Date(clock), checkpoints: memoryCheckpointStore(), fetchRegistry: async () => ({ manifestBytes: enc.encode(mText), anchorBytes: enc.encode(s1.anchorText) }) })).state
      : "SEM-URL";
  const ok = await verifyWith(s1.manifestText);
  chk("ida e volta criptográfica (assinado → verificado pelo Trust Core no relógio científico)", ok === "RECOGNIZED", ok);
  const tampered = s1.manifestText.replace(/"registryVersion": ?(\d+)/, (_m, v) => `"registryVersion": ${Number(v) + 1}`);
  const bad = tampered === s1.manifestText ? "SEM-ALTERACAO" : await verifyWith(tampered);
  chk("controle negativo: manifesto alterado não é reconhecido", bad !== "RECOGNIZED" && bad !== "SEM-ALTERACAO", bad);

  const verdict = checks.every((c) => c.status === "PASS") ? "ACEITO" : "RECUSADO";
  return {
    manifestText,
    receipt: {
      schema: "aegis-v13-reference-acceptance-receipt/1.0",
      verdict,
      checks,
      artifacts: { zip_sha256: shas.zip, fixture_sha256: shas.fixture, capacity_declaration_sha256: shas.declaration, fixture_bytes: fx.length },
      mapped_manifest: { bytes: mBytes.length, sha256: sha256Hex(mBytes), keccak256: keccak256(mBytes), entries: manifest.entries.length, registry_version: manifest.registryVersion, storage: "privado, fora do repositório" },
      evaluation_clock: f.evaluation_clock,
      signature: { scheme: "EIP-712 (aegis.anchor/v1)", deterministic, anchor_sha256: sha256Hex(new TextEncoder().encode(s1.anchorText)), authority_derivation: "keccak256('aegis-v13-reference-authority:<rótulo da campanha>') — exclusiva de avaliação, separada da raiz do produto" },
      counts: acc.counts,
      limitations: [
        "Aceite técnico: não equivale a revisão humana independente da referência nem dos rótulos.",
        "As heurísticas não foram executadas sobre os comunicados (nenhuma medição de desempenho nem seleção de conteúdo).",
        "A assinatura da execução oficial usará o rótulo da campanha; o hash do manifesto mapeado não depende do rótulo.",
      ],
    },
  };
}

if (process.argv[1]?.endsWith("reference-receipt.ts")) {
  const [dir, zip, fixture, declaration] = process.argv.slice(2);
  if (!dir || !zip || !fixture || !declaration) {
    console.error("uso: node tools/dataset/v13/reference-receipt.ts <dir-privado> <sha-zip> <sha-fixture> <sha-declaracao>");
    process.exit(2);
  }
  const { receipt, manifestText } = await buildReceipt(dir, { zip, fixture, declaration });
  mkdirSync(join(dir, "mapped"), { recursive: true });
  writeFileSync(join(dir, "mapped", "AEGIS_V13_REFERENCE_MAPPED_MANIFEST.json"), manifestText);
  writeFileSync(join(dir, "AEGIS_V13_REFERENCE_ACCEPTANCE_RECEIPT.json"), `${JSON.stringify(receipt, null, 2)}\n`);
  for (const c of receipt.checks) console.log(`${c.status}  ${c.check} — ${c.detail}`);
  console.log(JSON.stringify({ verdict: receipt.verdict, mapped_manifest: receipt.mapped_manifest }, null, 2));
  process.exitCode = receipt.verdict === "ACEITO" ? 0 : 1;
}
