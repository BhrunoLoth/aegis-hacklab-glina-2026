import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import { isInsideRepo, KEY_DIR, KEY_PURPOSES, keyFile } from "../issuer/keys.ts";
import { listRepoFiles, REPO_ROOT } from "../lib/repo.ts";

test("diretório de chaves do emissor fica fora da árvore do projeto", () => {
  assert.equal(isInsideRepo(KEY_DIR), false, KEY_DIR);
  assert.equal(isInsideRepo(join(REPO_ROOT, ".keys")), true);
  assert.equal(isInsideRepo(join(REPO_ROOT, "..", "outra-pasta")), false);
});

test("nenhum arquivo de chave dentro da árvore do projeto", () => {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      if (n === "node_modules" || n === ".git") continue;
      const f = join(dir, n);
      if (statSync(f).isDirectory()) walk(f);
      else if (/\.(key|pem)$/i.test(n)) found.push(f);
    }
  };
  walk(REPO_ROOT);
  assert.deepEqual(found, []);
});

test("as chaves do emissor não aparecem em código, registro, bundle nem evidências", (t) => {
  if (!KEY_PURPOSES.every((p) => existsSync(keyFile(p)))) {
    t.skip("chaves locais ausentes nesta máquina (ex.: CI)");
    return;
  }
  const secrets = KEY_PURPOSES.map((p) => readFileSync(keyFile(p), "utf8").trim().slice(2).toLowerCase());
  const root = JSON.parse(readFileSync(join(REPO_ROOT, "apps", "web", "src", "trust-root.json"), "utf8"));
  const k0 = `0x${secrets[0]}` as `0x${string}`;
  assert.equal(privateKeyToAccount(k0).address, root.registryAuthority, "chave corresponde à raiz publicada");
  const files = [...listRepoFiles()];
  const dist = join(REPO_ROOT, "apps", "web", "dist");
  if (existsSync(dist)) {
    for (const n of readdirSync(dist, { recursive: true }) as string[]) {
      const f = join(dist, n);
      if (statSync(f).isFile()) files.push(f);
    }
  }
  const leaks: string[] = [];
  for (const f of files) {
    const path = f.includes(":") || f.startsWith("/") ? f : join(REPO_ROOT, f);
    // Arquivos temporários de outros testes paralelos (sondas do build) podem sumir no meio da leitura.
    if (path.includes(".guard-probe-") || !existsSync(path)) continue;
    let text: string;
    try {
      text = readFileSync(path).toString("latin1").toLowerCase();
    } catch {
      continue;
    }
    if (secrets.some((s) => text.includes(s))) leaks.push(f);
  }
  assert.deepEqual(leaks, []);
});
