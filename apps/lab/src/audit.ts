/**
 * Auditoria com allowlist de campos (spec §7 Monitoramento): instante, ator fictício, ação,
 * recurso, decisão, correlação e detalhe curto. Nunca grava senha, token, cookie, assinatura
 * completa ou chave. O detalhe passa por sanitização adicional.
 */
import type { DatabaseSync } from "node:sqlite";

export interface AuditEvent {
  actor: string;
  action: string;
  resource: string;
  decision: "ALLOW" | "DENY" | "ERROR" | "ALERT" | "INFO";
  correlationId: string;
  detail?: string;
}

const SENSITIVE = [
  /0x[0-9a-fA-F]{64,}/g, // assinaturas/chaves longas
  /[A-Za-z0-9_-]{40,}/g, // tokens longos
];

export function sanitizeDetail(detail = ""): string {
  let d = detail.slice(0, 200);
  for (const re of SENSITIVE) d = d.replace(re, "[omitido]");
  return d.replace(/[\r\n\t]/g, " ");
}

export function audit(db: DatabaseSync, now: number, e: AuditEvent): void {
  db.prepare(
    "INSERT INTO audit_events (ts, actor, action, resource, decision, correlation_id, detail) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(
    now,
    e.actor.slice(0, 64),
    e.action.slice(0, 64),
    e.resource.slice(0, 128),
    e.decision,
    e.correlationId.slice(0, 64),
    sanitizeDetail(e.detail),
  );
}

/** Alerta local: N falhas de login para o mesmo usuário numa janela (limiar documentado). */
export const BRUTE_FORCE_THRESHOLD = { failures: 5, windowMs: 60_000 } as const;

export function countRecentFailures(db: DatabaseSync, username: string, now: number): number {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS n FROM audit_events WHERE action = 'LOGIN' AND decision = 'DENY' AND resource = ? AND ts > ?",
    )
    .get(`user:${username}`, now - BRUTE_FORCE_THRESHOLD.windowMs) as { n: number };
  return row.n;
}
