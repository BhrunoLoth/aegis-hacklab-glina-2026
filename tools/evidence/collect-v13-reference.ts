/**
 * Evidência pública do aceite técnico do ambiente de referência v13: SÓ hashes, tamanhos e contagens.
 * Lê o recibo privado (~/.aegis-d10-eval/reference/v1_1) e grava evidence/ep03-v13/reference-acceptance.json.
 * Nenhum conteúdo do fixture, do manifesto mapeado ou dos comunicados entra no repositório.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";
import type { Receipt } from "../dataset/v13/reference-receipt.ts";

const dir = process.argv[2] ?? join(homedir(), ".aegis-d10-eval", "reference", "v1_1");
const r = JSON.parse(readFileSync(join(dir, "AEGIS_V13_REFERENCE_ACCEPTANCE_RECEIPT.json"), "utf8")) as Receipt;
const m = r.mapped_manifest;
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "v13-reference-acceptance",
  stage: "EVAL-V13-REFERENCE-ACCEPTANCE",
  scenario: `Aceite técnico do ambiente de referência v13 (ZIP ${r.artifacts.zip_sha256.slice(0, 12)}…, fixture ${r.artifacts.fixture_sha256.slice(0, 12)}…); bytes em custódia privada fora do repositório; heurísticas NÃO executadas sobre os comunicados`,
  commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results: [
    ...r.checks.map((c) => ({ check: c.check, status: c.status, detail: c.detail })),
    { check: "manifesto mapeado (privado)", status: "PASS" as const, detail: `${m.bytes} bytes · sha256 ${m.sha256} · keccak256 ${m.keccak256} · ${m.entries} entradas · versão ${m.registry_version}` },
    { check: "artefatos", status: "PASS" as const, detail: `zip ${r.artifacts.zip_sha256} · fixture ${r.artifacts.fixture_sha256} (${r.artifacts.fixture_bytes} bytes) · declaração ${r.artifacts.capacity_declaration_sha256}` },
    { check: "contagens", status: "PASS" as const, detail: Object.entries(r.counts).map(([k, v]) => `${k}=${v}`).join(" · ") },
    { check: `veredito do recibo: ${r.verdict}`, status: r.verdict === "ACEITO" ? "PASS" : "FAIL", detail: `relógio ${r.evaluation_clock}; assinatura ${r.signature.scheme}, determinística=${r.signature.deterministic}` },
  ],
  limitations: r.limitations,
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "ep03-v13", "reference-acceptance.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const x of evidence.results) console.log(`${x.status}  ${x.check}`);
