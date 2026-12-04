/**
 * Prepara (LOCALMENTE) uma cópia do repositório própria para publicação futura (edital 9.2-A),
 * sem a baseline vulnerável e sem materiais internos. NÃO publica nada: só copia arquivos
 * versionados para .tools/public-export/ (ignorado pelo git) e lista o que foi excluído.
 * Uso: node tools/export/public-export.ts
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { REPO_ROOT } from "../lib/repo.ts";

/** Caminhos que nunca vão para a cópia pública (prefixos). */
export const PUBLIC_EXCLUDE = [
  "apps/lab/src/baseline/", // baseline deliberadamente vulnerável (somente local)
  "apps/lab/test-local/", // suíte que executa a baseline
  ".github/workflows/", // CI só após decisão de publicação
  "docs/internal/", // registros internos (ex.: comunicação sanitizada da organização)
  "docs/v13/", // pacote científico privado (metodologia, auditoria, schema) até liberação
  "docs/v13-handoff/", // pacote de interoperabilidade para a frente de avaliação
  "docs/AEGIS_V13_SCHEMA_INTEGRATION_REPORT.md",
  "docs/AEGIS_V13_PROTOCOL_AMENDMENT.md",
  "docs/AEGIS_V13_REFERENCE_ENVIRONMENT_REPORT.md",
  "docs/AEGIS_V13_GENERATION_READINESS.md",
];

export function publicFiles(): { included: string[]; excluded: string[] } {
  const tracked = execFileSync("git", ["ls-files"], { cwd: REPO_ROOT }).toString().trim().split("\n");
  const excluded = tracked.filter((f) => PUBLIC_EXCLUDE.some((p) => f.startsWith(p)));
  return { included: tracked.filter((f) => !excluded.includes(f)), excluded };
}

if (process.argv[1]?.endsWith("public-export.ts")) {
  const out = join(REPO_ROOT, ".tools", "public-export");
  rmSync(out, { recursive: true, force: true });
  const { included, excluded } = publicFiles();
  for (const f of included) {
    mkdirSync(dirname(join(out, f)), { recursive: true });
    cpSync(join(REPO_ROOT, f), join(out, f));
  }
  console.log(`cópia pública local: ${included.length} arquivos em .tools/public-export`);
  console.log(`excluídos (${excluded.length}):\n  ${excluded.join("\n  ")}`);
}
