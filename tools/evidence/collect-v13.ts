/**
 * Evidências da integração científica v13 (sem nenhum caso reservado): suíte completa com log TAP,
 * testes de contrato, integração, concorrência/recuperação e congelamento, nomeados individualmente.
 * Grava evidence/ep03-v13/integration-tests.json e evidence/ep03-v13/logs/suite.tap.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";
import { checkExecutorFreeze, checkFrozenV13 } from "../dataset/run-eval-v13.ts";
import { checkExecutorFreezeV2, checkExecutorFreezeV3 } from "../dataset/v13/final.ts";

const suite = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "packages/core/test/**/*.test.ts", "apps/lab/test/**/*.test.ts", "tools/test/**/*.test.ts"], { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const v13 = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "tools/test/v13-contract.test.ts", "tools/test/v13-integration.test.ts", "tools/test/v13-freeze.test.ts"], { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const tap = (o: string, k: string) => Number(new RegExp(`^# ${k} (\\d+)`, "m").exec(o)?.[1] ?? "-1");
const named = (o: string) => [...o.matchAll(/^\s*(ok|not ok) \d+ - (.+)$/gm)].map((m) => ({ ok: m[1] === "ok", name: (m[2] as string).trim() }));
writeFileAtomic(join(REPO_ROOT, "evidence", "ep03-v13", "logs", "suite.tap"), suite.stdout);
writeFileAtomic(join(REPO_ROOT, "evidence", "ep03-v13", "logs", "v13.tap"), v13.stdout);
const leaf = named(v13.stdout);
const f2 = checkExecutorFreezeV2((f) => execFileSync("git", ["show", `eval-v13-executor-frozen-v2:${f}`], { cwd: REPO_ROOT }));
const f3 = checkExecutorFreezeV3();
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "v13-integration-tests",
  stage: "EVAL-V13-INTEGRATION",
  scenario: "Integração do contrato aegis-eval-v13/1.0 e emenda 1.2, testada só com fixtures artificiais; logs TAP completos em evidence/ep03-v13/logs/",
  commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results: [
    { check: "suíte completa", status: tap(suite.stdout, "fail") === 0 && tap(suite.stdout, "pass") > 0 ? "PASS" : "FAIL", detail: `${tap(suite.stdout, "pass")}/${tap(suite.stdout, "tests")}` },
    { check: "testes v13 (contrato, integração, congelamento)", status: tap(v13.stdout, "fail") === 0 ? "PASS" : "FAIL", detail: `${tap(v13.stdout, "pass")}/${tap(v13.stdout, "tests")}` },
    ...leaf.map((t) => ({ check: t.name.slice(0, 200), status: t.ok ? ("PASS" as const) : ("FAIL" as const) })),
    { check: "congelamento v2 preservado (conteúdo da tag)", status: f2.ok ? "PASS" : "FAIL", detail: `${f2.count} arquivos; divergentes: ${f2.mismatches.length}` },
    { check: "congelamento v3 candidato (árvore)", status: f3.ok ? "PASS" : "FAIL", detail: `${f3.count} arquivos; divergentes: ${f3.mismatches.length}` },
    { check: "congelamento anterior e rules-v1.3", status: checkExecutorFreeze().ok && checkFrozenV13().ok ? "PASS" : "FAIL", detail: "eval-v13-executor-frozen e 14 hashes da v1.3" },
  ],
  limitations: ["Somente fixtures artificiais descartáveis; nenhum caso reservado foi criado, recebido ou executado.", "Geração e execução final dependem de decisões posteriores e distintas do participante."],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "ep03-v13", "integration-tests.json"), `${JSON.stringify(evidence, null, 2)}\n`);
console.log(evidence.results.slice(0, 2).map((r) => `${r.check}: ${r.detail}`).join("\n"));
console.log(`${evidence.results.filter((r) => r.status === "FAIL").length} falhas`);
