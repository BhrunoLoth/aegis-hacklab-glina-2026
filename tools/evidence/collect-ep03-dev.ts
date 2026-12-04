/**
 * Evidência da execução no conjunto de DESENVOLVIMENTO (ep03-v1.0, DEV-01..20).
 * NÃO é avaliação: as regras foram ajustadas com estes mesmos casos.
 * Grava evidence/ep03/dev-run.json.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runDev } from "../dataset/run-dev.ts";
import { type Evidence, EVIDENCE_SCHEMA_VERSION, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const rows = await runDev();
let commit = "sem-commit";
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
} catch {
  // repositório sem commits
}
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep03-dev-run",
  stage: "EP-03",
  scenario: "DESENVOLVIMENTO (não é avaliação): dataset ep03-v1.0 DEV-01..20 no ambiente de teste separado",
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, dataset: "ep03-v1.0 (dev)", freeze: "344487d168d6d72c604d3b0aeaec7814f74bf2a6" },
  results: rows.map((r) => ({
    check: `${r.id} (${r.label})`,
    status: r.acceptable ? "PASS" : "FAIL",
    detail: `saída ${r.output}; gabarito ${r.expectedOutput}; procedência ${r.provenanceOk ? "=" : "≠"}; indícios ${JSON.stringify(r.indicators)}`,
  })),
  limitations: [
    "Regras ajustadas com estes mesmos 20 casos: o acerto aqui não estima desempenho.",
    "Casos sintéticos gerados por LLM da mesma família do autor das regras; sem revisão humana dos rótulos.",
    "Avaliação no conjunto reservado (40 casos) depende de autorização separada.",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
mkdirSync(join(REPO_ROOT, "evidence", "ep03"), { recursive: true });
writeFileSync(join(REPO_ROOT, "evidence", "ep03", "dev-run.json"), `${JSON.stringify(evidence, null, 2)}\n`);
console.log(`dev: ${rows.filter((r) => r.acceptable).length}/${rows.length} dentro do aceitável (desenvolvimento)`);
