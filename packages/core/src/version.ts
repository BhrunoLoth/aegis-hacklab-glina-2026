/**
 * Identificação da versão de regras em uso e impressão digital da consulta (fichas de evidência).
 * RULES_VERSION é conferida por teste contra o manifesto de congelamento mais recente.
 * A impressão digital identifica a ENTRADA consultada (não é segredo nem prova de autoria).
 */
import { keccak256, stringToBytes } from "viem";
import { canonicalJson } from "./authz/write-authorization.ts";

export const RULES_VERSION = "rules-v1.3" as const;

/** keccak-256 do JSON canônico da entrada (chaves ordenadas). */
export function inputFingerprint(input: unknown): `0x${string}` {
  return keccak256(stringToBytes(canonicalJson(input)));
}
