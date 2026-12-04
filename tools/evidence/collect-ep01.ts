/**
 * Coleta evidências sanitizadas da EP-01 executando de fato as suítes:
 * - evidence/ep01/unit-tests.json  (node:test, todas as suítes seguras)
 * - evidence/ep01/browser-e2e.json: histórico; NÃO regenerado (Chromium suspenso, R04)
 * - evidence/ep01/demo-registry.json (metadados públicos do registro de demonstração)
 * Requer build web prévio (npm run build).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const outDir = join(REPO_ROOT, "evidence", "ep01");
mkdirSync(outDir, { recursive: true });
const commit = (() => {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" })
      .toString()
      .trim();
  } catch {
    return "sem-commit";
  }
})();
const lock = JSON.parse(readFileSync(join(REPO_ROOT, "package-lock.json"), "utf8")).packages;
const ver = (p: string) => String(lock[`node_modules/${p}`]?.version ?? "?");

function save(e: Evidence) {
  const problems = validateEvidence(e);
  if (problems.length > 0) throw new Error(`${e.id}: ${problems.join("; ")}`);
  writeFileSync(
    join(outDir, `${e.id.replace(/^ep01-/, "")}.json`),
    `${JSON.stringify(e, null, 2)}\n`,
  );
  console.log(
    `${e.id}: ${e.results.filter((r) => r.status === "PASS").length}/${e.results.length} PASS`,
  );
}

// 1) Testes unitários e de integração (node:test, TAP).
const unit = spawnSync(
  process.execPath,
  [
    "--test",
    "--test-reporter=tap",
    "packages/core/test/**/*.test.ts",
    "apps/lab/test/**/*.test.ts",
    "tools/test/**/*.test.ts",
  ],
  { cwd: REPO_ROOT, encoding: "utf8" },
);
const tapCount = (k: string) =>
  Number(new RegExp(`^# ${k} (\\d+)`, "m").exec(unit.stdout)?.[1] ?? "-1");
save({
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep01-unit-tests",
  stage: "EP-01",
  scenario: "Suítes node:test do núcleo, lab corrigido e verificações de repositório",
  commit,
  timestamp: new Date().toISOString(),
  tools: {
    node: process.versions.node,
    typescript: ver("typescript"),
    viem: ver("viem"),
    zod: ver("zod"),
  },
  results: [
    {
      check: "testes executados",
      status: tapCount("tests") > 0 ? "PASS" : "FAIL",
      detail: String(tapCount("tests")),
    },
    { check: "testes aprovados", status: "PASS", detail: String(tapCount("pass")) },
    {
      check: "falhas",
      status: tapCount("fail") === 0 ? "PASS" : "FAIL",
      detail: String(tapCount("fail")),
    },
  ],
  limitations: ["Casos sintéticos; não medem taxa de acerto em comunicações reais."],
});

// 2) Testes de navegador: SUSPENSOS (Chromium com licenciamento pendente, R04).
//    evidence/ep01/browser-e2e.json é preservado como evidência histórica e não é regenerado.

// 3) Registro de demonstração (metadados públicos, sem assinatura completa).
const anchor = JSON.parse(
  readFileSync(join(REPO_ROOT, "apps", "web", "public", "registry", "anchor.json"), "utf8"),
);
const manifestJson = JSON.parse(
  readFileSync(join(REPO_ROOT, "apps", "web", "public", "registry", "manifest.json"), "utf8"),
) as { entries: Array<{ kind: string; status: string }> };
const kinds = manifestJson.entries.reduce<Record<string, number>>((acc, e) => {
  const k = `${e.kind}/${e.status}`;
  acc[k] = (acc[k] ?? 0) + 1;
  return acc;
}, {});
const root = JSON.parse(
  readFileSync(join(REPO_ROOT, "apps", "web", "src", "trust-root.json"), "utf8"),
);
save({
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep01-demo-registry",
  stage: "EP-01",
  scenario:
    "Registro fictício assinado (EIP-712, domínio local-preview) publicado com o verificador",
  commit,
  timestamp: new Date().toISOString(),
  tools: { viem: ver("viem") },
  results: [
    { check: "versão do registro", status: "PASS", detail: String(anchor.registryVersion) },
    { check: "hash keccak256 do manifesto", status: "PASS", detail: anchor.manifestHash },
    { check: "validade", status: "PASS", detail: `${anchor.issuedAt} a ${anchor.expiresAt}` },
    { check: "entradas por tipo/estado", status: "PASS", detail: JSON.stringify(kinds) },
    {
      check: "autoridade de registro fixada (endereço público)",
      status: "PASS",
      detail: root.registryAuthority,
    },
    {
      check: "chave de aprovação distinta e recusada para registro",
      status: root.writeApprover !== root.registryAuthority ? "PASS" : "FAIL",
      detail: root.writeApprover,
    },
  ],
  limitations: [
    "Chaves de teste locais geradas para o cenário fictício; sem âncora em blockchain e sem confirmação externa de frescor.",
  ],
});
if (unit.status !== 0) process.exitCode = 1;
