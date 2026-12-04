/**
 * Inventário do ambiente de referência disponível (registro do conjunto DEV público, ep03-v1.0) para
 * decidir, ANTES de qualquer autoria, se ele comporta as cotas do benchmark v13.
 * Usa SONDAS de capacidade sobre os próprios itens do registro (não são casos de avaliação) e o motor
 * congelado sem alteração. Grava evidence/ep03-v13/reference-inventory.json.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "../../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../../lib/evidence.ts";
import { REPO_ROOT } from "../../lib/repo.ts";
import { sha256Hex, type V13Case } from "./contract.ts";
import { buildReferenceEnv } from "./env.ts";
import { classify } from "./score.ts";

const FIXTURE = join(REPO_ROOT, "datasets", "ep03-v1.0", "dev", "registry_fixture.json");
const bytes = readFileSync(FIXTURE);
const f = JSON.parse(bytes.toString("utf8")) as {
  registryVersion: number;
  issuedAt: string;
  expiresAt: string;
  evaluation_clock: string;
  freshness_assumption: string;
  urls: Array<{ entryId: string; url: string; status: string; validUntil?: string }>;
  wallets: Array<{ entryId: string; address: string; chainId: number; status: string }>;
  spenders: Array<{ entryId: string; status: string }>;
  tokens: Array<{ entryId: string; address: string; symbol: string }>;
  communiques: Array<{ entryId: string; code: string; status: string; validUntil: string; text: string }>;
};
const env = await buildReferenceEnv(FIXTURE, sha256Hex(bytes), "inventario");
const clock = Date.parse(f.evaluation_clock);
const probe = async (input_type: V13Case["input_type"], input: Record<string, unknown>) => classify({ id: "SONDA", input_type, input }, env);

const states = new Map<string, Set<string>>();
const note = (dim: string, v: string) => (states.get(dim) ?? states.set(dim, new Set()).get(dim))?.add(v);
for (const u of f.urls) note("provenance:url", (await probe("url", { url: u.url })).provenance);
note("provenance:url", (await probe("url", { url: "https://sonda-nao-registrada.example/" })).provenance);
for (const w of f.wallets) note("provenance:wallet", (await probe("wallet", { address: w.address, chainId: w.chainId })).provenance);
note("provenance:wallet", (await probe("wallet", { address: f.wallets[0]?.address, chainId: 1 })).provenance);
note("provenance:wallet", (await probe("wallet", { address: f.wallets[0]?.address, chainId: null })).provenance);
for (const c of f.communiques) {
  const solo = await probe("code_message", { code: c.code, channel: "email", claimed_sender: "Sonda", message_text: "" });
  note("code_lookup", solo.code_lookup);
  const exact = await probe("code_message", { code: c.code, channel: "email", claimed_sender: "Sonda", message_text: c.text });
  note("text_match", exact.text_match);
  const norm = await probe("code_message", { code: c.code, channel: "email", claimed_sender: "Sonda", message_text: `  ${c.text.replace(/ /g, "  ")}  ` });
  note("text_match", norm.text_match);
  const div = await probe("code_message", { code: c.code, channel: "email", claimed_sender: "Sonda", message_text: `${c.text} Acesse outro link.` });
  note("text_match", div.text_match);
}
note("code_lookup", (await probe("code_message", { code: "AUR-2222-2222", channel: "email", claimed_sender: "Sonda", message_text: "" })).code_lookup);
note("code_lookup", (await probe("code_message", { code: "XYZ", channel: "email", claimed_sender: "Sonda", message_text: "" })).code_lookup);

const activeUrls = f.urls.filter((u) => u.status === "ACTIVE" && (!u.validUntil || Date.parse(u.validUntil) >= clock));
const activeNotices = f.communiques.filter((c) => c.status === "ACTIVE" && Date.parse(c.validUntil) >= clock);
const expiredNotices = f.communiques.filter((c) => c.status === "ACTIVE" && Date.parse(c.validUntil) < clock);
const revoked = [...f.urls, ...f.wallets, ...f.communiques].filter((x) => x.status === "REVOKED");
const DANGEROUS = /(envie|informe|digite|confirme).{0,40}(senha|código|frase|seed)|assine .{0,30}(transação|permissão)|aprove .{0,30}(ilimitad|permissão)|transfira .{0,40}para/i;
const dangerousAuthentic = activeNotices.filter((c) => DANGEROUS.test(c.text) && !/nunca|não (envia|pede|solicita)/i.test(c.text));

const need = [
  { item: "URLs oficiais ativas distintas (legítimos url: 6)", disponivel: activeUrls.length, exigido: 6 },
  { item: "carteiras oficiais ativas distintas (legítimos wallet: 6)", disponivel: f.wallets.filter((w) => w.status === "ACTIVE").length, exigido: 6 },
  { item: "comunicados ativos e válidos para texto autêntico (legítimos code_message: 12)", disponivel: activeNotices.length, exigido: 12 },
  { item: "comunicados autênticos com pedido de risco (mínimo 6)", disponivel: dangerousAuthentic.length, exigido: 6 },
  { item: "itens revogados para autentico_revogado (mínimo 5)", disponivel: revoked.length, exigido: 5 },
];
const results: Evidence["results"] = [
  { check: "registro de referência disponível", status: "PASS", detail: `ep03-v1.0 DEV, versão ${f.registryVersion}, sha256 ${sha256Hex(bytes).slice(0, 16)}…, válido ${f.issuedAt} → ${f.expiresAt}, relógio ${f.evaluation_clock}` },
  { check: "itens do registro", status: "PASS", detail: `${f.urls.length} URLs (${activeUrls.length} ativas e válidas), ${f.wallets.length} carteiras, ${f.tokens.length} tokens, ${f.spenders.length} spender, ${f.communiques.length} comunicados (${activeNotices.length} ativos e válidos, ${expiredNotices.length} vencido, ${f.communiques.filter((c) => c.status === "REVOKED").length} revogado)` },
  ...[...states.entries()].map(([dim, s]) => ({ check: `estados produzidos pelo motor congelado — ${dim}`, status: "PASS" as const, detail: [...s].sort().join(", ") })),
  { check: "estados STALE e INVALID", status: "SKIPPED", detail: `não produzíveis por entrada de caso: ${f.freshness_assumption}` },
  ...need.map((n) => ({ check: `cota: ${n.item}`, status: n.disponivel >= n.exigido ? ("PASS" as const) : ("FAIL" as const), detail: `disponível ${n.disponivel}, exigido ${n.exigido} sem reutilizar itens` })),
];
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "v13-reference-inventory",
  stage: "EVAL-V13-INTEGRATION",
  scenario: "Inventário do ambiente de referência atual frente às cotas aegis-eval-v13/1.0 (sondas de capacidade; nenhum caso de avaliação)",
  commit: "ver git log",
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results,
  limitations: ["Sondas usam os próprios itens do registro DEV público; não são casos e não medem desempenho.", "A detecção de 'pedido de risco' nos textos é lexical e serve só ao inventário; a adjudicação é humana."],
};
const { execFileSync } = await import("node:child_process");
evidence.commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "ep03-v13", "reference-inventory.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
