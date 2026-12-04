/**
 * Variante CORRIGIDA do laboratório: controles para L1–L6 (docs/lab/CATALOGO_L1-L6.md).
 */
import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { type DraftChange, DraftChangeSchema, verifyWriteAuthorization } from "@aegis/core";
import { transaction, type UserRow } from "../db.ts";
import type { DraftRow, LabContext, Outcome, VariantHandlers } from "../types.ts";

export const SESSION_IDLE_MS = 30 * 60 * 1000;
export const SESSION_ABSOLUTE_MS = 8 * 60 * 60 * 1000;
export const UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const UPLOAD_MAX_FILES_PER_USER = 20;
export const SEARCH_TERM = /^[\p{L}\p{N} ._-]{0,64}$/u;

function requireSecret(ctx: LabContext): string {
  // L6 (CORRIGIDO): segredo só por configuração; sem ele o servidor não sobe (ver app.ts).
  if (!ctx.secret || Buffer.byteLength(ctx.secret) < 32) throw new Error("segredo ausente");
  return ctx.secret;
}

/** O banco guarda só o HMAC do token (vazamento do banco não revela sessões ativas). */
const tokenHash = (ctx: LabContext, token: string) =>
  createHmac("sha256", requireSecret(ctx)).update(token).digest("hex");

export const handlers: VariantHandlers = {
  // L5 (CORRIGIDO): token aleatório de 256 bits, rotacionado a cada login.
  createSession(ctx, user, presentedToken) {
    if (presentedToken) {
      ctx.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash(ctx, presentedToken));
    }
    const token = randomBytes(32).toString("base64url");
    const now = ctx.now();
    ctx.db
      .prepare("INSERT INTO sessions (token_hash, user_id, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?)")
      .run(tokenHash(ctx, token), user.id, now, now, now + SESSION_ABSOLUTE_MS);
    return token;
  },
  // L5 (CORRIGIDO): expiração ociosa e absoluta verificadas no servidor.
  resolveSession(ctx, token) {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const h = tokenHash(ctx, token);
    const row = ctx.db.prepare("SELECT * FROM sessions WHERE token_hash = ?").get(h) as
      | { user_id: number; last_seen: number; expires_at: number }
      | undefined;
    if (!row) return null;
    const now = ctx.now();
    if (now > row.expires_at || now - row.last_seen > SESSION_IDLE_MS) {
      ctx.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(h);
      return null;
    }
    ctx.db.prepare("UPDATE sessions SET last_seen = ? WHERE token_hash = ?").run(now, h);
    return (ctx.db.prepare("SELECT * FROM users WHERE id = ?").get(row.user_id) as unknown as UserRow) ?? null;
  },
  destroySession(ctx, token) {
    if (token) ctx.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash(ctx, token));
  },

  // L2 (CORRIGIDO): autorização por recurso (titular) ou por função (admin).
  canReadDocument(user, ownerId) {
    return user.role === "admin" || user.id === ownerId;
  },

  // L3 (CORRIGIDO): validação estrita + consulta parametrizada (curingas escapados).
  searchDocuments(ctx, user, q) {
    if (!SEARCH_TERM.test(q)) return { ok: false, status: 400, error: "Termo de busca inválido." };
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const rows = ctx.db
      .prepare(
        "SELECT id, title, owner_id FROM documents WHERE owner_id = ? AND title LIKE ? ESCAPE '\\' ORDER BY id",
      )
      .all(user.id, like) as Array<{ id: number; title: string; owner_id: number }>;
    return { ok: true, value: rows };
  },

  // L4 (CORRIGIDO): nome gerado pelo servidor, raiz isolada, limites de tamanho/tipo/quantidade.
  storeUpload(ctx, user, _fileName, bytes): Outcome<{ storedPath: string }> {
    if (bytes.length === 0 || bytes.length > UPLOAD_MAX_BYTES) {
      return { ok: false, status: 413, error: "Arquivo vazio ou acima de 2 MB." };
    }
    if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
      return { ok: false, status: 415, error: "Somente PDF é aceito." };
    }
    const count = (ctx.db.prepare("SELECT COUNT(*) AS n FROM documents WHERE owner_id = ?").get(user.id) as {
      n: number;
    }).n;
    if (count >= UPLOAD_MAX_FILES_PER_USER) {
      return { ok: false, status: 429, error: "Limite de documentos atingido." };
    }
    const root = resolve(ctx.docsDir, `u${user.id}`);
    mkdirSync(root, { recursive: true });
    const target = resolve(root, `${randomBytes(16).toString("hex")}.pdf`);
    if (!target.startsWith(resolve(ctx.docsDir) + sep)) {
      return { ok: false, status: 400, error: "Caminho inválido." };
    }
    writeFileSync(target, bytes, { flag: "wx" });
    return { ok: true, value: { storedPath: target } };
  },

  // L1 (CORRIGIDO): verificação completa + consumo único e atômico.
  async approveDraft(ctx, user, draft: DraftRow, body) {
    if (user.role !== "approver") return { ok: false, status: 403, error: "Somente o aprovador aprova." };
    if (typeof body.signature !== "string") return { ok: false, status: 400, error: "Assinatura ausente." };
    let change: DraftChange;
    try {
      change = DraftChangeSchema.parse(JSON.parse(draft.change_json));
    } catch {
      return { ok: false, status: 409, error: "Rascunho corrompido." };
    }
    const check = await verifyWriteAuthorization({
      auth: body.authorization,
      signature: body.signature,
      draft: { draftId: draft.id, editorId: draft.editor_id, change },
      expectedApprover: ctx.approverAddress,
      forbiddenSigners: [ctx.registryAuthority],
      approverId: user.username,
      nowSeconds: Math.floor(ctx.now() / 1000),
    });
    if (!check.ok) return { ok: false, status: 403, error: check.reasons.join(" ") };
    const auth = check.auth;
    try {
      transaction(ctx.db, () => {
        if (ctx.db.prepare("SELECT 1 FROM revoked_auth WHERE auth_id = ?").get(auth.authId)) {
          throw new Error("Autorização revogada.");
        }
        // Releitura dentro da transação: estado e conteúdo não mudaram desde a verificação.
        const current = ctx.db.prepare("SELECT status, digest FROM drafts WHERE id = ?").get(draft.id) as
          | { status: string; digest: string }
          | undefined;
        if (!current || current.status !== "PENDING") throw new Error("Rascunho não está pendente.");
        if (current.digest !== auth.draftDigest) throw new Error("Rascunho alterado durante a aprovação.");
        // Chave primária impede reutilização do authId (exceção → ROLLBACK).
        ctx.db
          .prepare("INSERT INTO consumed_auth (auth_id, draft_id, consumed_at) VALUES (?, ?, ?)")
          .run(auth.authId, draft.id, ctx.now());
        ctx.db
          .prepare(
            "UPDATE drafts SET status = 'APPROVED', approval_json = ?, approval_signature = ?, approved_at = ?, updated_at = ? WHERE id = ? AND status = 'PENDING'",
          )
          .run(JSON.stringify(auth), body.signature as string, ctx.now(), ctx.now(), draft.id);
      });
    } catch (err) {
      const msg = (err as Error).message;
      const reused = /UNIQUE|PRIMARY KEY/i.test(msg);
      return { ok: false, status: 409, error: reused ? "Autorização já utilizada." : msg };
    }
    return { ok: true, value: { authId: auth.authId } };
  },
  // L1 (CORRIGIDO): qualquer edição invalida a aprovação anterior.
  onDraftEdited() {
    return "RESET_TO_PENDING";
  },
};
