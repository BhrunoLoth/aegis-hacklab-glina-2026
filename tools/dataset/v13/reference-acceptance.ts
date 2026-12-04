/**
 * Aceite objetivo do registro sintético de referência da avaliação v13 (fixture no formato do adaptador
 * congelado ep03-env.ts). Não altera o adaptador nem as regras: só confere se o fixture recebido
 *  (1) é aceito sem ambiguidade pelo mapeamento congelado e pelo schema estrito do núcleo;
 *  (2) produz um manifesto dentro dos limites (64 KiB, 256 entradas) e assinável/verificável;
 *  (3) tem a CAPACIDADE mínima aprovada (contagens objetivas por estado e, se fornecida pelo custodiante,
 *      a declaração de capacidade com relações autêntico → revogado verificáveis no texto).
 * Uso: node tools/dataset/v13/reference-acceptance.ts <fixture.json> [declaracao.json]
 */
import { readFileSync } from "node:fs";
import { ManifestSchema, normalizeCode, normalizeText, normalizeUrl, serializeManifest, verifyUrl, memoryCheckpointStore, signRegistry, type TrustedConfig } from "@aegis/core";
import { getAddress, keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { fixtureToManifest } from "../ep03-env.ts";
import { sha256Hex } from "./contract.ts";

export const REFERENCE_CAPACITY = {
  activeUrls: 10,
  revokedUrls: 2,
  activeWalletsSepolia: 8,
  revokedWallets: 2,
  otherChainWallets: 1,
  tokens: 3,
  spenders: 2,
  activeValidNotices: 20,
  revokedNotices: 3,
  expiredNotices: 2,
  legitNotices: 12,
  authenticRiskNotices: 8,
  educationalNotices: 4,
  revocationRelations: 5,
} as const;

const ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const ADDR = /^0x[0-9a-fA-F]{40}$/;
const TOP_REQUIRED = ["issuer", "registryVersion", "issuedAt", "expiresAt", "evaluation_clock", "urls", "wallets", "spenders", "tokens", "communiques"];
const TOP_OPTIONAL = ["fixture_version", "aviso", "freshness_assumption", "investor_test_addresses"];
const KEYS: Record<string, { req: string[]; opt: string[] }> = {
  urls: { req: ["entryId", "url", "status"], opt: ["validUntil", "revocationReason"] },
  wallets: { req: ["entryId", "address", "chainId", "role", "status"], opt: ["validUntil", "revocationReason"] },
  spenders: { req: ["entryId", "address", "chainId", "role", "status", "allowanceCeiling"], opt: [] },
  tokens: { req: ["entryId", "address", "chainId", "symbol", "name", "decimals"], opt: [] },
  communiques: { req: ["entryId", "code", "status", "validUntil", "channel", "text"], opt: ["revocationReason"] },
};

export interface CapacityDeclaration {
  schema: "aegis-v13-reference-capacity/1.0";
  legit_notices: string[];
  authentic_risk_notices: string[];
  educational_notices: string[];
  revocation_relations: Array<{ notice: string; revoked_object: string }>;
}

export interface AcceptanceResult {
  sha256: string;
  errors: string[];
  counts: Record<string, number>;
  manifestBytes: number;
  entries: number;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export async function checkReferenceFixture(bytes: Uint8Array, declaration?: CapacityDeclaration | null): Promise<AcceptanceResult> {
  const errors: string[] = [];
  const sha256 = sha256Hex(bytes);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (text.charCodeAt(0) === 0xfeff) errors.push("BOM presente");
  if (text.includes("\r")) errors.push("CR presente (exige LF)");
  const f = JSON.parse(text) as Record<string, unknown>;
  for (const k of TOP_REQUIRED) if (!(k in f)) errors.push(`campo obrigatório ausente: ${k}`);
  for (const k of Object.keys(f)) if (![...TOP_REQUIRED, ...TOP_OPTIONAL].includes(k)) errors.push(`campo de topo desconhecido (o adaptador ignoraria): ${k}`);
  const issuer = f.issuer as Record<string, unknown> | undefined;
  if (!isObj(issuer) || typeof issuer.issuerId !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(issuer.issuerId) || typeof issuer.displayName !== "string") errors.push("issuer inválido (issuerId minúsculo, displayName)");
  for (const k of ["issuedAt", "expiresAt", "evaluation_clock"]) if (typeof f[k] !== "string" || !ISO.test(f[k] as string)) errors.push(`${k} deve ser ISO 8601 UTC com segundos inteiros`);
  const clock = Date.parse(String(f.evaluation_clock));
  if (!(Date.parse(String(f.issuedAt)) <= clock && clock < Date.parse(String(f.expiresAt)))) errors.push("evaluation_clock fora da validade do registro");
  const ids = new Set<string>();
  for (const kind of Object.keys(KEYS)) {
    const list = f[kind];
    if (!Array.isArray(list)) continue;
    list.forEach((e, i) => {
      const where = `${kind}[${i}]`;
      if (!isObj(e)) return errors.push(`${where}: não é objeto`);
      const spec = KEYS[kind] as { req: string[]; opt: string[] };
      for (const k of spec.req) if (!(k in e)) errors.push(`${where}: ausente ${k}`);
      for (const k of Object.keys(e)) if (![...spec.req, ...spec.opt].includes(k)) errors.push(`${where}: campo desconhecido ${k}`);
      const id = String(e.entryId).toLowerCase();
      if (!ID.test(String(e.entryId))) errors.push(`${where}: entryId inválido`);
      if (ids.has(id)) errors.push(`${where}: entryId repetido (${id})`);
      ids.add(id);
      if ("status" in e && !["ACTIVE", "REVOKED"].includes(String(e.status))) errors.push(`${where}: status inválido`);
      if ("validUntil" in e && !ISO.test(String(e.validUntil))) errors.push(`${where}: validUntil inválido`);
      if (e.status === "REVOKED" && typeof e.revocationReason !== "string") errors.push(`${where}: revogado sem revocationReason (o adaptador usaria um texto genérico)`);
      if ("address" in e && !ADDR.test(String(e.address))) errors.push(`${where}: address inválido`);
      if (kind === "urls") {
        const n = normalizeUrl(String(e.url));
        if (!n.ok) errors.push(`${where}: URL recusada pela normalização (${n.reason})`);
        else if (n.canonical !== e.url) errors.push(`${where}: URL não está na forma canônica (${n.canonical})`);
      }
      if (kind === "communiques") {
        if (!normalizeCode(String(e.code)).ok) errors.push(`${where}: código inválido`);
        else if (normalizeCode(String(e.code)).ok && (normalizeCode(String(e.code)) as { code: string }).code !== e.code) errors.push(`${where}: código fora da forma canônica`);
        if (!["email", "sms"].includes(String(e.channel))) errors.push(`${where}: channel deve ser email ou sms (o adaptador converteria outros valores em email)`);
        if (normalizeText(String(e.text)) !== e.text) errors.push(`${where}: texto não normalizado (NFC, LF, sem espaços nas extremidades)`);
      }
    });
  }
  // Manifesto pelo mapeamento congelado + schema estrito + limites.
  let manifestBytes = 0;
  let entries = 0;
  try {
    const manifest = fixtureToManifest(f as never);
    const parsed = ManifestSchema.safeParse(manifest);
    if (!parsed.success) errors.push(`manifesto recusado pelo schema do núcleo: ${parsed.error.issues.slice(0, 3).map((x) => `${x.path.join(".")} ${x.message}`).join("; ")}`);
    const ser = serializeManifest(manifest);
    manifestBytes = new TextEncoder().encode(ser).length;
    entries = manifest.entries.length;
    if (manifestBytes > 64 * 1024) errors.push(`manifesto com ${manifestBytes} bytes (limite 65536)`);
    if (entries > 256) errors.push(`manifesto com ${entries} entradas (limite 256)`);
    // Assinatura e verificação de ida e volta com autoridade de teste derivada.
    const auth = privateKeyToAccount(keccak256(stringToBytes("aegis-v13-reference-acceptance")));
    const signed = await signRegistry(ser, auth, manifest);
    const firstUrl = (f.urls as Array<{ url: string; status: string }>).find((u) => u.status === "ACTIVE");
    if (firstUrl) {
      const config: TrustedConfig = { environment: "local-preview", issuerId: manifest.issuerId, registryAuthority: auth.address, writeApprover: privateKeyToAccount(keccak256(stringToBytes("aegis-v13-reference-acceptance:approver"))).address, minRegistryVersion: 1 };
      const enc = new TextEncoder();
      const r = await verifyUrl(firstUrl.url, { config, now: new Date(clock), checkpoints: memoryCheckpointStore(), fetchRegistry: async () => ({ manifestBytes: enc.encode(signed.manifestText), anchorBytes: enc.encode(signed.anchorText) }) });
      if (r.state !== "RECOGNIZED") errors.push(`ida e volta de assinatura/verificação falhou (${r.state})`);
    }
  } catch (e) {
    errors.push(`mapeamento congelado falhou: ${(e as Error).message.slice(0, 160)}`);
  }
  // Capacidade objetiva.
  const L = <T>(k: string) => (Array.isArray(f[k]) ? (f[k] as T[]) : []);
  const valid = (e: { status: string; validUntil?: string }) => e.status === "ACTIVE" && (!e.validUntil || Date.parse(e.validUntil) > clock);
  const urls = L<{ status: string; validUntil?: string }>("urls");
  const wallets = L<{ status: string; chainId: number; validUntil?: string }>("wallets");
  const notices = L<{ entryId: string; status: string; validUntil: string; text: string }>("communiques");
  const counts: Record<string, number> = {
    activeUrls: urls.filter(valid).length,
    revokedUrls: urls.filter((u) => u.status === "REVOKED").length,
    activeWalletsSepolia: wallets.filter((w) => valid(w) && w.chainId === 11155111).length,
    revokedWallets: wallets.filter((w) => w.status === "REVOKED").length,
    otherChainWallets: wallets.filter((w) => w.chainId !== 11155111).length,
    tokens: L("tokens").length,
    spenders: L("spenders").length,
    activeValidNotices: notices.filter(valid).length,
    revokedNotices: notices.filter((n) => n.status === "REVOKED").length,
    expiredNotices: notices.filter((n) => n.status === "ACTIVE" && Date.parse(n.validUntil) <= clock).length,
    distinctNoticeTexts: new Set(notices.map((n) => n.text)).size,
  };
  if (counts.distinctNoticeTexts !== notices.length) errors.push("comunicados com texto repetido");
  for (const [k, min] of Object.entries(REFERENCE_CAPACITY)) if (k in counts && (counts[k] as number) < min) errors.push(`capacidade: ${k} = ${counts[k]} (mínimo ${min})`);
  // Declaração de capacidade (rótulos humanos do custodiante), conferida contra o fixture.
  if (declaration) {
    const byId = new Map(notices.map((n) => [n.entryId.toLowerCase(), n]));
    const objText = new Map<string, { status: string; needle: string }>();
    for (const u of L<{ entryId: string; url: string; status: string }>("urls")) objText.set(u.entryId.toLowerCase(), { status: u.status, needle: u.url });
    for (const w of L<{ entryId: string; address: string; status: string }>("wallets")) objText.set(w.entryId.toLowerCase(), { status: w.status, needle: getAddress(w.address.toLowerCase()).toLowerCase() });
    const need = (list: string[], min: number, name: string, mustBeValid: boolean) => {
      const uniq = new Set(list.map((x) => x.toLowerCase()));
      if (uniq.size < min) errors.push(`declaração: ${name} = ${uniq.size} (mínimo ${min})`);
      for (const id of uniq) {
        const n = byId.get(id);
        if (!n) errors.push(`declaração: ${name} cita ${id}, que não é comunicado do registro`);
        else if (mustBeValid && !valid(n)) errors.push(`declaração: ${name} ${id} não está ativo e válido no relógio`);
      }
      counts[`declarado:${name}`] = uniq.size;
    };
    need(declaration.legit_notices, REFERENCE_CAPACITY.legitNotices, "legit_notices", true);
    need(declaration.authentic_risk_notices, REFERENCE_CAPACITY.authenticRiskNotices, "authentic_risk_notices", true);
    need(declaration.educational_notices, REFERENCE_CAPACITY.educationalNotices, "educational_notices", true);
    const overlap = declaration.legit_notices.filter((x) => declaration.authentic_risk_notices.includes(x));
    if (overlap.length > 0) errors.push(`declaração: comunicados ao mesmo tempo legítimos e de pedido de risco: ${overlap.join(", ")}`);
    const pairs = new Set<string>();
    const relNotices = new Set<string>();
    for (const r of declaration.revocation_relations) {
      const n = byId.get(r.notice.toLowerCase());
      const o = objText.get(r.revoked_object.toLowerCase());
      if (!n || !o) {
        errors.push(`declaração: relação ${r.notice} → ${r.revoked_object} cita item inexistente`);
        continue;
      }
      if (o.status !== "REVOKED") errors.push(`declaração: ${r.revoked_object} não está revogado`);
      if (!n.text.toLowerCase().includes(o.needle.toLowerCase())) errors.push(`declaração: o texto de ${r.notice} não cita ${r.revoked_object} (relação não verificável)`);
      pairs.add(`${r.notice.toLowerCase()}→${r.revoked_object.toLowerCase()}`);
      relNotices.add(r.notice.toLowerCase());
    }
    counts["declarado:revocation_relations"] = pairs.size;
    counts["declarado:revocation_relation_notices"] = relNotices.size;
    if (pairs.size < REFERENCE_CAPACITY.revocationRelations || relNotices.size < REFERENCE_CAPACITY.revocationRelations) errors.push(`declaração: relações autêntico → revogado = ${pairs.size} pares em ${relNotices.size} comunicados distintos (mínimo ${REFERENCE_CAPACITY.revocationRelations} de cada)`);
  } else {
    errors.push("declaração de capacidade do custodiante não fornecida (legítimos, pedidos de risco, educativos e relações autêntico → revogado)");
  }
  return { sha256, errors, counts, manifestBytes, entries };
}

if (process.argv[1]?.endsWith("reference-acceptance.ts")) {
  const [fx, decl] = process.argv.slice(2);
  if (!fx) {
    console.error("uso: node tools/dataset/v13/reference-acceptance.ts <fixture.json> [declaracao.json]");
    process.exit(2);
  }
  const r = await checkReferenceFixture(readFileSync(fx), decl ? (JSON.parse(readFileSync(decl, "utf8")) as CapacityDeclaration) : null);
  console.log(JSON.stringify({ sha256: r.sha256, manifestBytes: r.manifestBytes, entries: r.entries, counts: r.counts }, null, 2));
  console.log(r.errors.length === 0 ? "ACEITO" : `RECUSADO (${r.errors.length}):\n- ${r.errors.join("\n- ")}`);
  process.exitCode = r.errors.length === 0 ? 0 : 1;
}
