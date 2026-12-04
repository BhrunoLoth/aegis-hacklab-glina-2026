/**
 * Evidências da versão candidata (Final Technology & Release Readiness) em evidence/release-candidate/: suíte com log TAP, DEV e mutação executadas NESTA versão.
 * sem sobrescrever etapas anteriores. As regras avaliadas continuam sendo a rules-v1.3 congelada.
 * R33 (integridade da infraestrutura de testes):
 *  - a suíte roda ANTES de qualquer gravação; a geração de evidências fica separada dos testes;
 *  - log TAP completo preservado em evidence/ep033/logs/ e testes reprovados nomeados;
 *  - toda gravação é atômica (arquivo temporário + rename);
 *  - os JSON de evidência VERSIONADOS (git ls-files) são validados à parte, sem enfraquecer o teste
 *    de sanitização (que continua validando todo JSON presente em evidence/).
 * Rodar `npm run mutation` antes (o resultado é copiado de evidence/ep01/mutation.json).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runDev } from "../dataset/run-dev.ts";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, findForbiddenContent, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const outDir = join(REPO_ROOT, "evidence", "release-candidate");
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
const now = () => new Date().toISOString();
const LIMIT = "rules-v1.3 não foi avaliada em conjunto independente; os casos da auditoria R32/AF são de desenvolvimento e regressão.";

// 1) Suíte completa primeiro (nada é gravado em evidence/ antes dela terminar).
const unit = spawnSync(
  process.execPath,
  ["--test", "--test-reporter=tap", "packages/core/test/**/*.test.ts", "apps/lab/test/**/*.test.ts", "tools/test/**/*.test.ts"],
  { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
);
const tap = (k: string) => Number(new RegExp(`^# ${k} (\\d+)`, "m").exec(unit.stdout)?.[1] ?? "-1");
const failed = [...unit.stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1] as string);
const rows = await runDev();
const mut = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "ep01", "mutation.json"), "utf8")) as Evidence;

// 2) Consistência dos arquivos destinados à publicação (versionados).
const tracked = execFileSync("git", ["ls-files", "evidence"], { cwd: REPO_ROOT, stdio: "pipe" })
  .toString()
  .split("\n")
  .filter((f) => f.endsWith(".json"));
// Formatos próprios já validados estruturalmente em tools/test/secrets-evidence.test.ts (aqui: só conteúdo proibido).
const special = new Set([
  "evidence/ep03/eval-run.json",
  "evidence/ep03/dev-metrics.json",
  "evidence/ep04-evm/observations.json",
  "evidence/ep03-v13/eval-run.json",
  "evidence/sepolia/deployment.json",
  "evidence/sepolia/deployment.progress.json",
]);
const trackedProblems = tracked.flatMap((f) => {
  const text = readFileSync(join(REPO_ROOT, f), "utf8");
  const forbidden = findForbiddenContent(text);
  if (special.has(f)) return forbidden.length > 0 ? [`${f}: ${forbidden.join(",")}`] : [];
  const errs = validateEvidence(JSON.parse(text));
  return [...errs, ...forbidden].map((e) => `${f}: ${e}`);
});

// 3) Gravações (atômicas), depois da execução dos testes.
writeFileAtomic(join(outDir, "logs", "suite.tap"), unit.stdout);
function save(name: string, e: Evidence) {
  const problems = validateEvidence(e);
  if (problems.length > 0) throw new Error(`${e.id}: ${problems.join("; ")}`);
  writeFileAtomic(join(outDir, `${name}.json`), `${JSON.stringify(e, null, 2)}\n`);
  console.log(`${e.id}: ${e.results.filter((r) => r.status === "PASS").length}/${e.results.length} PASS`);
}
save("unit-tests", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "rc-unit-tests",
  stage: "RELEASE-READINESS",
  scenario: "Suítes node:test com rules-v1.3 e os módulos da EP-04 (modelo semântico, ancoragem com transportes simulados, executor v13 com fixtures); log TAP completo em evidence/release-candidate/logs/suite.tap",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: [
    { check: "testes executados", status: tap("tests") > 0 ? "PASS" : "FAIL", detail: String(tap("tests")) },
    { check: "testes aprovados", status: tap("pass") === tap("tests") ? "PASS" : "FAIL", detail: String(tap("pass")) },
    { check: "falhas (nomeadas)", status: failed.length === 0 ? "PASS" : "FAIL", detail: failed.length === 0 ? "0" : failed.join(" · ") },
    { check: "evidências versionadas: schema e sanitização", status: trackedProblems.length === 0 ? "PASS" : "FAIL", detail: trackedProblems.length === 0 ? `${tracked.length} arquivos JSON versionados conferidos` : trackedProblems.join(" · ") },
  ],
  limitations: [LIMIT, "Sem testes em navegador (Chromium suspenso)."],
});
save("dev-regression", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "rc-dev-regression",
  stage: "RELEASE-READINESS",
  scenario: "Regressão de rules-v1.3 no conjunto de DESENVOLVIMENTO (DEV-01..20); não é avaliação",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: rows.map((r) => ({ check: `${r.id} (${r.label})`, status: r.acceptable ? ("PASS" as const) : ("FAIL" as const), detail: `saída ${r.output}; gabarito ${r.expectedOutput}` })),
  limitations: [LIMIT],
});
save("mutation", {
  ...mut,
  id: "rc-mutation",
  stage: "RELEASE-READINESS",
  scenario: `${mut.scenario} (execução com rules-v1.3)`,
  limitations: [...mut.limitations, LIMIT],
});

