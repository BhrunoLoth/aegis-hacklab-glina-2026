import assert from "node:assert/strict";
import { test } from "node:test";
import { launch } from "../helpers.ts";
import { SCENARIOS } from "../scenarios.ts";

// Regressão L1–L6 na versão CORRIGIDA (segura para CI): o comportamento indevido é rejeitado
// e o fluxo legítimo continua funcionando. A comparação com a baseline fica em test-local/.
for (const s of SCENARIOS) {
  test(`${s.id} (corrigido): ${s.title} é rejeitado e o fluxo legítimo funciona`, async () => {
    const lab = await launch("fixed");
    try {
      const r = await s.run(lab);
      assert.equal(r.exploited, false, r.evidence);
      assert.equal(r.legitimate, true, r.evidence);
    } finally {
      await lab.dispose();
    }
  });
}
