/**
 * Montagem e assinatura de um registro (usado pelo emissor segregado em tools/issuer e
 * pelos testes). Não manipula chaves: recebe uma conta já carregada pelo chamador.
 * Nunca deve ser importado por apps/lab nem executado no navegador com chave real.
 */
import { getAddress, keccak256, stringToBytes } from "viem";
import { anchorTypedData } from "./eip712.ts";
import type { Anchor, Entry, Manifest, NoticeEntry } from "./schema.ts";
import {
  CODE_ALPHABET,
  documentValueHash,
  normalizeCode,
  normalizeText,
  noticeValueHash,
  sha256Hex,
  spenderValueHash,
  tokenValueHash,
  textHash,
  walletValueHash,
} from "./subjects.ts";
import { normalizeUrl } from "./url.ts";
import { urlValueHash } from "./verify.ts";

export interface TypedDataSigner {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- assinatura genérica da conta viem
  signTypedData(args: any): Promise<`0x${string}`>;
}

/** Cria uma entrada de URL a partir do endereço oficial (normalizado e com hash). */
export function urlEntry(args: Common & { url: string }): Entry {
  const n = normalizeUrl(args.url);
  if (!n.ok) throw new Error(`URL oficial inválida: ${args.url} (${n.reason})`);
  const { url: _url, ...rest } = args;
  return clean({
    ...rest,
    kind: "url",
    display: n.canonical,
    valueHash: urlValueHash(n.canonical),
  }) as Entry;
}

/** Serialização determinística: os bytes exatos assinados (hash) são estes. */
export function serializeManifest(m: Manifest): string {
  return `${JSON.stringify(m, null, 2)}\n`;
}

export async function signRegistry(
  manifestText: string,
  signer: TypedDataSigner,
  fields: Pick<Manifest, "environment" | "issuerId" | "registryVersion" | "issuedAt" | "expiresAt">,
): Promise<{ manifestText: string; anchor: Anchor; anchorText: string }> {
  const manifestHash = keccak256(stringToBytes(manifestText));
  // Seleção explícita: nenhum campo extra do chamador entra na âncora.
  const unsigned = {
    environment: fields.environment,
    issuerId: fields.issuerId,
    registryVersion: fields.registryVersion,
    manifestHash,
    issuedAt: fields.issuedAt,
    expiresAt: fields.expiresAt,
  };
  const signature = await signer.signTypedData(anchorTypedData(unsigned));
  const anchor: Anchor = { schema: "aegis.anchor/v1", ...unsigned, signature };
  return { manifestText, anchor, anchorText: `${JSON.stringify(anchor, null, 2)}\n` };
}

type Common = Pick<
  Entry,
  "entryId" | "label" | "status" | "validUntil" | "revokedAt" | "revocationReason"
>;
const clean = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Entrada de carteira (endereço com checksum + rede). */
export function walletEntry(
  args: Common & {
    address: string;
    chainId: number;
    networkName: string;
    uses: Array<"deposit" | "payout" | "approval">;
  },
): Entry {
  const address = getAddress(args.address.toLowerCase());
  return clean({
    ...args,
    kind: "wallet",
    address,
    valueHash: walletValueHash(address, args.chainId),
  }) as Entry;
}

/** Entrada de comunicado: o texto oficial é normalizado antes do hash. */
export function noticeEntry(
  args: Common & {
    code: string;
    channel: NoticeEntry["channel"];
    title: string;
    publishedAt: string;
    text: string;
  },
): Entry {
  const c = normalizeCode(args.code);
  if (!c.ok) throw new Error(`código inválido: ${args.code}`);
  const text = normalizeText(args.text);
  return clean({
    ...args,
    kind: "notice",
    code: c.code,
    text,
    textHash: textHash(text),
    valueHash: noticeValueHash(c.code),
  }) as Entry;
}

/** Entrada de documento a partir dos bytes exatos do arquivo oficial. */
export async function documentEntry(
  args: Common & { bytes: Uint8Array; fileName: string },
): Promise<Entry> {
  const sha256 = await sha256Hex(args.bytes);
  const { bytes, ...rest } = args;
  return clean({
    ...rest,
    kind: "document",
    sha256,
    sizeBytes: bytes.byteLength,
    valueHash: documentValueHash(sha256),
  }) as Entry;
}

/** Gera um código aleatório no alfabeto declarado (prefixo do emissor + 8 símbolos). */
export function randomNoticeCode(prefix: string): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  const sym = [...bytes].map((b) => CODE_ALPHABET[b % 32]).join("");
  return `${prefix.toUpperCase()}-${sym.slice(0, 4)}-${sym.slice(4)}`;
}

/** Entrada de metadados de token (fonte confiável para o Transaction Guard). */
export function tokenEntry(
  args: Common & { address: string; chainId: number; symbol: string; name: string; decimals: number },
): Entry {
  const address = getAddress(args.address.toLowerCase());
  return clean({ ...args, kind: "token", address, valueHash: tokenValueHash(address, args.chainId) }) as Entry;
}

/** Entrada de contrato autorizado a gastar tokens, com tetos por token (unidades mínimas). */
export function spenderEntry(
  args: Common & { address: string; chainId: number; allowanceCeilings: Record<string, string> },
): Entry {
  const address = getAddress(args.address.toLowerCase());
  return clean({ ...args, kind: "spender", address, valueHash: spenderValueHash(address, args.chainId) }) as Entry;
}
