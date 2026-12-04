import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { findForbiddenContent, validateEvidence } from "../lib/evidence.ts";
import { listRepoFiles, REPO_ROOT } from "../lib/repo.ts";

const TEXT_EXT = /\.(ts|tsx|js|json|md|html|css|yml|yaml|txt|sol|env\.example)$/;
const SECRET_CHECKS = new Set(["chave PEM", "segredo hexadecimal rotulado"]);

test("I9 (preliminar): nenhum segredo detectável nos arquivos do repositório", () => {
  const hits: string[] = [];
  for (const f of listRepoFiles()) {
    if (!TEXT_EXT.test(f) || f === "package-lock.json") continue;
    // R33 (2º mecanismo, reproduzido em 03/12): web-build-guard cria e apaga sondas temporárias em
    // apps/web/.guard-probe-* em paralelo; um arquivo listado pode sumir antes da leitura. As sondas são
    // conteúdo do próprio teste e ficam fora da varredura (como já fazia key-leak.test.ts).
    if (f.includes(".guard-probe-") || !existsSync(join(REPO_ROOT, f))) continue;
    const found = findForbiddenContent(readFileSync(join(REPO_ROOT, f), "utf8")).filter((n) =>
      SECRET_CHECKS.has(n),
    );
    if (found.length > 0) hits.push(`${f}: ${found.join(", ")}`);
  }
  assert.deepEqual(hits, []);
});

test("detector reconhece segredos sintéticos (controle do próprio teste)", () => {
  const fakeHex = "ab".repeat(32);
  assert.ok(
    findForbiddenContent(`privateKey = "0x${fakeHex}"`).includes("segredo hexadecimal rotulado"),
  );
  assert.ok(
    findForbiddenContent(["-----BEGIN", "EC PRIVATE KEY-----"].join(" ")).includes("chave PEM"),
  );
  assert.deepEqual(findForbiddenContent(`hash: 0x${fakeHex}`), [], "hash comum não é segredo");
});

// Saídas do executor de avaliação (EP-03) têm formato próprio, versionado e documentado em
// docs/EP03_EVALUATION_PROTOCOL.md; são validadas por estrutura mínima e sanitização, sem exceção silenciosa.
const EVAL_OUTPUTS: Record<string, (v: Record<string, unknown>) => boolean> = {
  "evidence/ep03/eval-run.json": (v) =>
    v.schema === "aegis.eval-run/v1" && typeof v.evalFileSha256 === "string" && Array.isArray(v.rows) && typeof v.metrics === "object",
  // Nova avaliação (rules-v1.3, ep03-eval-protocol/1.1): docs/EP03_EVALUATION_PROTOCOL_1.1.md.
  "evidence/ep03-v13/eval-run.json": (v) =>
    v.schema === "aegis.eval-run/v2" && v.protocol === "ep03-eval-protocol/1.1" && v.rulesUnderEvaluation === "rules-v1.3" && typeof v.evalFileSha256 === "string" && Array.isArray(v.rows) && typeof v.metrics === "object",
  // Registro estruturado da execução EVM local (EP-04): contas de teste públicas do simulador, sem chaves.
  "evidence/ep04-evm/observations.json": (v) =>
    v.schema === "aegis.evm-observations/v1" && typeof v.label === "string" && /não é execução ao vivo/.test(v.label as string) && Array.isArray(v.cases),
  // Publicação na Sepolia (rede de teste, ativos fictícios): progresso e registro da implantação.
  "evidence/sepolia/deployment.progress.json": (v) => v.schema === "aegis.sepolia-progress/v1" && Array.isArray(v.ops),
  "evidence/sepolia/deployment.json": (v) => v.schema === "aegis.sepolia-deployment/v1" && (v.network as { chainId?: number })?.chainId === 11155111 && Array.isArray(v.operations),
  "evidence/ep03/dev-metrics.json": (v) =>
    typeof v.mode === "string" && /DESENVOLVIMENTO/.test(v.mode) && (v.metrics as { protocol?: string })?.protocol === "ep03-eval-protocol/1.0",
};

test("todas as evidências versionadas seguem o schema e estão sanitizadas", () => {
  const files = listRepoFiles("evidence").filter((f) => f.endsWith(".json"));
  for (const f of files) {
    const text = readFileSync(join(REPO_ROOT, f), "utf8");
    const value = JSON.parse(text);
    const special = EVAL_OUTPUTS[f];
    if (special) {
      assert.ok(special(value), `${f}: estrutura do executor de avaliação`);
      assert.deepEqual(findForbiddenContent(text), [], f);
      continue;
    }
    assert.deepEqual(validateEvidence(value), [], f);
  }
});

test("validador de evidência rejeita caminho de usuário e campo sensível", () => {
  const base = {
    schema: "aegis.evidence/v1",
    id: "x",
    stage: "EP-00",
    scenario: "teste",
    commit: "abc",
    timestamp: new Date(0).toISOString(),
    tools: {},
    results: [{ check: "c", status: "PASS" }],
    limitations: [],
  };
  assert.deepEqual(validateEvidence(base), []);
  assert.ok(validateEvidence({ ...base, scenario: "C:\\Users\\alguem\\x" }).length > 0);
  assert.ok(validateEvidence({ ...base, tools: { password: "x" } }).length > 0);
});

test("chaves de teste locais e binários baixados ficam fora do versionamento", async () => {
  const { execFileSync } = await import("node:child_process");
  for (const p of [
    ".keys/local-preview/registry-authority.key",
    ".tools/ms-playwright/x",
    ".env",
  ]) {
    const out = execFileSync("git", ["check-ignore", p], { cwd: REPO_ROOT }).toString().trim();
    assert.equal(out, p);
  }
});
