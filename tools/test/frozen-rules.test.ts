import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";

const sha = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex");
const entries = (doc: string) => [...doc.matchAll(/^([0-9a-f]{64}) {2}(\S+)$/gm)].map(([, hash, file]) => ({ hash: hash as string, file: file as string }));
const doc = (name: string) => readFileSync(join(REPO_ROOT, "docs", "human-shield", name), "utf8");
const atCommit = (commit: string, file: string) => execFileSync("git", ["show", `${commit}:${file}`], { cwd: REPO_ROOT, maxBuffer: 16 * 1024 * 1024 });

const RULES_V10_COMMIT = "344487d168d6d72c604d3b0aeaec7814f74bf2a6";
const RULES_V11_COMMIT = "53857bc9fc26e1a367f00088d0cb995026b7a559";
const RULES_V12_COMMIT = "8a660c86bd0915a450b83884dbf7aea79c192819";

// rules-v1.0 (avaliação EP-03): os 13 hashes originais continuam como evidência, conferidos contra o Git.
test("rules-v1.0: os 13 hashes do congelamento conferem com o commit 344487d (evidência preservada)", () => {
  const d = doc("CONGELAMENTO.md");
  const list = entries(d);
  assert.equal(list.length, 13);
  assert.match(d, new RegExp(RULES_V10_COMMIT));
  for (const { hash, file } of list) assert.equal(sha(atCommit(RULES_V10_COMMIT, file)), hash, `${file} no commit de congelamento v1.0`);
});

// rules-v1.1 (EP-03.1): preservada no Git; os 14 hashes conferem com o commit de congelamento.
test("rules-v1.1: os 14 hashes conferem com o commit 53857bc (versão preservada)", () => {
  const list = entries(doc("CONGELAMENTO_rules-v1.1.md"));
  assert.equal(list.length, 14);
  for (const { hash, file } of list) assert.equal(sha(atCommit(RULES_V11_COMMIT, file)), hash, `${file} no commit de congelamento v1.1`);
});

// rules-v1.2 (EP-03.2): preservada no Git; os 14 hashes conferem com o commit de congelamento.
test("rules-v1.2: os 14 hashes conferem com o commit 8a660c8 (versão preservada)", () => {
  const list = entries(doc("CONGELAMENTO_rules-v1.2.md"));
  assert.equal(list.length, 14);
  for (const { hash, file } of list) assert.equal(sha(atCommit(RULES_V12_COMMIT, file)), hash, `${file} no commit de congelamento v1.2`);
});

// rules-v1.3 (EP-03.3): a árvore atual precisa ser idêntica ao manifesto da v1.3.
test("rules-v1.3: arquivos de regras e adaptadores idênticos ao manifesto de congelamento da v1.3", () => {
  const list = entries(doc("CONGELAMENTO_rules-v1.3.md"));
  assert.equal(list.length, 14);
  for (const { hash, file } of list) {
    assert.equal(sha(readFileSync(join(REPO_ROOT, file))), hash, `${file} mudou depois do congelamento da rules-v1.3`);
  }
});
