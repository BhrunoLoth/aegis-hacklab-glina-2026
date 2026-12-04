/**
 * Chaves descartáveis do emissor do cenário fictício local. Ficam FORA da árvore do projeto
 * (padrão: ~/.aegis-d10-keys/local-preview), nunca dentro do repositório, de bundles,
 * de arquivos exportáveis ou de evidências. Uso exclusivo em cenário fictício; jamais em rede pública.
 * Sobrescrita possível por AEGIS_KEY_DIR, desde que também fora do projeto.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { REPO_ROOT } from "../lib/repo.ts";

export const KEY_DIR = resolve(
  process.env.AEGIS_KEY_DIR ?? join(homedir(), ".aegis-d10-keys", "local-preview"),
);
export const KEY_PURPOSES = ["registry-authority", "write-approver"] as const;
export type KeyPurpose = (typeof KEY_PURPOSES)[number];

/** Verdadeiro se o caminho está dentro da pasta do projeto. */
export function isInsideRepo(path: string): boolean {
  const rel = relative(REPO_ROOT, resolve(path));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function assertSafeKeyDir(): void {
  if (isInsideRepo(KEY_DIR)) {
    throw new Error("Diretório de chaves recusado: deve ficar fora da pasta do projeto.");
  }
}

export const keyFile = (p: KeyPurpose) => join(KEY_DIR, `${p}.key`);

export function ensureKeys(): Record<KeyPurpose, `0x${string}`> {
  assertSafeKeyDir();
  mkdirSync(KEY_DIR, { recursive: true });
  const out = {} as Record<KeyPurpose, `0x${string}`>;
  for (const p of KEY_PURPOSES) {
    if (!existsSync(keyFile(p))) {
      writeFileSync(keyFile(p), `${generatePrivateKey()}\n`, { mode: 0o600, flag: "wx" });
      restrictToCurrentUser(keyFile(p));
    }
    out[p] = privateKeyToAccount(loadKey(p)).address;
  }
  return out;
}

/** Permissões restritivas: no Windows, ACL só para o usuário atual (sem herança); no POSIX, 0600. */
export function restrictToCurrentUser(path: string): void {
  if (process.platform !== "win32") return;
  const user = process.env.USERNAME;
  if (!user) return;
  execFileSync("icacls", [path, "/inheritance:r", "/grant:r", `${user}:F`], { stdio: "ignore" });
}

export function loadKey(p: KeyPurpose): `0x${string}` {
  assertSafeKeyDir();
  const k = readFileSync(keyFile(p), "utf8").trim();
  if (!/^0x[0-9a-f]{64}$/.test(k)) throw new Error(`arquivo de chave inválido (${p})`);
  return k as `0x${string}`;
}
