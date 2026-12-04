/**
 * Autorização de escrita do laboratório (spec §5 WriteAuthorization; domínio AEGIS-LabWrite v1).
 * Vincula a aprovação ao conteúdo EXATO do rascunho (digest recalculado), à finalidade, ao
 * emissor, às versões base e alvo, aos papéis e a uma janela de validade. O consumo único é
 * responsabilidade do armazenamento (transação SQLite no laboratório; ledger no emissor).
 * Isomórfico: sem node:*.
 */
import { type Address, isAddressEqual, keccak256, recoverTypedDataAddress, stringToBytes } from "viem";
import { z } from "zod";
import { type Entry, EntrySchema, type Manifest } from "../trust/schema.ts";
import { WALLET_USE_TEXT } from "../trust/verify.ts";

export const LABWRITE_DOMAIN = {
  name: "AEGIS-LabWrite",
  version: "1",
  chainId: 31337,
  salt: keccak256(stringToBytes("AEGIS lab write domain: local-lab v1")),
} as const;

export const WRITE_AUDIENCE = "aegis-lab-local";
export const WRITE_PURPOSE = "PUBLISH_REGISTRY_CHANGE";
/** Validade máxima de uma autorização (segundos). */
export const MAX_AUTH_VALIDITY_SECONDS = 15 * 60;

export const WRITE_AUTHORIZATION_TYPES = {
  WriteAuthorization: [
    { name: "authId", type: "bytes32" },
    { name: "audience", type: "string" },
    { name: "purpose", type: "string" },
    { name: "issuerId", type: "string" },
    { name: "draftId", type: "string" },
    { name: "draftDigest", type: "bytes32" },
    { name: "baseVersion", type: "uint64" },
    { name: "targetVersion", type: "uint64" },
    { name: "editorId", type: "string" },
    { name: "approverId", type: "string" },
    { name: "notBefore", type: "uint64" },
    { name: "expiresAt", type: "uint64" },
  ],
} as const;

const bytes32 = z.string().regex(/^0x[0-9a-f]{64}$/);
const ident = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,63}$/);

export const DraftOperationSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("ADD"), entry: EntrySchema }),
  z.strictObject({
    op: z.literal("REVOKE"),
    entryId: ident,
    reason: z.string().min(3).max(200),
  }),
]);

export const DraftChangeSchema = z.strictObject({
  issuerId: ident,
  baseVersion: z.number().int().min(1),
  operations: z.array(DraftOperationSchema).min(1).max(20),
});

export type DraftOperation = z.infer<typeof DraftOperationSchema>;
export type DraftChange = z.infer<typeof DraftChangeSchema>;

export const WriteAuthorizationSchema = z.strictObject({
  authId: bytes32,
  audience: z.string().max(64),
  purpose: z.string().max(64),
  issuerId: ident,
  draftId: ident,
  draftDigest: bytes32,
  baseVersion: z.number().int().min(1),
  targetVersion: z.number().int().min(2),
  editorId: ident,
  approverId: ident,
  notBefore: z.number().int().min(0),
  expiresAt: z.number().int().min(0),
});

export type WriteAuthorization = z.infer<typeof WriteAuthorizationSchema>;

/** JSON canônico: chaves ordenadas, sem espaços. Base do digest do rascunho. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(",")}}`;
}

export const draftDigest = (change: DraftChange): `0x${string}` =>
  keccak256(stringToBytes(canonicalJson(change)));

export function writeAuthorizationTypedData(a: WriteAuthorization) {
  return {
    domain: LABWRITE_DOMAIN,
    types: WRITE_AUTHORIZATION_TYPES,
    primaryType: "WriteAuthorization" as const,
    message: {
      ...a,
      authId: a.authId as `0x${string}`,
      draftDigest: a.draftDigest as `0x${string}`,
      baseVersion: BigInt(a.baseVersion),
      targetVersion: BigInt(a.targetVersion),
      notBefore: BigInt(a.notBefore),
      expiresAt: BigInt(a.expiresAt),
    },
  };
}

export interface VerifyWriteInput {
  auth: unknown;
  signature: string;
  /** Rascunho como está ARMAZENADO (o digest é recalculado a partir dele, nunca recebido). */
  draft: { draftId: string; editorId: string; change: DraftChange };
  expectedApprover: Address;
  /** Endereços que nunca podem aprovar (ex.: autoridade do registro). */
  forbiddenSigners?: Address[];
  approverId: string;
  /** Instante de referência, em segundos Unix. */
  nowSeconds: number;
}

