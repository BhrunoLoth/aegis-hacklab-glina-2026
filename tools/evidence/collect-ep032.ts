/**
 * Evidências da EP-03.2 (rules-v1.2), gravadas em evidence/ep032/ sem sobrescrever as anteriores:
 * - unit-tests.json       todas as suítes node:test (inclui hardening-v11)
 * - dev-regression.json   regressão no conjunto DEV (não é avaliação)
 * - mutation.json         cópia do resultado de `npm run mutation` (rodar antes), com estágio EP-03.1
 * Não lê nem executa o conjunto reservado.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runDev } from "../dataset/run-dev.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const outDir = join(REPO_ROOT, "evidence", "ep032");
mkdirSync(outDir, { recursive: true });
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
const now = () => new Date().toISOString();
const LIMIT = "rules-v1.2 não foi avaliada no conjunto reservado; resultados de testes sintéticos não medem eficácia real.";

function save(name: string, e: Evidence) {
  const problems = validateEvidence(e);
  if (problems.length > 0) throw new Error(`${e.id}: ${problems.join("; ")}`);
  writeFileSync(join(outDir, `${name}.json`), `${JSON.stringify(e, null, 2)}\n`);
  console.log(`${e.id}: ${e.results.filter((r) => r.status === "PASS").length}/${e.results.length} PASS`);
}

const unit = spawnSync(
  process.execPath,
  ["--test", "--test-reporter=tap", "packages/core/test/**/*.test.ts", "apps/lab/test/**/*.test.ts", "tools/test/**/*.test.ts"],
  { cwd: REPO_ROOT, encoding: "utf8" },
);
const tap = (k: string) => Number(new RegExp(`^# ${k} (\\d+)`, "m").exec(unit.stdout)?.[1] ?? "-1");
save("unit-tests", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep032-unit-tests",
  stage: "EP-03.2",
  scenario: "Suítes node:test com rules-v1.2 (inclui testes de consistência de confiança R31 e conflitos entre dimensões)",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: [
    { check: "testes executados", status: tap("tests") > 0 ? "PASS" : "FAIL", detail: String(tap("tests")) },
    { check: "testes aprovados", status: tap("pass") === tap("tests") ? "PASS" : "FAIL", detail: String(tap("pass")) },
    { check: "falhas", status: tap("fail") === 0 ? "PASS" : "FAIL", detail: [String(tap("fail")), ...[...unit.stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1])].join(" · ") },
  ],
  limitations: [LIMIT, "Sem testes em navegador (Chromium suspenso)."],
});

const rows = await runDev();
save("dev-regression", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep032-dev-regression",
  stage: "EP-03.2",
  scenario: "Regressão de rules-v1.2 no conjunto de DESENVOLVIMENTO (DEV-01..20); não é avaliação",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: rows.map((r) => ({
    check: `${r.id} (${r.label})`,
    status: r.acceptable ? ("PASS" as const) : ("FAIL" as const),
    detail: `saída ${r.output}; gabarito ${r.expectedOutput}`,
  })),
  limitations: [LIMIT, "Casos usados no desenvolvimento das regras."],
});

const mut = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "ep01", "mutation.json"), "utf8")) as Evidence;
save("mutation", {
  ...mut,
  id: "ep032-mutation",
  stage: "EP-03.2",
  scenario: `${mut.scenario} (execução com rules-v1.2, incluindo 5 mutantes novos)`,
  limitations: [...mut.limitations, LIMIT],
});
