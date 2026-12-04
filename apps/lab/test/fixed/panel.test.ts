import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { launch } from "../helpers.ts";

test("painel é servido como estático com CSP restritiva e sem injeção de HTML no script", async () => {
  const lab = await launch("fixed");
  try {
    const res = await fetch(`${lab.url}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-security-policy") ?? "", /script-src 'self'/);
    const html = await res.text();
    assert.match(html, /LOCAL e FICTÍCIO/);
    assert.match(html, /Consequência/);
    const js = readFileSync(join(import.meta.dirname, "..", "..", "public", "panel.js"), "utf8");
    for (const api of ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval("]) {
      assert.equal(js.includes(api), false, api);
    }
  } finally {
    await lab.dispose();
  }
});

test("conteúdo armazenado com carga HTML volta como JSON (nosniff) e nunca como HTML do servidor", async () => {
  const { login, PASSWORDS, req, walletChange } = await import("../helpers.ts");
  const lab = await launch("fixed");
  try {
    const ana = await login(lab, "ana.editora", PASSWORDS.ana);
    const change = walletChange();
    const op = change.operations[0] as { entry: { label: string } };
    op.entry.label = '<img src=x onerror="alert(1)">';
    const id = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } })).body.id as string;
    const res = await fetch(`${lab.url}/api/drafts/${id}/review`, { headers: { cookie: ana } });
    assert.match(res.headers.get("content-type") ?? "", /^application\/json/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    const body = (await res.json()) as { draft: { change: { operations: Array<{ entry: { label: string } }> } } };
    assert.equal(body.draft.change.operations[0]?.entry.label, '<img src=x onerror="alert(1)">', "preservado como dado");
  } finally {
    await lab.dispose();
  }
});