export type VerifyWriteResult =
  | { ok: true; auth: WriteAuthorization; signer: Address }
  | { ok: false; reasons: string[] };

/** Verificação completa e independente de uma WriteAuthorization (sem consumo). */
export async function verifyWriteAuthorization(input: VerifyWriteInput): Promise<VerifyWriteResult> {
  const parsed = WriteAuthorizationSchema.safeParse(input.auth);
  if (!parsed.success) return { ok: false, reasons: ["Autorização em formato inválido."] };
  const a = parsed.data;
  if (!/^0x[0-9a-fA-F]{130}$/.test(input.signature)) {
    return { ok: false, reasons: ["Assinatura em formato inválido."] };
  }
  let signer: Address;
  try {
    signer = await recoverTypedDataAddress({
      ...writeAuthorizationTypedData(a),
      signature: input.signature as `0x${string}`,
    });
  } catch {
    return { ok: false, reasons: ["Assinatura inválida."] };
  }
  const reasons: string[] = [];
  if (input.forbiddenSigners?.some((f) => isAddressEqual(f, signer))) {
    reasons.push("Chave proibida para aprovar escritas (separação de autoridades).");
  } else if (!isAddressEqual(signer, input.expectedApprover)) {
    reasons.push("Assinante não é o aprovador autorizado.");
  }
  if (a.audience !== WRITE_AUDIENCE) reasons.push("Audiência incorreta.");
  if (a.purpose !== WRITE_PURPOSE) reasons.push("Finalidade incorreta.");
  if (a.draftId !== input.draft.draftId) reasons.push("Autorização emitida para outro rascunho.");
  if (a.draftDigest !== draftDigest(input.draft.change)) {
    reasons.push("O conteúdo do rascunho difere do conteúdo aprovado.");
  }
  if (a.issuerId !== input.draft.change.issuerId) reasons.push("Emissor divergente.");
  if (a.baseVersion !== input.draft.change.baseVersion) reasons.push("Versão base divergente.");
  if (a.targetVersion !== a.baseVersion + 1) reasons.push("Versão alvo deve ser a base + 1.");
  if (a.editorId !== input.draft.editorId) reasons.push("Editor divergente.");
  if (a.approverId !== input.approverId) reasons.push("Aprovador divergente.");
  if (a.approverId === a.editorId) reasons.push("Editor e aprovador devem ser papéis distintos.");
  if (a.expiresAt <= a.notBefore || a.expiresAt - a.notBefore > MAX_AUTH_VALIDITY_SECONDS) {
    reasons.push("Janela de validade incoerente ou longa demais.");
  }
  if (input.nowSeconds < a.notBefore) reasons.push("Autorização ainda não é válida.");
  if (input.nowSeconds > a.expiresAt) reasons.push("Autorização expirada.");
  return reasons.length > 0 ? { ok: false, reasons } : { ok: true, auth: a, signer };
}

/** Aplica um rascunho aprovado ao manifesto atual, gerando a versão seguinte. */
export function applyDraft(
  current: Manifest,
  change: DraftChange,
  window: { issuedAt: string; expiresAt: string },
): Manifest {
  if (change.issuerId !== current.issuerId) throw new Error("emissor divergente");
  if (change.baseVersion !== current.registryVersion) throw new Error("versão base desatualizada");
  let entries: Entry[] = [...current.entries];
  for (const op of change.operations) {
    if (op.op === "ADD") {
      if (entries.some((e) => e.entryId === op.entry.entryId || e.valueHash === op.entry.valueHash)) {
        throw new Error(`entrada já existe: ${op.entry.entryId}`);
      }
      entries.push(op.entry);
    } else {
      const target = entries.find((e) => e.entryId === op.entryId);
      if (!target) throw new Error(`entrada inexistente: ${op.entryId}`);
      if (target.status === "REVOKED") throw new Error(`entrada já revogada: ${op.entryId}`);
      entries = entries.map((e) =>
        e.entryId === op.entryId
          ? { ...e, status: "REVOKED", revokedAt: window.issuedAt, revocationReason: op.reason }
          : e,
      );
    }
  }
  return {
    ...current,
    registryVersion: current.registryVersion + 1,
    issuedAt: window.issuedAt,
    expiresAt: window.expiresAt,
    entries,
  };
}

