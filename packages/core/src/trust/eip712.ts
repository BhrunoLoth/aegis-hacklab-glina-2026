/**
 * Domínio e tipos EIP-712 do registro (spec §5). Domínio explicitamente LOCAL:
 * chainId 31337 (rede de desenvolvimento) + salt derivado do rótulo "local-preview".
 * Nenhuma assinatura deste domínio é aceita em outro ambiente, e vice-versa.
 */
import { keccak256, stringToBytes } from "viem";
import { type Anchor, ENVIRONMENT_LOCAL, toUnixSeconds } from "./schema.ts";

export const REGISTRY_DOMAIN_LOCAL = {
  name: "AEGIS-Registry",
  version: "1",
  chainId: 31337,
  salt: keccak256(stringToBytes("AEGIS registry domain: local-preview v1")),
} as const;

export const MANIFEST_ANCHOR_TYPES = {
  ManifestAnchor: [
    { name: "environment", type: "string" },
    { name: "issuerId", type: "string" },
    { name: "registryVersion", type: "uint64" },
    { name: "manifestHash", type: "bytes32" },
    { name: "issuedAt", type: "uint64" },
    { name: "expiresAt", type: "uint64" },
  ],
} as const;

export type AnchorMessage = {
  environment: string;
  issuerId: string;
  registryVersion: bigint;
  manifestHash: `0x${string}`;
  issuedAt: bigint;
  expiresAt: bigint;
};

export function anchorMessage(a: Omit<Anchor, "signature" | "schema">): AnchorMessage {
  return {
    environment: a.environment,
    issuerId: a.issuerId,
    registryVersion: BigInt(a.registryVersion),
    manifestHash: a.manifestHash as `0x${string}`,
    issuedAt: toUnixSeconds(a.issuedAt),
    expiresAt: toUnixSeconds(a.expiresAt),
  };
}

export function anchorTypedData(a: Omit<Anchor, "signature" | "schema">) {
  return {
    domain: REGISTRY_DOMAIN_LOCAL,
    types: MANIFEST_ANCHOR_TYPES,
    primaryType: "ManifestAnchor" as const,
    message: anchorMessage(a),
  };
}

export { ENVIRONMENT_LOCAL };
