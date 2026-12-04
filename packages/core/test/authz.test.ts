import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyDraft,
  canonicalJson,
  type DraftChange,
  describeDraft,
  draftDigest,
  type Manifest,
  urlEntry,
} from "../src/index.ts";

const M: Manifest = {
  schema: "aegis.manifest/v1",
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  issuerName: "Aurora (fictícia)",
  registryVersion: 3,
  issuedAt: "2026-12-01T00:00:00Z",
  expiresAt: "2026-12-31T00:00:00Z",
  entries: [
    urlEntry({ entryId: "url-a", url: "https://a.example/", label: "A", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
  ],
};
const add: DraftChange = {
  issuerId: "aurora-ficticia",
  baseVersion: 3,
  operations: [
    { op: "ADD", entry: urlEntry({ entryId: "url-b", url: "https://b.example/", label: "B", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }) },
  ],
};

test("JSON canônico independe da ordem das chaves; digest muda com qualquer alteração", () => {
  assert.equal(canonicalJson({ b: 1, a: [2, { d: 3, c: 4 }] }), '{"a":[2,{"c":4,"d":3}],"b":1}');
  assert.equal(draftDigest(add), draftDigest(JSON.parse(JSON.stringify(add)) as DraftChange));
  const changed = structuredClone(add);
  (changed.operations[0] as { entry: { label: string } }).entry.label = "B2";
  assert.notEqual(draftDigest(changed), draftDigest(add));
});

test("applyDraft gera versão +1 com adição e revogação; recusa base desatualizada e duplicatas", () => {
  const w = { issuedAt: "2026-12-03T00:00:00Z", expiresAt: "2027-01-03T00:00:00Z" };
  const v4 = applyDraft(M, add, w);
  assert.equal(v4.registryVersion, 4);
  assert.equal(v4.entries.length, 2);
  const revoke: DraftChange = { issuerId: "aurora-ficticia", baseVersion: 4, operations: [{ op: "REVOKE", entryId: "url-a", reason: "Canal desativado." }] };
  const v5 = applyDraft(v4, revoke, w);
  assert.equal(v5.entries.find((e) => e.entryId === "url-a")?.status, "REVOKED");
  assert.throws(() => applyDraft(M, revoke, w), /versão base/);
  assert.throws(() => applyDraft(v4, { ...add, baseVersion: 4 }, w), /já existe/);
  assert.throws(() => applyDraft(v5, { ...revoke, baseVersion: 5 }, w), /já revogada/);
});

test("resumo de aprovação descreve revogação com o conteúdo atual e a consequência", () => {
  const s = describeDraft({ issuerId: "aurora-ficticia", baseVersion: 3, operations: [{ op: "REVOKE", entryId: "url-a", reason: "Canal desativado." }] }, M);
  assert.equal(s.lines[0]?.operation, "REVOGAR");
  assert.match(s.lines[0]?.content ?? "", /https:\/\/a\.example\//);
  assert.match(s.lines[0]?.consequence ?? "", /CANCELADO.*Canal desativado/);
});
