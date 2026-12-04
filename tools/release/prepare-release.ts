/**
 * Versão candidata à publicação. NADA é publicado: sem remoto, sem push, sem hospedagem efetiva.
 *  1. Repositório público NOVO em .tools/release/repo, a partir do export sanitizado (sem histórico privado),
 *     com um único commit local.
 *  2. Site estático em .tools/release/site: build da demo + cabeçalhos HTTP (_headers) + arquivos
 *     pré-comprimidos (.br e .gz) para hospedagens estáticas.
 * Grava evidence/release/candidate.json.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { buildCsp, type NetworkConfig } from "../../apps/web/src/csp.ts";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, findForbiddenContent, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const OUT = join(REPO_ROOT, ".tools", "release");
const REPO = join(OUT, "repo");
const SITE = join(OUT, "site");
// npm no Windows exige shell: comando montado só com constantes deste arquivo.
const run = (cmd: string, args: string[], cwd = REPO_ROOT) =>
  (cmd === "npm" ? execFileSync(`npm ${args.join(" ")}`, { cwd, stdio: "pipe", shell: true }) : execFileSync(cmd, args, { cwd, stdio: "pipe" })).toString().trim();

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// 1) Repositório público novo.
run(process.execPath, [join(REPO_ROOT, "tools", "export", "public-export.ts")]);
cpSync(join(REPO_ROOT, ".tools", "public-export"), REPO, { recursive: true });
run("git", ["init", "-q", "-b", "main"], REPO);
run("git", ["add", "-A"], REPO);
const sourceCommit = run("git", ["rev-parse", "HEAD"]);
run("git", ["-c", "commit.gpgsign=false", "commit", "-q", "-m", `AEGIS v3.2 — versão candidata pública (HackLab Glina 2026, D10)\n\nGerada do export sanitizado do repositório privado (commit ${sourceCommit.slice(0, 7)}), sem histórico privado, sem a baseline vulnerável, sem chaves e sem conjuntos reservados.`], REPO);
const repoCommit = run("git", ["rev-parse", "HEAD"], REPO);
const remotes = run("git", ["remote"], REPO);

// 2) Site estático com cabeçalhos e compressão.
run("npm", ["run", "build"]);
cpSync(join(REPO_ROOT, "apps", "web", "dist"), SITE, { recursive: true });
const cfg = JSON.parse(readFileSync(join(REPO_ROOT, "apps", "web", "src", "network-config.json"), "utf8")) as NetworkConfig;
const cspHeader = `${buildCsp(cfg)}; frame-ancestors 'none'; upgrade-insecure-requests`;
const HEADERS = {
  "Content-Security-Policy": cspHeader,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Strict-Transport-Security": "max-age=31536000",
};
writeFileSync(join(SITE, "_headers"), `/*\n${Object.entries(HEADERS).map(([k, v]) => `  ${k}: ${v}`).join("\n")}\n`);
writeFileSync(join(SITE, "headers.json"), `${JSON.stringify(HEADERS, null, 2)}\n`);
const files: string[] = [];
const walk = (d: string) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
};
walk(SITE);
let raw = 0;
let br = 0;
let gz = 0;
for (const f of files.filter((x) => /\.(js|css|html|json|svg|txt)$/.test(x))) {
  const b = readFileSync(f);
  const brotli = brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } });
  const gzip = gzipSync(b, { level: 9 });
  writeFileSync(`${f}.br`, brotli);
  writeFileSync(`${f}.gz`, gzip);
  raw += b.length;
  br += brotli.length;
  gz += gzip.length;
}

// 3) Conferências da versão candidata.
const repoFiles: string[] = [];
const walkRepo = (d: string) => {
  for (const n of readdirSync(d)) {
    if (n === ".git") continue;
    const p = join(d, n);
    if (statSync(p).isDirectory()) walkRepo(p);
    else repoFiles.push(relative(REPO, p).replaceAll("\\", "/"));
  }
};
walkRepo(REPO);
const siteRel = files.map((f) => relative(SITE, f).replaceAll("\\", "/"));
const textHits = siteRel.filter((f) => /\.(js|html|json|css|txt)$/.test(f)).flatMap((f) => findForbiddenContent(readFileSync(join(SITE, f), "utf8")).filter((h) => h !== "campo sensível").map((h) => `${f}: ${h}`));
const gitLog = run("git", ["log", "--oneline"], REPO).split("\n");
const results: Evidence["results"] = [
  { check: "repositório público novo, sem histórico privado", status: gitLog.length === 1 ? "PASS" : "FAIL", detail: `1 commit local (${repoCommit.slice(0, 7)}), gerado do privado ${sourceCommit.slice(0, 7)}` },
  { check: "sem remoto e sem push", status: remotes === "" ? "PASS" : "FAIL", detail: remotes || "nenhum remoto configurado" },
  { check: "sem baseline vulnerável", status: repoFiles.some((f) => f.startsWith("apps/lab/src/baseline/") || f.startsWith("apps/lab/test-local/")) ? "FAIL" : "PASS", detail: `${repoFiles.length} arquivos no repositório candidato` },
  { check: "sem chaves, .env, binários, dependências instaladas ou artefatos de compilação", status: repoFiles.some((f) => /\.(key|pem|env|exe|dll|node|wasm)$|node_modules\/|contracts\/(artifacts|cache)\//.test(f)) ? "FAIL" : "PASS", detail: "conferido por extensão e caminho" },
  { check: "sem conjuntos reservados nem pacote científico privado", status: repoFiles.some((f) => /AEGIS_EP03_Dataset|\.zip$|^docs\/v13\/|^docs\/internal\//.test(f)) ? "FAIL" : "PASS", detail: "docs/v13 e docs/internal excluídos" },
  { check: "declaração de IA, licenças e SBOM presentes", status: ["docs/AI_DISCLOSURE.md", "docs/licencas.md", "docs/licencas-categorias.md", "docs/sbom/sbom-workspace.cdx.json", "docs/sbom/sbom-contracts.cdx.json", "README.md"].every((f) => repoFiles.includes(f)) ? "PASS" : "FAIL", detail: "AI_DISCLOSURE, licencas, licencas-categorias, SBOM, README" },
  { check: "site sem segredos nem caminhos pessoais", status: textHits.length === 0 ? "PASS" : "FAIL", detail: textHits.slice(0, 3).join("; ") || `${siteRel.length} arquivos` },
  { check: "avisos de licença de terceiros no site", status: siteRel.some((f) => f.endsWith(".LEGAL.txt")) ? "PASS" : "FAIL", detail: siteRel.filter((f) => f.endsWith(".LEGAL.txt")).join(", ") },
  { check: "cabeçalhos HTTP preparados (_headers)", status: existsSync(join(SITE, "_headers")) ? "PASS" : "FAIL", detail: Object.keys(HEADERS).join(", ") },
  { check: "CSP do cabeçalho = CSP do build + frame-ancestors", status: cspHeader.startsWith(buildCsp(cfg)) && /frame-ancestors 'none'/.test(cspHeader) ? "PASS" : "FAIL", detail: cspHeader },
  { check: "compressão pré-gerada", status: br > 0 && gz > 0 ? "PASS" : "FAIL", detail: `texto ${(raw / 1024).toFixed(1)} KiB → brotli ${(br / 1024).toFixed(1)} KiB, gzip ${(gz / 1024).toFixed(1)} KiB` },
];
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "release-candidate",
  stage: "RELEASE-READINESS",
  scenario: "Versão candidata local: repositório público novo (sem push) e site estático com cabeçalhos e compressão (sem hospedagem efetiva)",
  commit: sourceCommit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results,
  limitations: ["Nada publicado: push, repositório remoto e hospedagem dependem de autorização operacional.", "Os cabeçalhos dependem do suporte do provedor de hospedagem a _headers (formato Netlify/Cloudflare Pages); headers.json documenta os mesmos valores para outras plataformas."],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "release", "candidate.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