const KIND_TEXT: Record<Entry["kind"], string> = {
  url: "link",
  wallet: "carteira",
  notice: "comunicado",
  document: "documento",
  token: "token",
  spender: "contrato autorizado (spender)",
};

function describeEntry(e: Entry): { what: string; channel: string; consequence: string } {
  switch (e.kind) {
    case "url":
      return {
        what: `link ${e.display}`,
        channel: "site / links enviados a investidores",
        consequence: `Investidores verão ${e.display} como endereço OFICIAL ("${e.label}").`,
      };
    case "wallet":
      return {
        what: `carteira ${e.address} na rede ${e.networkName} (chainId ${e.chainId})`,
        channel: "pagamentos e transferências em blockchain",
        consequence: `Investidores verão esta carteira como OFICIAL para: ${e.uses.map((u) => WALLET_USE_TEXT[u]).join("; ")}. Valores enviados a ela normalmente não podem ser recuperados.`,
      };
    case "notice":
      return {
        what: `comunicado ${e.code} ("${e.title}")`,
        channel: `comunicados por ${e.channel}`,
        consequence: `O texto deste comunicado passará a ser reconhecido como OFICIAL: "${e.text}"`,
      };
    case "document":
      return {
        what: `documento ${e.fileName} (SHA-256 ${e.sha256.slice(0, 16)}…)`,
        channel: "documentos enviados a investidores",
        consequence: "Arquivos com estes bytes exatos serão reconhecidos como documento OFICIAL.",
      };
    case "token":
      return {
        what: `token ${e.symbol} (${e.name}) em ${e.address}, chainId ${e.chainId}, ${e.decimals} decimais`,
        channel: "decodificação de transações (Transaction Guard)",
        consequence: `Valores deste contrato passarão a ser exibidos como ${e.symbol} com ${e.decimals} casas decimais. Decimais errados distorcem todos os valores mostrados ao investidor.`,
      };
    case "spender":
      return {
        what: `contrato autorizado ${e.address} ("${e.label}"), chainId ${e.chainId}`,
        channel: "permissões de gasto de tokens (approve)",
        consequence: `Permissões para este contrato até o teto registrado (${Object.entries(e.allowanceCeilings)
          .map(([t, v]) => `${t}: ${v}`)
          .join("; ")}) passarão a ser classificadas como de risco baixo.`,
      };
  }
}

export interface ApprovalSummaryLine {
  operation: "ADICIONAR" | "REVOGAR";
  kind: string;
  content: string;
  channel: string;
  consequence: string;
}

/**
 * Resumo legível do que será aprovado (defesa contra engenharia social: o aprovador vê o
 * conteúdo, a finalidade, o canal afetado e as consequências; o digest exibido é o assinado).
 */
export function describeDraft(change: DraftChange, current?: Manifest) {
  const lines: ApprovalSummaryLine[] = change.operations.map((op) => {
    if (op.op === "ADD") {
      const d = describeEntry(op.entry);
      return {
        operation: "ADICIONAR",
        kind: KIND_TEXT[op.entry.kind],
        content: d.what,
        channel: d.channel,
        consequence: d.consequence,
      };
    }
    const target = current?.entries.find((e) => e.entryId === op.entryId);
    const d = target ? describeEntry(target) : undefined;
    return {
      operation: "REVOGAR",
      kind: target ? KIND_TEXT[target.kind] : "entrada",
      content: d ? d.what : op.entryId,
      channel: d ? d.channel : "desconhecido",
      consequence: `Investidores passarão a ver este item como CANCELADO pela empresa. Motivo: ${op.reason}`,
    };
  });
  return {
    purpose: "Publicar alteração no registro oficial de canais da empresa",
    issuerId: change.issuerId,
    fromVersion: change.baseVersion,
    toVersion: change.baseVersion + 1,
    digest: draftDigest(change),
    lines,
  };
}
