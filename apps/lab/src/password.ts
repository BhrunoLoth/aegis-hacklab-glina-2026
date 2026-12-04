/**
 * Hash de senha com scrypt (node:crypto). Parâmetros padrão conforme OWASP Password Storage
 * Cheat Sheet para scrypt: N=2^17, r=8, p=1 (≈128 MiB). Chave de 32 bytes, sal aleatório de
 * 16 bytes, comparação em tempo constante. Formato: scrypt$N$r$p$salt_b64$hash_b64.
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

export const DEFAULT_KDF = { N: 2 ** 17, r: 8, p: 1, keyLen: 32, saltLen: 16 } as const;

function scrypt(password: string, salt: Buffer, N: number, r: number, p: number, len: number) {
  return new Promise<Buffer>((resolve, reject) =>
    scryptCb(password, salt, len, { N, r, p, maxmem: 256 * 1024 * 1024 }, (e, k) =>
      e ? reject(e) : resolve(k),
    ),
  );
}

export async function hashPassword(password: string, N: number = DEFAULT_KDF.N): Promise<string> {
  const salt = randomBytes(DEFAULT_KDF.saltLen);
  const key = await scrypt(password, salt, N, DEFAULT_KDF.r, DEFAULT_KDF.p, DEFAULT_KDF.keyLen);
  return `scrypt$${N}$${DEFAULT_KDF.r}$${DEFAULT_KDF.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, keyB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const key = await scrypt(password, Buffer.from(saltB64, "base64"), Number(n), Number(r), Number(p), expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Hash fictício para gastar o mesmo tempo quando o usuário não existe (evita enumeração por tempo). */
export const dummyHash = (N: number) => hashPassword("usuario-inexistente", N);
