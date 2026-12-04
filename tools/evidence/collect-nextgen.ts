/**
 * Evidências da integração visual P0 (evidence/frontend-p0/checks.json): suíte completa,
 * build web, integridade rules-v1.0 (Git) e rules-v1.1 (árvore), sem navegador.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const outDir = join(REPO_ROOT, "evidence", "nextgen");
mkdirSync(outDir, { recursive: true });
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
const node = (args: string[]) => spawnSync(process.execPath, args, { cwd: REPO_ROOT, encoding: "utf8" });

const unit = node(["--test", "--test-reporter=tap", "packages/core/test/**/*.test.ts", "apps/lab/test/**/*.test.ts", "tools/test/**/*.test.ts"]);
const tap = (out: string, k: string) => Number(new RegExp(`^# ${k} (\\d+)`, "m").exec(out)?.[1] ?? "-1");
const frozen = node(["--test", "--test-reporter=tap", "tools/test/frozen-rules.test.ts"]);
const web = node(["--test", "--test-reporter=tap", "tools/test/web-xss.test.ts"]);
const build = node(["apps/web/build.ts"]);
const sandbox = node(["--test", "--test-reporter=tap", "packages/core/test/sandbox.test.ts"]);

const e: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "nextgen-checks",
  stage: "NEXT-GEN",
  scenario: "Next Generation: suíte completa, invalidação de resultado obsoleto, código sem texto, caso do bônus, controle A/B e rótulos de origem na Anatomia (SSR), sandbox, build e integridade das regras v1.0–v1.2",
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results: [
    { check: "suíte completa: testes executados", status: tap(unit.stdout, "tests") > 0 ? "PASS" : "FAIL", detail: String(tap(unit.stdout, "tests")) },
    { check: "suíte completa: falhas", status: tap(unit.stdout, "fail") === 0 ? "PASS" : "FAIL", detail: String(tap(unit.stdout, "fail")) },
    { check: "interface (SSR, sem navegador): testes aprovados", status: tap(web.stdout, "fail") === 0 ? "PASS" : "FAIL", detail: `${tap(web.stdout, "pass")}/${tap(web.stdout, "tests")}` },
    { check: "integridade rules-v1.0, v1.1 (Git) e v1.2 (árvore)", status: tap(frozen.stdout, "fail") === 0 && tap(frozen.stdout, "pass") === 3 ? "PASS" : "FAIL", detail: `${tap(frozen.stdout, "pass")}/3` },
    { check: "sandbox criptográfico (isolamento, 1 byte, aprovação, revogação, rollback)", status: tap(sandbox.stdout, "fail") === 0 && tap(sandbox.stdout, "pass") > 0 ? "PASS" : "FAIL", detail: `${tap(sandbox.stdout, "pass")}/${tap(sandbox.stdout, "tests")}` },
    { check: "build web", status: build.status === 0 ? "PASS" : "FAIL", detail: build.stdout.trim().split("\n").pop() ?? "" },
  ],
  limitations: [
    "Sem teste em navegador (Chromium suspenso): responsividade, contraste real e leitor de tela não foram validados.",
    "Renderização estática (SSR) não equivale a teste em navegador.",
  ],
};
const problems = validateEvidence(e);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileSync(join(outDir, "checks.json"), `${JSON.stringify(e, null, 2)}\n`);
console.log(`${e.id}: ${e.results.filter((r) => r.status === "PASS").length}/${e.results.length} PASS`);
