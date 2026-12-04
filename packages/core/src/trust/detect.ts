/**
 * Detecção determinística do tipo de entrada na caixa única (spec §10). Não verifica nada:
 * só sugere o tipo. A seleção manual continua sempre disponível e prevalece.
 */
import { normalizeCode } from "./subjects.ts";

export type DetectedKind = "url" | "wallet" | "code" | "message" | "empty";

export interface Detection {
  kind: DetectedKind;
  /** Explicação curta em PT-BR do motivo da detecção. */
  reason: string;
  /** Primeiro link encontrado dentro de uma mensagem (para oferecer verificação separada). */
  embeddedUrl?: string;
}

export function detectInput(input: string): Detection {
  const t = input.trim();
  if (!t) return { kind: "empty", reason: "Nada informado." };
  if (/^0x[0-9a-fA-F]{40}$/.test(t)) {
    return { kind: "wallet", reason: "Parece um endereço de carteira (0x + 40 hexadecimais)." };
  }
  if (normalizeCode(t).ok) {
    return { kind: "code", reason: "Parece um código de comunicado (AAA-XXXX-XXXX)." };
  }
  if (
    !/\s/.test(t) &&
    (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(t) || /^[^@\s]+\.[a-z]{2,}(\/|$)/i.test(t))
  ) {
    return { kind: "url", reason: "Parece um endereço de site (link)." };
  }
  const embedded = /https?:\/\/[^\s<>"')]+/i.exec(t)?.[0];
  return {
    kind: "message",
    reason: "Parece o texto de uma mensagem.",
    ...(embedded ? { embeddedUrl: embedded } : {}),
  };
}
