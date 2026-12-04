/** Executa o exercício fictício de incidente e grava evidence/ep03/incident-exercise.json. */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Evidence, EVIDENCE_SCHEMA_VERSION, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";
import { runIncidentExercise } from "./exercise.ts";

const { steps, closed } = await runIncidentExercise();
let commit = "sem-commit";
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
} catch {
  // sem commits
}
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep03-incident-exercise",
  stage: "EP-03",
  scenario: "Exercício fictício: carteira oficial de aportes comprometida (laboratório local + emissor independente)",
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results: [
    ...steps.map((s) => ({
      check: `${s.phase} (${s.plannedWindow}): ${s.action}`,
      status: s.executed ? ("PASS" as const) : ("FAIL" as const),
      detail: `medido: ${s.measuredMs} ms automatizados; ${s.result}`,
    })),
    { check: "critério de encerramento", status: closed ? "PASS" : "FAIL", detail: "carteira revogada no registro, alerta reconhecido, evidências preservadas" },
  ],
  limitations: [
    "Tempos medidos são de execução automatizada local; não incluem decisão humana, comunicação real nem coordenação.",
    "Os tempos previstos (0-5, 5-10, 10-20, 20-30 min) são metas do procedimento, não medições.",
    "Nenhuma mensagem real foi enviada; nenhum sistema externo foi acionado.",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
mkdirSync(join(REPO_ROOT, "evidence", "ep03"), { recursive: true });
writeFileSync(join(REPO_ROOT, "evidence", "ep03", "incident-exercise.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const s of steps) console.log(`${s.executed ? "OK" : "XX"} ${s.phase} ${s.measuredMs}ms — ${s.result}`);
