import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { listRepoFiles, REPO_ROOT } from "../lib/repo.ts";

const IMPORT_RE =
  /(?:import|export)\s[^"']*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

function importsOf(file: string): string[] {
  const src = readFileSync(join(REPO_ROOT, file), "utf8");
  return [...src.matchAll(IMPORT_RE)].map((m) => (m[1] ?? m[2]) as string);
}

const sourceFiles = (dir: string) => listRepoFiles(dir).filter((f) => /\.(ts|tsx)$/.test(f));

test("§4: packages/core/src não importa node:*, lab, tools nem web", () => {
  const files = sourceFiles("packages/core/src");
  assert.ok(files.length > 0);
  for (const f of files) {
    for (const spec of importsOf(f)) {
      assert.ok(!spec.startsWith("node:"), `${f} importa ${spec}`);
      assert.ok(!/apps\/|tools\/|@aegis\/(lab|web)/.test(spec), `${f} importa ${spec}`);
    }
  }
});

test("§4: apps/web/src importa apenas core e bibliotecas de UI aprovadas", () => {
  const allowed = new Set(["@aegis/core", "react", "react-dom/client"]);
  const files = sourceFiles("apps/web/src");
  assert.ok(files.length > 0);
  for (const f of files) {
    for (const spec of importsOf(f)) {
      assert.ok(allowed.has(spec) || spec.startsWith("./"), `${f} importa ${spec}`);
    }
  }
});

test("estrutura EP-00 presente", () => {
  const files = new Set(listRepoFiles());
  for (const required of [
    "packages/core/package.json",
    "apps/web/package.json",
    "apps/lab/package.json",
    "contracts/README.md",
    "tools/README.md",
    "datasets/README.md",
    "evidence/README.md",
    "docs/matriz-requisitos.md",
    ".gitignore",
    "package-lock.json",
  ]) {
    assert.ok(files.has(required), `ausente: ${required}`);
  }
});

test("nenhuma licença de código aberto aplicada ao código próprio (LICENSE.md só declara direitos reservados — ADR-0004)", () => {
  const licenseFiles = listRepoFiles().filter((f) => /^(LICENSE|LICENCE|COPYING)(\.|$)/i.test(f));
  assert.deepEqual(licenseFiles, ["LICENSE.md"], "único arquivo de licença permitido: LICENSE.md (direitos reservados)");
  const text = readFileSync(join(REPO_ROOT, "LICENSE.md"), "utf8");
  assert.match(text, /Todos os direitos reservados \(UNLICENSED\)/);
  assert.match(text, /não\*\* concede licença/);
  // Nenhuma concessão de licença aberta ao código próprio (cabeçalhos usuais de MIT, Apache, GPL ou BSD).
  assert.doesNotMatch(text, /Permission is hereby granted|Licensed under the Apache License|GNU GENERAL PUBLIC LICENSE|Redistribution and use in source and binary forms/i);
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));
  assert.equal(pkg.license, undefined);
  assert.equal(pkg.private, true);
});
