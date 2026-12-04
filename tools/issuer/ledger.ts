/**
 * Ledger persistente do emissor (independente do banco do laboratório).
 * Reserva o authId ANTES de assinar (INSERT com chave primária → atômico, inclusive entre
 * processos), confirma depois da assinatura e libera se a assinatura falhar. Sobrevive a
 * reinicializações: uma autorização usada nunca volta a emitir.
 * Local padrão: ~/.aegis-d10-keys/issuer-state/ledger.sqlite (diretório exclusivo do AEGIS).
 */
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface IssuerLedger {
  /** Reserva o authId; false se já reservado ou emitido. */
  reserve(authId: string): boolean;
  /** Confirma a emissão (versão e hash publicados). */
  commit(authId: string, version: number, manifestHash: string): void;
  /** Libera uma reserva cuja emissão falhou. */
  release(authId: string): void;
  has(authId: string): boolean;
  close?(): void;
}

export const DEFAULT_LEDGER_PATH = join(homedir(), ".aegis-d10-keys", "issuer-state", "ledger.sqlite");

export function sqliteLedger(path: string = DEFAULT_LEDGER_PATH): IssuerLedger {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS issued (
      auth_id TEXT PRIMARY KEY,
      status TEXT NOT NULL CHECK (status IN ('RESERVED','ISSUED')),
      version INTEGER,
      manifest_hash TEXT,
      updated_at INTEGER NOT NULL
    );
  `);
  return {
    reserve(authId) {
      try {
        db.prepare("INSERT INTO issued (auth_id, status, updated_at) VALUES (?, 'RESERVED', ?)").run(authId, Date.now());
        return true;
      } catch {
        return false;
      }
    },
    commit(authId, version, manifestHash) {
      db.prepare(
        "UPDATE issued SET status = 'ISSUED', version = ?, manifest_hash = ?, updated_at = ? WHERE auth_id = ? AND status = 'RESERVED'",
      ).run(version, manifestHash, Date.now(), authId);
    },
    release(authId) {
      db.prepare("DELETE FROM issued WHERE auth_id = ? AND status = 'RESERVED'").run(authId);
    },
    has(authId) {
      return Boolean(db.prepare("SELECT 1 FROM issued WHERE auth_id = ?").get(authId));
    },
    close() {
      db.close();
    },
  };
}

/** Ledger em memória (somente testes). */
export function memoryLedger(): IssuerLedger {
  const s = new Map<string, "RESERVED" | "ISSUED">();
  return {
    reserve: (a) => (s.has(a) ? false : (s.set(a, "RESERVED"), true)),
    commit: (a) => void s.set(a, "ISSUED"),
    release: (a) => void (s.get(a) === "RESERVED" && s.delete(a)),
    has: (a) => s.has(a),
  };
}
