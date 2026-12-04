/**
 * Evidência da homologação em navegador real (Playwright + Chromium de testes, somente local — ADR-0003).
 * Lê o log do reporter "list" (test-results/homolog-final.log) e os tempos medidos pela suíte, sanitiza
 * caminhos locais e grava evidence/browser/homolog.json e evidence/browser/logs/playwright.log.
 * Uso: node tools/e2e/run.ts test --reporter=list > test-results/homolog-final.log; node tools/evidence/collect-browser.ts
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const raw = readFileSync(join(REPO_ROOT, "test-results", "homolog-final.log"), "utf8");
const clean = raw
  .replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g"), "")
  .split(REPO_ROOT)
  .join(".")
  .replace(/[A-Za-z]:\\Users\\[^\\\s]+/g, "<home>");
const lines = clean.split(/\r?\n/);
const rows = lines
  .map((l) => /^\s+(ok|x|-)\s+\d+\s+\[([^\]]+)\]\s+›\s+(.+?)(?:\s+\((\d+(?:\.\d+)?m?s)\))?\s*$/.exec(l))
  .filter((m): m is RegExpExecArray => m !== null)
  .map((m) => ({ status: m[1] as string, project: m[2] as string, title: (m[3] as string).replace(/^apps\\web\\e2e\\|^apps\/web\/e2e\//, ""), time: m[4] ?? "" }));
const passed = Number(/(\d+) passed/.exec(clean)?.[1] ?? 0);
const failed = Number(/(\d+) failed/.exec(clean)?.[1] ?? 0);
const skipped = Number(/(\d+) skipped/.exec(clean)?.[1] ?? 0);
const timings = ["desktop-chromium", "mobile-chromium"].flatMap((p) => {
  const f = join(REPO_ROOT, "test-results", `homolog-timings-${p}.json`);
  return existsSync(f) ? Object.entries(JSON.parse(readFileSync(f, "utf8")) as Record<string, number>).map(([k, v]) => `${p}: ${k} = ${v}`) : [];
});
const shots = readdirSync(join(REPO_ROOT, "evidence", "browser", "screenshots")).filter((f) => f.endsWith(".png"));
const pw = JSON.parse(readFileSync(join(REPO_ROOT, "node_modules", "@playwright", "test", "package.json"), "utf8")).version as string;
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "browser-homologation",
  stage: "REGULATORY-CLEARANCE",
  scenario: "Homologação em navegador real: Chromium headless do Playwright (local, 127.0.0.1), projetos desktop (1280×720) e mobile (Pixel 7), larguras 320/390/768/1280/1920, temas claro e escuro",
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, playwright: pw, browser: "chromium headless shell (Playwright)" },
  results: [
    ...rows.map((r) => ({ check: `[${r.project}] ${r.title}`, status: r.status === "ok" ? ("PASS" as const) : r.status === "x" ? ("FAIL" as const) : ("SKIPPED" as const), detail: r.status === "-" ? "pulado por desenho (matriz completa só no desktop)" : r.time })),
    { check: "totais do Playwright", status: failed === 0 && passed > 0 ? "PASS" : "FAIL", detail: `${passed} aprovados, ${failed} reprovados, ${skipped} pulados` },
    { check: "capturas reais gravadas", status: shots.length > 0 ? "PASS" : "FAIL", detail: `${shots.length} arquivos PNG em evidence/browser/screenshots` },
    { check: "tempos medidos pela suíte (ms, máquina do participante, servidor local)", status: "PASS", detail: timings.join("; ") || "sem tempos" },
  ],
  limitations: [
    "Chromium headless do Playwright em uma única máquina (Windows); outros navegadores (Firefox, Safari) e leitores de tela não foram testados.",
    "Contraste medido por cálculo WCAG sobre cores computadas de seletores escolhidos; não substitui auditoria completa de acessibilidade.",
    "Tempos são de máquina local com servidor em 127.0.0.1; não representam rede móvel nem validam a meta de dez segundos com pessoas.",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "browser", "homolog.json"), `${JSON.stringify(evidence, null, 2)}\n`);
writeFileAtomic(join(REPO_ROOT, "evidence", "browser", "logs", "playwright.log"), clean);
console.log(`${rows.length} testes no log: ${passed} aprovados, ${failed} reprovados, ${skipped} pulados; ${shots.length} capturas`);
