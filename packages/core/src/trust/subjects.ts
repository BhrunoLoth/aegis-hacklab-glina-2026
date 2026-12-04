/**
 * Normalização e chaves de busca (valueHash) para os tipos de entrada além de URL.
 * Cada preimagem tem prefixo próprio, evitando colisão entre tipos (separação de domínio).
 *
 * Carteira: endereço de 20 bytes + chainId (CAIP-10 "eip155:<chainId>:<endereço>").
 *   Caixa mista exige checksum EIP-55 válido; tudo minúsculo/maiúsculo é aceito.
 * Código de comunicado: alfabeto Crockford Base32 sem I, L, O, U; formato AAA-XXXX-XXXX.
 *   Na digitação, O→0 e I/L→1 (regra Crockford). Código é chave de consulta, não segredo
 *   nem autenticação: recupera o comunicado original, mas não prova que uma mensagem recebida é ele.
 * Texto: NFC, CRLF/CR→LF e remoção de espaços nas extremidades. Sem minúsculas globais,
 *   sem equivalência semântica: qualquer outra diferença é divergência.
 * Documento: SHA-256 dos bytes exatos, calculado localmente (sem upload).
 */
import { getAddress, isAddress, keccak256, stringToBytes } from "viem";
import { LIMITS } from "./limits.ts";

export const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CODE_REGEX = /^[A-Z]{3}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/;
/** Busca de código dentro de um texto livre (mensagem colada). */
export const CODE_IN_TEXT = /\b[A-Za-z]{3}-[0-9A-Za-z]{4}-[0-9A-Za-z]{4}\b/g;

const h = (s: string) => keccak256(stringToBytes(s));

// ---------- carteira ----------
export type WalletNorm =
  | { ok: true; address: `0x${string}`; chainId: number; caip10: string }
  | { ok: false; reason: "FORMATO" | "CHECKSUM" | "REDE" };

export const WALLET_REJECTION_TEXT = {
  FORMATO: "O endereço de carteira deve ter 0x seguido de 40 caracteres hexadecimais.",
  CHECKSUM:
    "O endereço mistura maiúsculas e minúsculas, mas a verificação de digitação (checksum EIP-55) falhou. Pode haver um caractere trocado.",
  REDE: "Selecione a rede (blockchain) da carteira. O mesmo endereço em outra rede não é equivalente.",
} as const;

export function normalizeWallet(input: string, chainId: number | undefined): WalletNorm {
  const raw = input.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(raw)) return { ok: false, reason: "FORMATO" };
  const mixed = /[a-f]/.test(raw.slice(2)) && /[A-F]/.test(raw.slice(2));
  if (mixed && !isAddress(raw, { strict: true })) return { ok: false, reason: "CHECKSUM" };
  if (chainId === undefined || !Number.isSafeInteger(chainId) || chainId <= 0) {
    return { ok: false, reason: "REDE" };
  }
  const address = getAddress(raw.toLowerCase());
  return { ok: true, address, chainId, caip10: `eip155:${chainId}:${address}` };
}

export const walletValueHash = (address: string, chainId: number) =>
  h(`wallet:eip155:${chainId}:${address.toLowerCase()}`);

// ---------- código de comunicado ----------
export type CodeNorm = { ok: true; code: string } | { ok: false };

export function normalizeCode(input: string): CodeNorm {
  // Somente os blocos após o prefixo recebem a substituição Crockford (O→0, I/L→1).
  const m = /^([A-Z]{3})-([0-9A-Z]{4})-([0-9A-Z]{4})$/.exec(input.trim().toUpperCase());
  if (!m) return { ok: false };
  const fix = (s: string) => s.replace(/O/g, "0").replace(/[IL]/g, "1");
  const code = `${m[1]}-${fix(m[2] as string)}-${fix(m[3] as string)}`;
  return CODE_REGEX.test(code) ? { ok: true, code } : { ok: false };
}

export const noticeValueHash = (code: string) => h(`notice:${code}`);

// ---------- texto ----------
export function normalizeText(input: string): string {
  return input.normalize("NFC").replace(/\r\n?/g, "\n").trim();
}

export const textHash = (normalized: string) => h(`text:${normalized}`);

/**
 * C1 (rules-v1.1): equivalência de APRESENTAÇÃO, usada só para classificar a correspondência de
 * um texto recebido com um comunicado já autenticado. Nunca altera bytes do manifesto, hashes ou
 * assinaturas. Permitido: sequências de espaço, tabulação, quebra de linha e espaço não separável
 * contam como um único espaço. Rejeitado (continua DIVERGENTE): qualquer diferença de letras,
 * dígitos, pontuação, links, caixa, acentos ou caracteres invisíveis (ex.: espaço de largura zero).
 */
export function presentationEquivalent(official: string, received: string): boolean {
  const collapse = (t: string) => t.replace(/[ \t\n\f\v\u00a0]+/g, " ").trim();
  return collapse(official) === collapse(received);
}

export interface TextDiff {
  equal: boolean;
  /** Índice (em caracteres) da primeira diferença no texto normalizado. */
  firstDifference: number;
  officialSegment: string;
  receivedSegment: string;
}

/** Diferença mínima por prefixo/sufixo comuns — suficiente para destacar o trecho alterado. */
export function diffText(official: string, received: string): TextDiff {
  if (official === received) {
    return { equal: true, firstDifference: -1, officialSegment: "", receivedSegment: "" };
  }
  let start = 0;
  while (
    start < official.length &&
    start < received.length &&
    official[start] === received[start]
  ) {
    start++;
  }
  let endO = official.length;
  let endR = received.length;
  while (endO > start && endR > start && official[endO - 1] === received[endR - 1]) {
    endO--;
    endR--;
  }
  return {
    equal: false,
    firstDifference: start,
    officialSegment: official.slice(start, endO),
    receivedSegment: received.slice(start, endR),
  };
}

// ---------- documento ----------
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const documentValueHash = (sha256: string) => h(`sha256:${sha256}`);

export const isPdf = (bytes: Uint8Array) =>
  bytes.length >= 5 &&
  bytes[0] === 0x25 &&
  bytes[1] === 0x50 &&
  bytes[2] === 0x44 &&
  bytes[3] === 0x46 &&
  bytes[4] === 0x2d;

export const MAX_MESSAGE_LENGTH = LIMITS.maxStringLength;

/** Preimagens de metadados de contrato (token e spender), separadas por tipo. */
export const tokenValueHash = (address: string, chainId: number) =>
  h(`token:eip155:${chainId}:${address.toLowerCase()}`);
export const spenderValueHash = (address: string, chainId: number) =>
  h(`spender:eip155:${chainId}:${address.toLowerCase()}`);
