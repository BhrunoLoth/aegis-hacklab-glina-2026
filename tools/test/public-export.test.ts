import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { publicFiles } from "../export/public-export.ts";
import { REPO_ROOT } from "../lib/repo.ts";

test("cópia pública exclui a baseline vulnerável e a suíte que a executa", () => {
  const { included, excluded } = publicFiles();
  assert.ok(excluded.some((f) => f.startsWith("apps/lab/src/baseline/")));
  assert.equal(included.some((f) => f.startsWith("apps/lab/src/baseline/") || f.startsWith("apps/lab/test-local/")), false);
});

test("nenhum arquivo incluído na cópia pública importa a baseline estaticamente", () => {
  const { included } = publicFiles();
  for (const f of included.filter((x) => /\.(ts|tsx|js)$/.test(x))) {
    const src = readFileSync(join(REPO_ROOT, f), "utf8");
    const staticImport = /^\s*import [^(]*from\s+["'][^"']*baseline\/handlers/m.test(src);
    assert.equal(staticImport, false, f);
  }
});
