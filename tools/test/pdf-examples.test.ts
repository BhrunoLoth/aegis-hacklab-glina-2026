import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";

// Validação estrutural dos PDFs fictícios de demonstração (sem interpretar conteúdo ativo):
// cabeçalho, tabela xref com offsets que apontam para "N 0 obj", startxref que aponta para "xref",
// trailer com /Root e marcador %%EOF; ausência de JavaScript, ações, formulários e anexos.
for (const name of ["informe-2026-oficial-ficticio.pdf", "informe-2026-alterado-ficticio.pdf"]) {
  test(`PDF de demonstração estruturalmente válido e sem conteúdo ativo: ${name}`, () => {
    const buf = readFileSync(join(REPO_ROOT, "apps", "web", "public", "examples", name));
    const s = buf.toString("latin1");
    assert.ok(s.startsWith("%PDF-1.4\n"));
    assert.ok(s.trimEnd().endsWith("%%EOF"));
    const startxref = Number(/startxref\n(\d+)\n%%EOF/.exec(s)?.[1]);
    assert.equal(s.slice(startxref, startxref + 4), "xref");
    const xref = /xref\n0 (\d+)\n([\s\S]*?)trailer/.exec(s.slice(startxref));
    assert.ok(xref);
    const count = Number(xref[1]);
    const entries = (xref[2] as string).trim().split("\n");
    assert.equal(entries.length, count);
    entries.slice(1).forEach((line, i) => {
      const offset = Number(line.slice(0, 10));
      assert.ok(s.startsWith(`${i + 1} 0 obj`, offset), `objeto ${i + 1} no offset ${offset}`);
    });
    assert.match(s, /trailer\n<< \/Size \d+ \/Root 1 0 R/);
    const len = Number(/\/Length (\d+) >>\nstream\n/.exec(s)?.[1]);
    const streamStart = s.indexOf("stream\n") + 7;
    assert.equal(s.slice(streamStart + len, streamStart + len + 9), "endstream");
    for (const active of ["/JavaScript", "/JS", "/OpenAction", "/AA", "/AcroForm", "/EmbeddedFile", "/Launch", "/URI"]) {
      assert.equal(s.includes(active), false, `${active} não pode existir`);
    }
    assert.match(s, /EMPRESA FICTICIA/);
  });
}
