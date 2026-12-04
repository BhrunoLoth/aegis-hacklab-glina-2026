/**
 * @aegis/core — EP-00 (fundação).
 *
 * Placeholder honesto: nenhuma verificação criptográfica, decodificação de transação,
 * heurística ou autorização está implementada nesta etapa. Os módulos abaixo apenas
 * fixam nomes e contratos definidos na Master Specification v3.2 (§4, §6).
 */

export const CORE_STAGE = "EP-01" as const;

/** Estados de verificação definidos na Master Specification v3.2, §6. */
export const VERIFICATION_STATES = [
  "RECOGNIZED",
  "UNRECOGNIZED",
  "REVOKED",
  "INVALID",
  "STALE",
  "INCONCLUSIVE",
] as const;

export type VerificationState = (typeof VERIFICATION_STATES)[number];

/**
 * Módulos previstos do núcleo e seu estado real de implementação.
 * trust: EP-01 — verificação de URL contra registro assinado (local). Carteira, código,
 * mensagem e PDF ainda não implementados.
 */
export const CORE_MODULES = {
  trust: "URL_WALLET_NOTICE_DOCUMENT",
  tx: "ERC20_DECODER",
  heuristics: "HUMAN_SHIELD_RULES",
  authz: "WRITE_AUTHORIZATION",
} as const;

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`${feature}: não implementado`);
    this.name = "NotImplementedError";
  }
}

export * from "./trust/detect.ts";
export * from "./trust/eip712.ts";
export * from "./trust/issue.ts";
export * from "./trust/limits.ts";
export * from "./trust/schema.ts";
export * from "./trust/strict-json.ts";
export * from "./trust/subjects.ts";
export * from "./trust/url.ts";
export * from "./trust/verify.ts";
export * from "./authz/write-authorization.ts";
export * from "./tx/erc20.ts";
export * from "./tx/lookalike.ts";
export * from "./tx/effects-model.ts";
export * from "./anchor/commitment.ts";
export * from "./anchor/verify-anchor.ts";
export * from "./anchor/viem-rpc.ts";
export * from "./anchor/registry-contract.ts";
export * from "./heuristics/human-shield.ts";
export * from "./tx/guard.ts";
export * from "./heuristics/synthesis.ts";
export * from "./sandbox/fraud-sandbox.ts";
export * from "./version.ts";
