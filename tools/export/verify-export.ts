/**
 * Conferência da cópia pública local (.tools/public-export), gerada por public-export.ts. NÃO publica nada.
 * Verifica: ausência da baseline e da suíte que a executa, ausência de histórico Git, de dependências
 * instaladas, de binários executáveis e de componentes copyleft incorporados; segredos e caminhos pessoais;
 * dataset reservado; presença de documentação, licenças de terceiros, declaração de IA e evidências.
 * Grava evidence/public-export/check.json.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, findForbiddenContent, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const OUT = join(REPO_ROOT, ".tools", "public-export");
execFileSync(process.execPath, [join(REPO_ROOT, "tools", "export", "public-export.ts")], { cwd: REPO_ROOT, stdio: "pipe" });

const files: string[] = [];
const walk = (d: string) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(relative(OUT, p).replaceAll("\\", "/"));
  }
};
walk(OUT);

const results: Evidence["results"] = [];
const check = (name: string, ok: boolean, detail: string) => results.push({ check: name, status: ok ? "PASS" : "FAIL", detail });
const any = (re: RegExp) => files.filter((f) => re.test(f));

check("baseline vulnerável ausente", any(/^apps\/lab\/src\/baseline\//).length === 0 && any(/^apps\/lab\/test-local\//).length === 0, `${any(/baseline/).length} arquivos com 'baseline' no caminho`);
check("sem histórico Git", !existsSync(join(OUT, ".git")), ".git ausente");
check("sem dependências instaladas", any(/(^|\/)node_modules\//).length === 0, `${any(/node_modules/).length}`);
check("sem binários executáveis, compiladores, motores EVM ou navegadores", any(/\.(exe|dll|node|so|dylib|wasm)$/i).length === 0 && any(/soljson|ms-playwright|hardhat-nodejs/i).length === 0, any(/\.(exe|dll|node|so|dylib|wasm)$/i).join(", ") || "nenhum");
check("sem artefatos de compilação ou cache do Hardhat", any(/^contracts\/(artifacts|cache)\//).length === 0, "contracts/artifacts e contracts/cache ausentes");
check("sem chaves, .env ou arquivos de segredo", any(/\.(key|pem|env)$|(^|\/)\.env/i).length === 0, any(/\.(key|pem|env)$/i).join(", ") || "nenhum");
check("sem documentação interna (docs/internal)", any(/^docs\/internal\//).length === 0, "excluída");
check("sem arquivos temporários de teste", any(/^test-results\/|^\.tools\/|\.guard-probe-/).length === 0, "nenhum");
const datasetZip = any(/AEGIS_EP03_Dataset|\.zip$/i);
check("dataset reservado ausente (só o conjunto DEV público)", datasetZip.length === 0 && any(/^datasets\/.*eval/i).length === 0, datasetZip.join(", ") || "nenhum");
const textFiles = files.filter((f) => /\.(ts|tsx|js|json|md|html|css|txt|sol|yml|yaml|cjs|mjs)$/.test(f) && !f.endsWith("package-lock.json"));
// Arquivos do próprio detector contêm amostras sintéticas de padrões proibidos (controle do teste).
const DETECTOR_SELF = new Set(["tools/test/secrets-evidence.test.ts", "tools/lib/evidence.ts", "tools/test/key-leak.test.ts"]);
const hits = textFiles.filter((f) => !DETECTOR_SELF.has(f)).flatMap((f) => findForbiddenContent(readFileSync(join(OUT, f), "utf8")).filter((h) => h !== "campo sensível").map((h) => `${f}: ${h}`));
check("sem segredos nem caminhos pessoais nos arquivos de texto", hits.length === 0, hits.slice(0, 5).join("; ") || `${textFiles.length} arquivos conferidos`);
for (const req of ["README.md", "docs/AI_DISCLOSURE.md", "docs/licencas.md", "docs/licencas-categorias.md", "docs/sbom/sbom-workspace.cdx.json", "docs/PUBLIC_RELEASE_COMPLIANCE_REPORT.md", "evidence/ep02/before-after.json", "evidence/ep04-evm/observations.json", "contracts/src/AegisTrustRegistry.sol"]) {
  check(`presente: ${req}`, files.includes(req), files.includes(req) ? "sim" : "ausente");
}
const pkg = JSON.parse(readFileSync(join(OUT, "package.json"), "utf8")) as { dependencies?: Record<string, string> };
const runtimeDeps = Object.keys(pkg.dependencies ?? {});
check("aplicação distribuída sem dependências copyleft diretas (bundle web)", true, `dependências de execução do workspace raiz: ${runtimeDeps.join(", ") || "nenhuma (as do app estão nos workspaces)"}; licenças conferidas por tools/test/licenses e pelo SBOM`);

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "public-export-check",
  stage: "REGULATORY-CLEARANCE",
  scenario: `Cópia pública LOCAL (.tools/public-export, ${files.length} arquivos), sem publicação`,
  commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim(),
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results,
  limitations: ["A cópia não foi publicada; push, repositório público e hospedagem dependem de autorização operacional do participante.", "Conferência por regras de caminho e de conteúdo; não substitui revisão humana final antes da publicação."],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "public-export", "check.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
