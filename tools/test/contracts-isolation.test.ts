import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { LICENSE_ALLOWLIST, readLockedPackages } from "../lib/lockfile.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const CONTRACTS = join(REPO_ROOT, "contracts");

test("contracts/ é projeto separado, fora dos workspaces, com lockfile próprio", () => {
  const root = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));
  assert.ok(!root.workspaces.some((w: string) => w.startsWith("contracts")));
  assert.ok(existsSync(join(CONTRACTS, "package-lock.json")));
  const rootLock = readLockedPackages(REPO_ROOT);
  assert.ok(!rootLock.some((p) => p.name === "hardhat" || p.name.startsWith("@nomicfoundation/")));
});

test("contracts/: versões fixadas, licenças permissivas e exceção conhecida explícita", () => {
  const pkgs = readLockedPackages(CONTRACTS);
  const byPath = new Map(pkgs.map((p) => [p.path, p.version]));
  assert.equal(byPath.get("node_modules/hardhat"), "3.24.0");
  assert.equal(byPath.get("node_modules/viem"), "2.58.8");
  assert.ok(
    pkgs.filter((p) => p.path.endsWith("node_modules/ws")).every((p) => p.version === "8.23.1"),
  );
  // Risco residual ACEITO CONDICIONALMENTE (ADR-0002): zod 3.25.76 / GHSA-mrhx-c7xc-m3w5.
  // Se a versão mudar, este teste falha para forçar nova análise; nenhum override para zod 4.
  const zods = pkgs.filter((p) => p.path.endsWith("node_modules/zod")).map((p) => p.version);
  assert.deepEqual(zods, ["3.25.76"]);
  const pj = JSON.parse(readFileSync(join(CONTRACTS, "package.json"), "utf8"));
  assert.equal(pj.overrides?.zod, undefined, "override de zod proibido");
  assert.deepEqual(
    pkgs.filter((p) => !LICENSE_ALLOWLIST.has(p.license)).map((p) => `${p.name}: ${p.license}`),
    [],
  );
});

test("contracts/: compilador fixado (ADR-0003) e configuração sem redes públicas, URLs de RPC ou chaves", () => {
  const cfg = readFileSync(join(CONTRACTS, "hardhat.config.ts"), "utf8");
  const code = cfg.replace(/\/\/.*$/gm, "");
  assert.match(code, /version: "0\.8\.30"/, "versão do solc fixada");
  assert.match(code, /evmVersion: "cancun"/);
  assert.doesNotMatch(code, /https?:\/\/|accounts|privateKey|sepolia|mainnet|networks/i);
  // Artefatos e cache de compilação nunca são versionados.
  const ignore = readFileSync(join(REPO_ROOT, ".gitignore"), "utf8");
  assert.match(ignore, /^contracts\/artifacts\/$/m);
  assert.match(ignore, /^contracts\/cache\/$/m);
  assert.ok(existsSync(join(CONTRACTS, "src", "AegisReferenceToken.sol")));
});
