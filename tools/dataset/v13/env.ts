/**
 * Ambiente de referência da avaliação v13: registro sintético FIXADO POR HASH, assinado por uma autoridade
 * exclusiva de avaliação (separada da raiz de confiança do produto) e relógio de referência explícito.
 * Reaproveita o mapeamento congelado fixture → manifesto (ep03-env.ts) sem alterá-lo.
 * Registro aprovado tecnicamente em 04/12/2026: AEGIS_V13_REFERENCE_ENVIRONMENT_CANDIDATE_V1_1 (aceite técnico
 * documentado em docs/AEGIS_V13_REFERENCE_ACCEPTANCE_REPORT.md). O modo final recusa qualquer registro fora
 * desta lista. Aceite técnico NÃO é revisão humana independente (ver OFFICIAL_PRECONDITIONS em final.ts).
 */
import { readFileSync } from "node:fs";
import { memoryCheckpointStore, serializeManifest, signRegistry, type TrustedConfig } from "@aegis/core";
import { keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { fixtureToManifest } from "../ep03-env.ts";
import { sha256Hex } from "./contract.ts";
import type { ReferenceEnv } from "./score.ts";

/** Registros de referência aprovados para o modo final (sha256 dos bytes do fixture). */
export const APPROVED_REFERENCE_REGISTRIES: ReadonlyArray<{ sha256: string; approvalRef: string; mappedManifestSha256: string }> = [
  {
    sha256: "eabc12d7049a7ef1d3c9e3d4304a58bc0baf3b602cb85f12062431d8d471b1a8",
    approvalRef: "AEGIS_V13_REFERENCE_ENVIRONMENT_CANDIDATE_V1_1 (ZIP bfc9f549e7d891cfd20381e2ca2b2057a43cd253544171f136b74a33f5b893f0) · aceite técnico 04/12/2026",
    mappedManifestSha256: "51ec72c51e21ff3e3a0c8e61ff7666cdc51c92975a1bc141c18b282166b84a82",
  },
];

export interface ReferenceEnvInfo extends ReferenceEnv {
  registrySha256: string;
  referenceTimeUtc: string;
  registryVersion: number;
  authority: string;
}

export async function buildReferenceEnv(fixturePath: string, expectedSha256: string, authorityLabel: string): Promise<ReferenceEnvInfo> {
  const bytes = readFileSync(fixturePath);
  const sha = sha256Hex(bytes);
  if (sha !== expectedSha256) throw new Error(`registro de referência com hash ${sha}, esperado ${expectedSha256}`);
  const f = JSON.parse(bytes.toString("utf8")) as Parameters<typeof fixtureToManifest>[0] & { evaluation_clock: string };
  if (Number.isNaN(Date.parse(f.evaluation_clock))) throw new Error("relógio de referência ausente ou inválido");
  const manifest = fixtureToManifest(f);
  const authority = privateKeyToAccount(keccak256(stringToBytes(`aegis-v13-reference-authority:${authorityLabel}`)));
  const approver = privateKeyToAccount(keccak256(stringToBytes(`aegis-v13-reference-approver:${authorityLabel}`)));
  const signed = await signRegistry(serializeManifest(manifest), authority, manifest);
  const config: TrustedConfig = { environment: "local-preview", issuerId: manifest.issuerId, registryAuthority: authority.address, writeApprover: approver.address, minRegistryVersion: 1 };
  const enc = new TextEncoder();
  const now = new Date(f.evaluation_clock);
  return {
    registrySha256: sha,
    referenceTimeUtc: f.evaluation_clock,
    registryVersion: manifest.registryVersion,
    authority: authority.address,
    deps: () => ({ config, now, checkpoints: memoryCheckpointStore(), fetchRegistry: async () => ({ manifestBytes: enc.encode(signed.manifestText), anchorBytes: enc.encode(signed.anchorText) }) }),
  };
}

export function isApprovedRegistry(sha256: string): boolean {
  return APPROVED_REFERENCE_REGISTRIES.some((r) => r.sha256 === sha256);
}
