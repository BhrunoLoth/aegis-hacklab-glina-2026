import assert from "node:assert/strict";
import { test } from "node:test";
import { runIncidentExercise } from "../incident/exercise.ts";

test("exercício fictício de incidente cumpre os critérios de encerramento", async () => {
  const { steps, closed } = await runIncidentExercise();
  assert.equal(closed, true, JSON.stringify(steps, null, 2));
  assert.deepEqual(
    [...new Set(steps.map((s) => s.phase))],
    ["0–5 min", "5–10 min", "10–20 min", "20–30 min"],
  );
});
