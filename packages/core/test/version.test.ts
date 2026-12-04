import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { inputFingerprint, RULES_VERSION } from "../src/index.ts";

test("RULES_VERSION corresponde ao manifesto de congelamento mais recente", () => {
  const dir = join(import.meta.dirname, "..", "..", "..", "docs", "human-shield");
  const versions = readdirSync(dir)
    .map((f) => /^CONGELAMENTO_rules-v(\d+)\.(\d+)\.md$/.exec(f))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => [Number(m[1]), Number(m[2])] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const last = versions[versions.length - 1];
  assert.ok(last);
  assert.equal(RULES_VERSION, `rules-v${last[0]}.${last[1]}`);
});

test("impressão digital da consulta: determinística e independente da ordem das chaves", () => {
  const a = inputFingerprint({ kind: "url", url: "https://x.example/" });
  assert.equal(a, inputFingerprint({ url: "https://x.example/", kind: "url" }));
  assert.notEqual(a, inputFingerprint({ kind: "url", url: "https://x.example/a" }));
  assert.match(a, /^0x[0-9a-f]{64}$/);
});
