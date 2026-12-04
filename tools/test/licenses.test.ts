import assert from "node:assert/strict";
import { test } from "node:test";
import { LICENSE_ALLOWLIST, readLockedPackages } from "../lib/lockfile.ts";
import { REPO_ROOT } from "../lib/repo.ts";

test("licenças: todo pacote do lockfile (diretos, transitivos, dev e opcionais) é permissivo", () => {
  const pkgs = readLockedPackages(REPO_ROOT);
  assert.ok(pkgs.length > 50, "lockfile parece incompleto");
  const outside = pkgs.filter((p) => !LICENSE_ALLOWLIST.has(p.license));
  assert.deepEqual(
    outside.map((p) => `${p.name}@${p.version}: ${p.license}`),
    [],
  );
});

test("versões diretas fixadas exatamente como aprovado na EP-00", () => {
  const byPath = new Map(readLockedPackages(REPO_ROOT).map((p) => [p.path, p.version]));
  const approved: Record<string, string> = {
    react: "19.3.1",
    "react-dom": "19.3.1",
    viem: "2.58.8",
    zod: "4.6.7",
    express: "5.3.0",
    typescript: "6.0.3",
    esbuild: "0.28.2",
    eslint: "10.16.0",
    "@eslint/js": "10.0.1",
    "typescript-eslint": "8.74.0",
    "@playwright/test": "1.65.2",
    "@types/node": "24.19.4",
    ws: "8.23.1",
  };
  for (const [name, version] of Object.entries(approved)) {
    assert.equal(byPath.get(`node_modules/${name}`), version, name);
  }
  const wsCopies = [...byPath.entries()].filter(([p]) => p.endsWith("node_modules/ws"));
  assert.ok(
    wsCopies.every(([, v]) => v === "8.23.1"),
    `ws vulnerável presente: ${JSON.stringify(wsCopies)}`,
  );
});
