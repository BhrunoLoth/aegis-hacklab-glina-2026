/** Congelamento final do executor v13: integridade do novo manifesto, do anterior, das regras e do executor original. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";
import { checkExecutorFreeze, checkFrozenV13 } from "../dataset/run-eval-v13.ts";
import { checkExecutorFreezeV2, checkExecutorFreezeV3 } from "../dataset/v13/final.ts";
import { PROTOCOL_V12 } from "../dataset/v13/metrics.ts";

test("congelamento v2 preservado: o manifesto v2 confere com o conteúdo da tag eval-v13-executor-frozen-v2 (29 arquivos)", () => {
  const r = checkExecutorFreezeV2((f) => execFileSync("git", ["show", `eval-v13-executor-frozen-v2:${f}`], { cwd: REPO_ROOT }));
  assert.equal(r.ok, true, r.mismatches.join(", "));
  assert.ok(r.count >= 29);
  assert.equal(PROTOCOL_V12, "ep03-eval-protocol/1.2");
});

test("congelamento v3 (candidato, registro de referência aprovado) confere com a árvore", () => {
  const r = checkExecutorFreezeV3();
  assert.equal(r.ok, true, r.mismatches.join(", "));
  assert.ok(r.count >= 33);
  const doc = readFileSync(join(REPO_ROOT, "docs", "AEGIS_V13_EXECUTOR_FREEZE_V3.md"), "utf8");
  assert.match(doc, /eabc12d7049a7ef1d3c9e3d4304a58bc0baf3b602cb85f12062431d8d471b1a8/);
  assert.match(doc, /51ec72c51e21ff3e3a0c8e61ff7666cdc51c92975a1bc141c18b282166b84a82/);
});

test("congelamento anterior (eval-v13-executor-frozen) continua íntegro; rules-v1.3 e executor original intactos", () => {
  assert.equal(checkExecutorFreeze().ok, true);
  assert.equal(checkFrozenV13().ok, true);
  execFileSync("git", ["diff", "--quiet", "eval-v13-executor-frozen", "--", "tools/dataset/run-eval.ts", "tools/dataset/run-eval-v13.ts"], { cwd: REPO_ROOT });
});

test("manifesto v2 detecta adulteração de um arquivo congelado", () => {
  const r = checkExecutorFreezeV2((f) => (f.endsWith("contract.ts") ? Buffer.from("adulterado") : execFileSync("git", ["show", `eval-v13-executor-frozen-v2:${f}`], { cwd: REPO_ROOT })));
  assert.equal(r.ok, false);
  assert.deepEqual(r.mismatches, ["tools/dataset/v13/contract.ts"]);
});
