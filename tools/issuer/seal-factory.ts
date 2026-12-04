/**
 * Fábrica do selo — papéis fora do laboratório:
 *  - APROVADOR: recebe o rascunho BRUTO do laboratório, recalcula localmente o resumo e o
 *    digest (não confia no texto exibido pelo servidor), mostra o que será assinado e assina a
 *    WriteAuthorization com a chave do aprovador.
 *  - EMISSOR (autoridade do registro): recebe a evidência do laboratório e a verifica de forma
 *    INDEPENDENTE (assinatura do aprovador, digest recalculado, finalidade, versões, validade,
 *    ledger próprio de authId) antes de assinar a nova versão do registro.
 * O laboratório nunca recebe nenhuma das duas chaves privadas.
 */
import { randomBytes } from "node:crypto";
import type { IssuerLedger } from "./ledger.ts";
import {
  type Address,
  applyDraft,
  type DraftChange,
  DraftChangeSchema,
  describeDraft,
  draftDigest,
  type Manifest,
  serializeManifest,
  signRegistry,
  type TypedDataSigner,
  verifyWriteAuthorization,
  WRITE_AUDIENCE,
  WRITE_PURPOSE,
  type WriteAuthorization,
  writeAuthorizationTypedData,
} from "./core-exports.ts";

export interface ReviewPayload {
  draft: { id: string; editorId: string; status: string; change: unknown };
  summary?: { digest?: string };
}

/** Aprovador: prepara o que será exibido e assina somente o digest recalculado localmente. */
export async function prepareApproval(
  review: ReviewPayload,
  opts: { approver: TypedDataSigner; approverId: string; nowSeconds: number; currentManifest: Manifest; validitySeconds?: number },
) {
  const change: DraftChange = DraftChangeSchema.parse(review.draft.change);
  const local = describeDraft(change, opts.currentManifest);
  if (review.summary?.digest && review.summary.digest !== local.digest) {
    throw new Error("O digest exibido pelo laboratório difere do conteúdo recebido: aprovação recusada.");
  }
  if (change.baseVersion !== opts.currentManifest.registryVersion) {
    throw new Error("Rascunho baseado em versão desatualizada do registro.");
  }
  const authorization: WriteAuthorization = {
    authId: `0x${randomBytes(32).toString("hex")}`,
    audience: WRITE_AUDIENCE,
    purpose: WRITE_PURPOSE,
    issuerId: change.issuerId,
    draftId: review.draft.id,
    draftDigest: draftDigest(change),
    baseVersion: change.baseVersion,
    targetVersion: change.baseVersion + 1,
    editorId: review.draft.editorId,
    approverId: opts.approverId,
    notBefore: opts.nowSeconds,
    expiresAt: opts.nowSeconds + (opts.validitySeconds ?? 600),
  };
  const signature = await opts.approver.signTypedData(writeAuthorizationTypedData(authorization));
  return { summary: local, authorization, signature };
}

export interface LabEvidence {
  draft: { draftId: string; editorId: string; change: unknown; status: string };
  authorization: unknown;
  signature: string | null;
  approvedAt: number | null;
  consumedByLab: boolean;
}

export { type IssuerLedger, memoryLedger, sqliteLedger } from "./ledger.ts";

/** Emissor: verificação independente + assinatura da nova versão do registro. */
export async function issueFromEvidence(
  evidence: LabEvidence,
  opts: {
    current: Manifest;
    registrySigner: TypedDataSigner & { address: Address };
    expectedApprover: Address;
    approverId: string;
    ledger: IssuerLedger;
    nowSeconds: number;
    validityDays?: number;
  },
) {
  const change = DraftChangeSchema.safeParse(evidence.draft.change);
  if (!change.success) throw new Error("Rascunho da evidência em formato inválido.");
  if (!evidence.signature) throw new Error("Evidência sem assinatura de aprovação.");
  if (!evidence.consumedByLab) throw new Error("O laboratório não registrou o consumo da autorização.");
  const check = await verifyWriteAuthorization({
    auth: evidence.authorization,
    signature: evidence.signature,
    draft: { draftId: evidence.draft.draftId, editorId: evidence.draft.editorId, change: change.data },
    expectedApprover: opts.expectedApprover,
    forbiddenSigners: [opts.registrySigner.address],
    approverId: opts.approverId,
    nowSeconds: opts.nowSeconds,
  });
  if (!check.ok) throw new Error(`Evidência recusada pelo emissor: ${check.reasons.join(" ")}`);
  if (check.auth.baseVersion !== opts.current.registryVersion) throw new Error("Versão base não é a publicada.");
  // Reserva atômica e persistente ANTES de assinar; liberada se a emissão falhar.
  if (!opts.ledger.reserve(check.auth.authId)) {
    throw new Error("Autorização já usada para emitir (ledger do emissor).");
  }
  try {
    const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const next = applyDraft(opts.current, change.data, {
      issuedAt: iso(opts.nowSeconds),
      expiresAt: iso(opts.nowSeconds + (opts.validityDays ?? 30) * 86400),
    });
    const signed = await signRegistry(serializeManifest(next), opts.registrySigner, next);
    opts.ledger.commit(check.auth.authId, next.registryVersion, signed.anchor.manifestHash);
    return { manifest: next, ...signed };
  } catch (err) {
    opts.ledger.release(check.auth.authId);
    throw err;
  }
}
