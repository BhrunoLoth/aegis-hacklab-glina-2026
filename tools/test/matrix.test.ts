import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";

const ALLOWED = new Set(["PENDENTE", "EM ANDAMENTO", "PARCIAL", "CONCLUÍDO"]);

test("matriz D01–D14: cada ID uma vez, status válido, CONCLUÍDO exige evidência", () => {
  const md = readFileSync(join(REPO_ROOT, "docs", "matriz-requisitos.md"), "utf8");
  const rows = md.split("\n").filter((l) => /^\|\s*D\d{2}\s*\|/.test(l));
  const ids = rows.map((r) => r.split("|")[1]?.trim());
  const expected = Array.from({ length: 14 }, (_, i) => `D${String(i + 1).padStart(2, "0")}`);
  assert.deepEqual(ids, expected);
  for (const row of rows) {
    const cells = row.split("|").map((c) => c.trim());
    const [, id, , , status, evidence] = cells;
    assert.ok(ALLOWED.has(status ?? ""), `${id}: status ${status}`);
    if (status === "CONCLUÍDO") {
      assert.match(evidence ?? "", /evidence\//, `${id}: CONCLUÍDO sem evidência`);
    }
  }
});
