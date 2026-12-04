/**
 * Laboratório Breach-to-Shield: infraestrutura institucional FICTÍCIA da "Aurora Investimentos"
 * (fábrica do selo). Somente loopback, dados descartáveis. A variante "baseline" é
 * deliberadamente vulnerável (catálogo L1–L6) e jamais deve ser publicada ou exposta.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import {
  CORE_STAGE,
  DraftChangeSchema,
  describeDraft,
  draftDigest,
  canonicalJson,
  type Manifest,
} from "@aegis/core";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import type { Address } from "viem";
import { z } from "zod";
import { audit, BRUTE_FORCE_THRESHOLD, countRecentFailures } from "./audit.ts";
import { openDatabase, type Role, type UserRow } from "./db.ts";
import { DEFAULT_KDF, dummyHash, hashPassword, verifyPassword } from "./password.ts";
import type { DraftRow, LabContext, Variant, VariantHandlers } from "./types.ts";

export interface LabOptions {
  variant: Variant;
  dataDir: string;
  approverAddress: Address;
  registryAuthority: Address;
  currentManifest: () => Manifest;
  users: Array<{ username: string; role: Role; password: string }>;
  /** Obrigatório (≥ 32 bytes) na variante corrigida; ignorado na baseline. */
  secret?: string;
  now?: () => number;
  /** Custo do scrypt (padrão N=2^17). Testes podem reduzir; documentado em cada teste. */
  kdfN?: number;
}

export interface LabInstance {
  app: Express;
  ctx: LabContext;
  db: DatabaseSync;
}

const COOKIE = "aegis_lab_session";
const BASELINE_MODULE: string = "./baseline/handlers.ts";

const LoginSchema = z.strictObject({
  username: z.string().regex(/^[a-z0-9._-]{3,32}$/),
  password: z.string().min(8).max(128),
});
const DraftBodySchema = z.strictObject({ change: DraftChangeSchema });

