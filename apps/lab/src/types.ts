/** Contrato entre a aplicação do laboratório e as implementações de cada variante. */
import type { DatabaseSync } from "node:sqlite";
import type { DraftChange, Manifest } from "@aegis/core";
import type { Address } from "viem";
import type { UserRow } from "./db.ts";

export type Variant = "baseline" | "fixed";

export interface LabContext {
  db: DatabaseSync;
  variant: Variant;
  now: () => number;
  docsDir: string;
  /** Endereço público do aprovador (a chave privada fica fora do laboratório). */
  approverAddress: Address;
  /** Endereço público da autoridade do registro: nunca pode aprovar escritas. */
  registryAuthority: Address;
  /** Segredo de configuração (somente variante corrigida). */
  secret?: string;
  /** Manifesto atualmente publicado (para resumo de aprovação e versão base). */
  currentManifest: () => Manifest;
}

export interface DraftRow {
  id: string;
  editor_id: string;
  change_json: string;
  digest: string;
  status: "PENDING" | "APPROVED" | "PUBLISHED";
  approval_json: string | null;
  approval_signature: string | null;
  approved_at: number | null;
  published_version: number | null;
}

export type Outcome<T = unknown> = { ok: true; value: T } | { ok: false; status: number; error: string };

/** Pontos de variação L1–L6 entre baseline e versão corrigida. */
export interface VariantHandlers {
  /** L5/L6: cria a sessão no login e devolve o valor do cookie. */
  createSession(ctx: LabContext, user: UserRow, presentedToken: string | undefined): string;
  /** L5/L6: resolve o usuário a partir do cookie de sessão. */
  resolveSession(ctx: LabContext, token: string | undefined): UserRow | null;
  /** L5: encerra a sessão. */
  destroySession(ctx: LabContext, token: string | undefined): void;
  /** L2: pode ler o documento? */
  canReadDocument(user: UserRow, ownerId: number): boolean;
  /** L3: busca de documentos do usuário. */
  searchDocuments(ctx: LabContext, user: UserRow, q: string): Outcome<Array<{ id: number; title: string; owner_id: number }>>;
  /** L4: grava um upload. */
  storeUpload(ctx: LabContext, user: UserRow, fileName: string, bytes: Buffer): Outcome<{ storedPath: string }>;
  /** L1: processa uma aprovação de rascunho. */
  approveDraft(
    ctx: LabContext,
    user: UserRow,
    draft: DraftRow,
    body: { authorization?: unknown; signature?: unknown },
  ): Promise<Outcome<{ authId: string }>>;
  /** L1: o que acontece com um rascunho aprovado quando é editado. */
  onDraftEdited(draft: DraftRow): "KEEP_APPROVED" | "RESET_TO_PENDING";
}

export type { DraftChange };
