import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runCase, toAssessInput } from "../dataset/ep03-adapter.ts";
import { buildEp03Env, DATASET_DIR } from "../dataset/ep03-env.ts";
import { loadDevCases, runDev } from "../dataset/run-dev.ts";

test("arquivos do dataset de desenvolvimento conferem com os hashes de origem (cópia byte a byte)", () => {
  const dir = join(DATASET_DIR, "dev");
  const lines = readFileSync(join(dir, "DEV_ORIGINAIS.sha256"), "utf8").trim().split("\n");
  assert.equal(lines.length, 3);
  for (const l of lines) {
    const [hash, file] = l.split(/\s+\*?/);
    const actual = createHash("sha256").update(readFileSync(join(dir, file as string))).digest("hex");
    assert.equal(actual, hash, file);
  }
});

test("isolamento metodológico: só há casos DEV no repositório; nenhum caso de avaliação", () => {
  const cases = loadDevCases();
  assert.equal(cases.length, 20);
  assert.ok(cases.every((c) => /^DEV-\d{2}$/.test(c.id)));
  const walk = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const f of walk(DATASET_DIR)) {
    assert.equal(/EVAL-\d{2}/.test(readFileSync(f, "utf8")), false, f);
  }
});

test("o adaptador usa só input/input_type: alterar o gabarito não muda a saída", async () => {
  const env = await buildEp03Env();
  for (const c of loadDevCases().slice(0, 20)) {
    const original = await runCase(c, env.deps());
    const tampered = {
      ...c,
      label: "legitimo",
      expected: { output: "OK" },
      tags: ["x"],
      scenario: "gabarito trocado",
      label_rationale: "trocado",
    };
    const again = await runCase(tampered, env.deps());
    assert.deepEqual(again.out, original.out, c.id);
    assert.deepEqual(Object.keys(toAssessInput(c)).includes("label"), false);
  }
});

test("regressão no conjunto de DESENVOLVIMENTO: todas as saídas dentro das aceitáveis (não é avaliação)", async () => {
  const rows = await runDev();
  const bad = rows.filter((r) => !r.acceptable).map((r) => `${r.id}: ${r.output}`);
  assert.deepEqual(bad, []);
});
