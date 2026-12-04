/**
 * Coleta evidências sanitizadas da EP-03 executando de fato:
 * - evidence/ep03/unit-tests.json       (todas as suítes node:test seguras)
 * - evidence/ep03/protocol-examples.json (exemplos fictícios do Protocolo do Investidor, D01)
 * evidence/ep03/dev-run.json e incident-exercise.json têm coletores próprios.
 * Não lê, não busca e não executa casos de avaliação.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assess } from "@aegis/core";
import { demoDeps, PROTOCOL_EXAMPLES } from "../demo/protocol-examples.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const outDir = join(REPO_ROOT, "evidence", "ep03");
mkdirSync(outDir, { recursive: true });
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
const lock = JSON.parse(readFileSync(join(REPO_ROOT, "package-lock.json"), "utf8")).packages;
const ver = (p: string) => String(lock[`node_modules/${p}`]?.version ?? "?");

function save(e: Evidence) {
  const problems = validateEvidence(e);
  if (problems.length > 0) throw new Error(`${e.id}: ${problems.join("; ")}`);
  writeFileSync(join(outDir, `${e.id.replace(/^ep03-/, "")}.json`), `${JSON.stringify(e, null, 2)}\n`);
  console.log(`${e.id}: ${e.results.filter((r) => r.status === "PASS").length}/${e.results.length} PASS`);
}

const unit = spawnSync(
  process.execPath,
  ["--test", "--test-reporter=tap", "packages/core/test/**/*.test.ts", "apps/lab/test/**/*.test.ts", "tools/test/**/*.test.ts"],
  { cwd: REPO_ROOT, encoding: "utf8" },
);
const tap = (k: string) => Number(new RegExp(`^# ${k} (\\d+)`, "m").exec(unit.stdout)?.[1] ?? "-1");
save({
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep03-unit-tests",
  stage: "EP-03",
  scenario: "Suítes node:test: núcleo (inclui Transaction Guard e Human Shield), laboratório corrigido, dataset de desenvolvimento, fluxos da demo, exercício de incidente e guardas do repositório",
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, typescript: ver("typescript"), viem: ver("viem"), zod: ver("zod") },
  results: [
    { check: "testes executados", status: tap("tests") > 0 ? "PASS" : "FAIL", detail: String(tap("tests")) },
    { check: "testes aprovados", status: tap("pass") === tap("tests") ? "PASS" : "FAIL", detail: String(tap("pass")) },
    { check: "falhas", status: tap("fail") === 0 ? "PASS" : "FAIL", detail: String(tap("fail")) },
  ],
  limitations: [
    "Casos sintéticos e fictícios; não medem taxa de acerto em comunicações reais.",
    "Sem testes em navegador (Chromium suspenso, R04).",
  ],
});

const results: Evidence["results"] = [];
for (const [k, c] of Object.entries(PROTOCOL_EXAMPLES)) {
  const s = await assess(c, demoDeps());
  const ids = s.indicators.filter((i) => i.severity !== "informativa").map((i) => i.ruleId);
  results.push({ check: `${k} (${c.kind})`, status: s.output === "PERIGO" ? "PASS" : "FAIL", detail: `${s.output}; ${ids.join(", ") || "sem indícios"}` });
}
save({
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep03-protocol-examples",
  stage: "EP-03",
  scenario: "Seis exemplos fictícios de golpe do Protocolo do Investidor avaliados com o registro de demonstração",
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, viem: ver("viem") },
  results,
  limitations: [
    "Exemplos escritos pelo mesmo autor das regras: ilustram o comportamento, não medem eficácia.",
    "Sem teste com usuários; a meta de decisão em ~10 s não foi medida.",
  ],
});
