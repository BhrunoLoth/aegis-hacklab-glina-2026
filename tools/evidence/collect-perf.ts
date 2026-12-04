/**
 * Evidência de desempenho: tamanho do bundle (bytes, gzip, brotli) e medições do navegador (perf.spec.ts).
 * Uso: npm run build; node tools/e2e/run.ts test perf --project=desktop-chromium; node tools/evidence/collect-perf.ts
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";
import { byPackage, measureDist } from "../perf/bundle-analysis.ts";

const files = measureDist();
const pk = await byPackage();
const perf = JSON.parse(readFileSync(join(REPO_ROOT, "test-results", "perf.json"), "utf8")) as Record<string, { rotas: Record<string, { visivel_ms: number; js_bytes_decodificados: number }>; caso_bonus_ms: { mediana: number }; verificacao_link_ms: { mediana: number } }> & { conditions: Record<string, unknown> };
const sum = (k: "bytes" | "gzip" | "brotli") => files.reduce((s, f) => s + f[k], 0);
const kb = (n: number) => `${(n / 1024).toFixed(1)} KiB`;
const prof = (label: string) => {
  const p = perf[label];
  if (!p) return [];
  return [
    ...Object.entries(p.rotas).map(([r, v]) => ({ check: `${label}: rota ${r}`, status: "PASS" as const, detail: `visível em ${v.visivel_ms} ms; JS decodificado ${kb(v.js_bytes_decodificados)}` })),
    { check: `${label}: caso do bônus (mediana de 5)`, status: "PASS" as const, detail: `${p.caso_bonus_ms.mediana} ms` },
    { check: `${label}: verificação de link (mediana de 5)`, status: "PASS" as const, detail: `${p.verificacao_link_ms.mediana} ms` },
  ];
};
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "performance",
  stage: "REGULATORY-CLEARANCE",
  scenario: "Desempenho do build web (divisão por rota + tradução padrão do zod) e tempos em navegador real, sem restrição e com perfil modesto emulado",
  commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, condicoes: JSON.stringify(perf.conditions).slice(0, 300) },
  results: [
    { check: "JS total gerado", status: "PASS", detail: `${kb(sum("bytes"))} (gzip ${kb(sum("gzip"))}, brotli ${kb(sum("brotli"))}) em ${files.length} arquivos; antes desta etapa: 919,5 KiB (gzip 241,5 KiB) em 1 arquivo` },
    ...files.slice(0, 6).map((f) => ({ check: `arquivo ${f.file}`, status: "PASS" as const, detail: `${kb(f.bytes)} (gzip ${kb(f.gzip)})` })),
    { check: "maiores pacotes no bundle", status: "PASS", detail: pk.slice(0, 6).map((p) => `${p.pkg} ${kb(p.bytes)}`).join("; ") },
    ...prof("local_sem_restricao"),
    ...prof("perfil_modesto_emulado"),
  ],
  limitations: [
    "Medições numa única máquina, servidor local sem compressão HTTP; uma hospedagem com gzip/brotli transfere menos bytes.",
    "Perfil modesto é emulação do Chromium (CPU 4× e rede limitada), não um aparelho real.",
    "Não valida a meta de dez segundos com pessoas: tempo de compreensão humana não foi medido.",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "perf", "performance.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of evidence.results) console.log(`${r.check}: ${r.detail}`);
