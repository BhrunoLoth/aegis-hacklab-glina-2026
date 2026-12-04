import assert from "node:assert/strict";
import { test } from "node:test";
import { runLoadTest } from "../lab/load-test.ts";

// D12: carga controlada no laboratório corrigido (127.0.0.1). Versão reduzida para a suíte.
test("D12: sob carga controlada não há 5xx, a saúde responde, o limitador aciona com Retry-After, o serviço se recupera e a força bruta gera alerta", async () => {
  const r = await runLoadTest({ total: 400, concurrency: 10 });
  assert.equal(r.server5xx, 0);
  assert.equal(r.health.server5xx, 0);
  assert.equal(r.health.responded, r.health.samples);
  assert.ok(r.limiter.first429At !== null && r.limiter.retryAfterPresent);
  assert.equal(r.recovery.healthStatusAfterWindow, 200);
  assert.equal(r.bruteForce.rateLimited, true);
  assert.equal(r.bruteForce.alertRaised, true);
});