function readCookie(req: Request): string | undefined {
  const raw = req.headers.cookie ?? "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

/** Limitador simples em memória (janela fixa). Não é proteção contra DDoS. */
function rateLimiter(limit: number, windowMs: number, now: () => number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (key: string): { allowed: boolean; retryAfterS: number } => {
    const t = now();
    const cur = hits.get(key);
    if (!cur || t >= cur.reset) {
      hits.set(key, { count: 1, reset: t + windowMs });
      return { allowed: true, retryAfterS: 0 };
    }
    cur.count++;
    return cur.count > limit
      ? { allowed: false, retryAfterS: Math.ceil((cur.reset - t) / 1000) }
      : { allowed: true, retryAfterS: 0 };
  };
}

export async function createLab(options: LabOptions): Promise<LabInstance> {
  const fixed = options.variant === "fixed";
  if (fixed && (!options.secret || Buffer.byteLength(options.secret) < 32)) {
    // L6 (CORRIGIDO): inicialização recusada sem segredo de configuração válido.
    throw new Error("AEGIS_LAB_SECRET ausente ou com menos de 32 bytes: o laboratório corrigido não inicia.");
  }
  const now = options.now ?? Date.now;
  mkdirSync(options.dataDir, { recursive: true });
  const docsDir = join(options.dataDir, "docs");
  mkdirSync(docsDir, { recursive: true });
  const db = openDatabase(join(options.dataDir, "lab.sqlite"));
  const kdfN = options.kdfN ?? DEFAULT_KDF.N;
  for (const u of options.users) {
    db.prepare("INSERT OR IGNORE INTO users (username, role, password_hash) VALUES (?, ?, ?)").run(
      u.username,
      u.role,
      await hashPassword(u.password, kdfN),
    );
  }
  const dummy = await dummyHash(kdfN);
  const handlers: VariantHandlers = fixed
    ? (await import("./fixed/handlers.ts")).handlers
    : // Caminho não literal: a baseline (só local) fica fora da cópia pública sem quebrar o typecheck.
      ((await import(BASELINE_MODULE)) as { handlers: VariantHandlers }).handlers;

  const ctx: LabContext = {
    db,
    variant: options.variant,
    now,
    docsDir,
    approverAddress: options.approverAddress,
    registryAuthority: options.registryAuthority,
    ...(fixed && options.secret ? { secret: options.secret } : {}),
    currentManifest: options.currentManifest,
  };

  const loginLimiter = rateLimiter(5, 60_000, now);
  const apiLimiter = rateLimiter(300, 60_000, now);
  const app = express();
  app.disable("x-powered-by");

  app.use((req, res, next) => {
    res.locals.correlationId = randomUUID();
    res.setHeader("X-Correlation-Id", res.locals.correlationId);
    if (fixed) {
      // Cabeçalhos de segurança (D06).
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
      res.setHeader("X-Frame-Options", "DENY");
      // Limite global de requisições por IP (D06).
      const rl = apiLimiter(req.ip ?? "?");
      if (!rl.allowed) {
        res.setHeader("Retry-After", String(rl.retryAfterS));
        res.status(429).json({ erro: "Muitas requisições. Tente novamente mais tarde." });
        return;
      }
      // Requisições que alteram estado só da própria origem (complementa SameSite=Strict).
      const origin = req.headers.origin;
      if (req.method !== "GET" && req.method !== "HEAD" && origin && origin !== `http://${req.headers.host}`) {
        res.status(403).json({ erro: "Origem não permitida." });
        return;
      }
    }
    next();
  });

  const jsonLimit = fixed ? "64kb" : "10mb";
  app.use("/api", express.json({ limit: jsonLimit }));

  const ev = (res: Response, e: Omit<Parameters<typeof audit>[2], "correlationId">) =>
    audit(db, now(), { ...e, correlationId: res.locals.correlationId as string });

  const userOf = (req: Request): UserRow | null => handlers.resolveSession(ctx, readCookie(req));
  const requireUser = (roles?: Role[]) => (req: Request, res: Response, next: NextFunction) => {
    const user = userOf(req);
    if (!user) {
      res.status(401).json({ erro: "Autenticação necessária." });
      return;
    }
    if (roles && !roles.includes(user.role)) {
      ev(res, { actor: user.username, action: "AUTHZ", resource: req.path, decision: "DENY" });
      res.status(403).json({ erro: "Acesso negado." });
      return;
    }
    res.locals.user = user;
    next();
  };
  const current = (res: Response) => res.locals.user as UserRow;

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", stage: CORE_STAGE, variant: options.variant, lab: "aurora-ficticia" });
  });

  // ---------- autenticação ----------
  app.post("/api/login", async (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ erro: "Dados de login inválidos." });
      return;
    }
    const { username, password } = parsed.data;
    if (fixed) {
      const rl = loginLimiter(`${req.ip}|${username}`);
      if (!rl.allowed) {
        res.setHeader("Retry-After", String(rl.retryAfterS));
        ev(res, { actor: "anon", action: "LOGIN_RATE_LIMIT", resource: `user:${username}`, decision: "DENY" });
        res.status(429).json({ erro: "Muitas tentativas. Tente novamente mais tarde." });
        return;
      }
    }
    const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as UserRow | undefined;
    const ok = await verifyPassword(password, user?.password_hash ?? dummy);
    if (!user || !ok) {
      ev(res, { actor: "anon", action: "LOGIN", resource: `user:${username}`, decision: "DENY" });
      if (countRecentFailures(db, username, now()) >= BRUTE_FORCE_THRESHOLD.failures) {
        ev(res, {
          actor: "monitor",
          action: "ALERT_BRUTE_FORCE",
          resource: `user:${username}`,
          decision: "ALERT",
          detail: `>= ${BRUTE_FORCE_THRESHOLD.failures} falhas em ${BRUTE_FORCE_THRESHOLD.windowMs / 1000}s`,
        });
      }
      res.status(401).json({ erro: "Usuário ou senha inválidos." });
      return;
    }
    const token = handlers.createSession(ctx, user, readCookie(req));
    const attrs = ["Path=/", "HttpOnly", "SameSite=Strict"];
    res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(token)}; ${attrs.join("; ")}`);
    ev(res, { actor: user.username, action: "LOGIN", resource: `user:${username}`, decision: "ALLOW" });
    res.json({ username: user.username, role: user.role });
  });

  app.post("/api/logout", (req, res) => {
    const user = userOf(req);
    handlers.destroySession(ctx, readCookie(req));
    res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
    if (user) ev(res, { actor: user.username, action: "LOGOUT", resource: "session", decision: "INFO" });
    res.json({ ok: true });
  });

  app.get("/api/me", requireUser(), (_req, res) => {
    const u = current(res);
    res.json({ username: u.username, role: u.role });
  });

  // ---------- documentos fictícios ----------
  app.get("/api/documents", requireUser(), (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const out = handlers.searchDocuments(ctx, current(res), q);
    if (!out.ok) {
      res.status(out.status).json({ erro: out.error });
      return;
    }
    res.json({ documents: out.value });
  });

  app.get("/api/documents/:id", requireUser(), (req, res) => {
    const id = Number(req.params.id);
    const doc = Number.isSafeInteger(id)
      ? (db.prepare("SELECT id, owner_id, title, size, sha256, created_at FROM documents WHERE id = ?").get(id) as
          | { id: number; owner_id: number; title: string }
          | undefined)
      : undefined;
    const user = current(res);
    if (!doc || !handlers.canReadDocument(user, doc.owner_id)) {
      if (doc) ev(res, { actor: user.username, action: "DOC_READ", resource: `doc:${id}`, decision: "DENY" });
      res.status(404).json({ erro: "Documento não encontrado." });
      return;
    }
    ev(res, { actor: user.username, action: "DOC_READ", resource: `doc:${id}`, decision: "ALLOW" });
    res.json({ document: doc });
  });

  app.post(
    "/api/documents",
    requireUser(),
    express.raw({ type: () => true, limit: fixed ? "2mb" : "50mb" }),
    async (req, res) => {
      const user = current(res);
      const title = String(req.headers["x-title"] ?? "Documento");
      const fileName = String(req.headers["x-filename"] ?? "documento.pdf");
      if (fixed && !/^[\p{L}\p{N} ._()-]{1,80}$/u.test(title)) {
        res.status(400).json({ erro: "Título inválido." });
        return;
      }
      const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const out = handlers.storeUpload(ctx, user, fileName, bytes);
      if (!out.ok) {
        ev(res, { actor: user.username, action: "DOC_UPLOAD", resource: "docs", decision: "DENY", detail: out.error });
        res.status(out.status).json({ erro: out.error });
        return;
      }
      const { createHash } = await import("node:crypto");
      const info = db
        .prepare("INSERT INTO documents (owner_id, title, stored_name, size, sha256, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .run(user.id, title, out.value.storedPath, bytes.length, createHash("sha256").update(bytes).digest("hex"), now());
      ev(res, { actor: user.username, action: "DOC_UPLOAD", resource: `doc:${info.lastInsertRowid}`, decision: "ALLOW" });
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    },
  );

  // ---------- rascunhos e aprovação (fábrica do selo) ----------
  const draftById = (id: string) =>
    /^d-[0-9a-f]{8}$/.test(id) ? (db.prepare("SELECT * FROM drafts WHERE id = ?").get(id) as DraftRow | undefined) : undefined;

  app.post("/api/drafts", requireUser(["editor"]), (req, res) => {
    const parsed = DraftBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ erro: "Rascunho inválido." });
      return;
    }
    const change = parsed.data.change;
    if (change.baseVersion !== options.currentManifest().registryVersion) {
      res.status(409).json({ erro: "Versão base desatualizada." });
      return;
    }
    const id = `d-${randomUUID().slice(0, 8)}`;
    db.prepare(
      "INSERT INTO drafts (id, editor_id, change_json, digest, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'PENDING', ?, ?)",
    ).run(id, current(res).username, canonicalJson(change), draftDigest(change), now(), now());
    ev(res, { actor: current(res).username, action: "DRAFT_CREATE", resource: `draft:${id}`, decision: "ALLOW" });
    res.status(201).json({ id, digest: draftDigest(change) });
  });

  app.put("/api/drafts/:id", requireUser(["editor"]), (req, res) => {
    const draft = draftById(String(req.params.id));
    const parsed = DraftBodySchema.safeParse(req.body);
    if (!draft || draft.status === "PUBLISHED") {
      res.status(404).json({ erro: "Rascunho não encontrado." });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ erro: "Rascunho inválido." });
      return;
    }
    const change = parsed.data.change;
    const policy = draft.status === "APPROVED" ? handlers.onDraftEdited(draft) : "RESET_TO_PENDING";
    const status = policy === "KEEP_APPROVED" ? draft.status : "PENDING";
    // Na baseline, o digest aprovado é mantido mesmo com conteúdo novo (falha L1).
    const digest = policy === "KEEP_APPROVED" ? draft.digest : draftDigest(change);
    db.prepare("UPDATE drafts SET change_json = ?, digest = ?, status = ?, updated_at = ? WHERE id = ?").run(
      canonicalJson(change),
      digest,
      status,
      now(),
      draft.id,
    );
    ev(res, {
      actor: current(res).username,
      action: "DRAFT_EDIT",
      resource: `draft:${draft.id}`,
      decision: "ALLOW",
      detail: draft.status === "APPROVED" ? `edição após aprovação: ${policy}` : "",
    });
    res.json({ id: draft.id, status });
  });

  app.get("/api/drafts", requireUser(["editor", "approver", "admin"]), (_req, res) => {
    res.json({
      drafts: db.prepare("SELECT id, editor_id, status, digest, updated_at FROM drafts ORDER BY created_at DESC").all(),
    });
  });

  /** Visão de aprovação: conteúdo, finalidade, canal, alterações e consequências (fator humano). */
  app.get("/api/drafts/:id/review", requireUser(["approver", "admin", "editor"]), (req, res) => {
    const draft = draftById(String(req.params.id));
    if (!draft) {
      res.status(404).json({ erro: "Rascunho não encontrado." });
      return;
    }
    const change = DraftChangeSchema.parse(JSON.parse(draft.change_json));
    res.json({
      draft: { id: draft.id, editorId: draft.editor_id, status: draft.status, change },
      summary: describeDraft(change, options.currentManifest()),
    });
  });

  app.post("/api/drafts/:id/approve", requireUser(fixed ? ["approver"] : undefined), async (req, res) => {
    const draft = draftById(String(req.params.id));
    if (!draft) {
      res.status(404).json({ erro: "Rascunho não encontrado." });
      return;
    }
    const out = await handlers.approveDraft(ctx, current(res), draft, req.body ?? {});
    ev(res, {
      actor: current(res).username,
      action: "DRAFT_APPROVE",
      resource: `draft:${draft.id}`,
      decision: out.ok ? "ALLOW" : "DENY",
      detail: out.ok ? "" : out.error,
    });
    if (!out.ok) {
      res.status(out.status).json({ erro: out.error });
      return;
    }
    res.json({ id: draft.id, status: "APPROVED", authId: out.value.authId });
  });

  /** Evidência para o emissor independente (que NÃO confia nesta resposta sem verificar). */
  app.get("/api/drafts/:id/evidence", requireUser(["admin"]), (req, res) => {
    const draft = draftById(String(req.params.id));
    if (!draft || draft.status === "PENDING") {
      res.status(404).json({ erro: "Rascunho aprovado não encontrado." });
      return;
    }
    const consumed = draft.approval_json
      ? Boolean(db.prepare("SELECT 1 FROM consumed_auth WHERE auth_id = ?").get(JSON.parse(draft.approval_json).authId))
      : false;
    res.json({
      draft: { draftId: draft.id, editorId: draft.editor_id, change: JSON.parse(draft.change_json), status: draft.status },
      authorization: draft.approval_json ? JSON.parse(draft.approval_json) : null,
      signature: draft.approval_signature,
      approvedAt: draft.approved_at,
      consumedByLab: consumed,
    });
  });

  app.post("/api/drafts/:id/published", requireUser(["admin"]), (req, res) => {
    const draft = draftById(String(req.params.id));
    const version = Number((req.body as { registryVersion?: unknown })?.registryVersion);
    if (!draft || draft.status !== "APPROVED" || !Number.isSafeInteger(version)) {
      res.status(409).json({ erro: "Publicação não aplicável." });
      return;
    }
    db.prepare("UPDATE drafts SET status = 'PUBLISHED', published_version = ?, updated_at = ? WHERE id = ?").run(
      version,
      now(),
      draft.id,
    );
    ev(res, { actor: current(res).username, action: "REGISTRY_PUBLISHED", resource: `draft:${draft.id}`, decision: "INFO", detail: `v${version}` });
    res.json({ ok: true });
  });

  app.post("/api/admin/revoke-authorization", requireUser(["admin"]), (req, res) => {
    const authId = String((req.body as { authId?: unknown })?.authId ?? "");
    if (!/^0x[0-9a-f]{64}$/.test(authId)) {
      res.status(400).json({ erro: "authId inválido." });
      return;
    }
    db.prepare("INSERT OR IGNORE INTO revoked_auth (auth_id, revoked_at) VALUES (?, ?)").run(authId, now());
    ev(res, { actor: current(res).username, action: "AUTH_REVOKE", resource: "auth", decision: "INFO" });
    res.json({ ok: true });
  });

  app.get("/api/audit", requireUser(["admin"]), (_req, res) => {
    res.json({ events: db.prepare("SELECT * FROM audit_events ORDER BY id DESC LIMIT 500").all() });
  });

  // ---------- painel administrativo (estático, sem conteúdo dinâmico no HTML) ----------
  app.use(express.static(join(import.meta.dirname, "..", "public"), { index: "panel.html" }));

  // Erros: mensagem genérica, sem stack (D06).
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number }).status ?? 500;
    res.status(status >= 400 && status < 600 ? status : 500).json({ erro: "Falha ao processar a requisição." });
  });

  return { app, ctx, db };
}
