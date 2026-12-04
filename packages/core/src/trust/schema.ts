/**
 * Esquemas estritos do registro (spec §5). Campos desconhecidos são rejeitados.
 * Formato de instantes: ISO 8601 UTC com segundos inteiros (ex.: 2026-12-03T12:00:00Z),
 * para conversão exata em uint64 na mensagem EIP-712.
 */
import { z } from "zod";
import { LIMITS } from "./limits.ts";

export const ENVIRONMENT_LOCAL = "local-preview" as const;

const isoSeconds = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, "instante deve ser ISO 8601 UTC sem frações")
  .refine((s) => !Number.isNaN(Date.parse(s)), "instante inválido");

const text = (max: number) => z.string().min(1).max(max);
const bytes32 = z.string().regex(/^0x[0-9a-f]{64}$/, "hash deve ser 0x + 64 hex minúsculos");
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, "identificador inválido");

/** Campos comuns a toda entrada. valueHash = keccak256 da preimagem do tipo (ver subjects.ts). */
const common = {
  entryId: id,
  valueHash: bytes32,
  label: text(120),
  status: z.enum(["ACTIVE", "REVOKED"]),
  validUntil: isoSeconds,
  revokedAt: isoSeconds.optional(),
  revocationReason: text(200).optional(),
};

export const UrlEntrySchema = z.strictObject({
  ...common,
  kind: z.literal("url"),
  /** URL canônica (ver url.ts); valueHash = keccak256(URL canônica). */
  display: text(LIMITS.maxUrlLength),
});

export const WalletEntrySchema = z.strictObject({
  ...common,
  kind: z.literal("wallet"),
  chainId: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  networkName: text(60),
  /** Finalidades para as quais a empresa registrou esta carteira. */
  uses: z.array(z.enum(["deposit", "payout", "approval"])).min(1).max(3),
  /** Endereço com checksum EIP-55. */
  address: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
});

export const NoticeEntrySchema = z.strictObject({
  ...common,
  kind: z.literal("notice"),
  /** Código de consulta (não é segredo nem autenticação). */
  code: z.string().regex(/^[A-Z]{3}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/),
  channel: z.enum(["email", "sms", "app", "site", "carta"]),
  title: text(120),
  publishedAt: isoSeconds,
  /** Texto oficial já normalizado (NFC, LF, sem espaços nas extremidades). */
  text: text(LIMITS.maxStringLength),
  textHash: bytes32,
});

export const DocumentEntrySchema = z.strictObject({
  ...common,
  kind: z.literal("document"),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  fileName: text(200),
  sizeBytes: z
    .number()
    .int()
    .min(1)
    .max(20 * 1024 * 1024),
});

/**
 * Metadados confiáveis de token (EP-03, Transaction Guard): o verificador nunca confia em
 * símbolo ou decimais vindos da transação submetida, só nestes campos assinados.
 */
export const TokenEntrySchema = z.strictObject({
  ...common,
  kind: z.literal("token"),
  chainId: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  address: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  symbol: z.string().regex(/^[A-Za-z0-9.$-]{1,16}$/),
  name: text(80),
  decimals: z.number().int().min(0).max(36),
});

/** Contrato autorizado a gastar tokens (spender) e seus tetos documentados por token. */
export const SpenderEntrySchema = z.strictObject({
  ...common,
  kind: z.literal("spender"),
  chainId: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  address: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  /** Teto de permissão por entryId de token, em unidades mínimas (inteiro decimal). */
  allowanceCeilings: z.record(id, z.string().regex(/^[0-9]{1,78}$/)),
});

export const EntrySchema = z
  .discriminatedUnion("kind", [
    UrlEntrySchema,
    WalletEntrySchema,
    NoticeEntrySchema,
    DocumentEntrySchema,
    TokenEntrySchema,
    SpenderEntrySchema,
  ])
  .superRefine((e, ctx) => {
    if (e.status === "REVOKED" && (!e.revokedAt || !e.revocationReason)) {
      ctx.addIssue({ code: "custom", message: "entrada revogada exige revokedAt e motivo" });
    }
    if (e.status === "ACTIVE" && (e.revokedAt || e.revocationReason)) {
      ctx.addIssue({ code: "custom", message: "entrada ativa não pode ter dados de revogação" });
    }
  });

export const ManifestSchema = z.strictObject({
  schema: z.literal("aegis.manifest/v1"),
  environment: z.literal(ENVIRONMENT_LOCAL),
  issuerId: id,
  issuerName: text(120),
  registryVersion: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  issuedAt: isoSeconds,
  expiresAt: isoSeconds,
  entries: z.array(EntrySchema).min(1).max(LIMITS.maxEntries),
});

export const AnchorSchema = z.strictObject({
  schema: z.literal("aegis.anchor/v1"),
  environment: z.literal(ENVIRONMENT_LOCAL),
  issuerId: id,
  registryVersion: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  manifestHash: bytes32,
  issuedAt: isoSeconds,
  expiresAt: isoSeconds,
  signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, "assinatura deve ter 65 bytes"),
});

export type Entry = z.infer<typeof EntrySchema>;
export type Manifest = z.infer<typeof ManifestSchema>;
export type Anchor = z.infer<typeof AnchorSchema>;

export const toUnixSeconds = (iso: string): bigint => BigInt(Date.parse(iso) / 1000);
export type UrlEntry = z.infer<typeof UrlEntrySchema>;
export type WalletEntry = z.infer<typeof WalletEntrySchema>;
export type NoticeEntry = z.infer<typeof NoticeEntrySchema>;
export type DocumentEntry = z.infer<typeof DocumentEntrySchema>;
export type TokenEntry = z.infer<typeof TokenEntrySchema>;
export type SpenderEntry = z.infer<typeof SpenderEntrySchema>;
