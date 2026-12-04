/**
 * Acesso ao registro publicado junto com o verificador (mesma origem).
 * Nunca acessa a URL informada pelo usuário (I13): os únicos caminhos buscados são fixos.
 */
import type { Checkpoint, CheckpointStore, RegistryBytes } from "@aegis/core";
import { memoryCheckpointStore } from "@aegis/core";

const REGISTRY_FILES = { manifest: "./registry/manifest.json", anchor: "./registry/anchor.json" };
const TIMEOUT_MS = 5000;

async function getBytes(path: string, signal: AbortSignal): Promise<Uint8Array> {
  const res = await fetch(path, {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal,
  });
  if (!res.ok) throw new Error(`registro indisponível (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function fetchRegistry(): Promise<RegistryBytes> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const [manifestBytes, anchorBytes] = await Promise.all([
      getBytes(REGISTRY_FILES.manifest, ctrl.signal),
      getBytes(REGISTRY_FILES.anchor, ctrl.signal),
    ]);
    return { manifestBytes, anchorBytes };
  } finally {
    clearTimeout(timer);
  }
}

const KEY = "aegis.checkpoint.local-preview";

/** Checkpoint persistido localmente (auxiliar; não é prova global de frescor). */
export function browserCheckpointStore(): CheckpointStore {
  try {
    const storage = window.localStorage;
    return {
      get() {
        const raw = storage.getItem(KEY);
        if (!raw) return null;
        const v = JSON.parse(raw) as Checkpoint;
        return Number.isInteger(v.version) && typeof v.hash === "string" ? v : null;
      },
      record(cp) {
        const cur = this.get();
        if (!cur || cp.version > cur.version) storage.setItem(KEY, JSON.stringify(cp));
      },
    };
  } catch {
    return memoryCheckpointStore();
  }
}
