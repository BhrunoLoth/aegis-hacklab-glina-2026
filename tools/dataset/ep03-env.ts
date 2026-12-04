/**
 * Ambiente de teste SEPARADO para o dataset ep03-v1.0 (não toca na demo Aurora).
 * Converte o registry_fixture.json (mundo de referência, NÃO assinado) num manifesto assinado
 * pelo núcleo existente (signRegistry), com autoridades de TESTE próprias, relógio injetável e
 * checkpoint isolado. Os controles criptográficos, temporais, de rede e de rollback são os de
 * produção. Mapeamentos de campos do fixture estão documentados em datasets/ep03-v1.0/ADAPTADOR.md.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Entry,
  type Manifest,
  memoryCheckpointStore,
  noticeEntry,
  serializeManifest,
  signRegistry,
  spenderEntry,
  tokenEntry,
  type TrustedConfig,
  urlEntry,
  type VerifyDeps,
  walletEntry,
} from "@aegis/core";
import { keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { REPO_ROOT } from "../lib/repo.ts";

export const DATASET_DIR = join(REPO_ROOT, "datasets", "ep03-v1.0");
const account = (label: string) => privateKeyToAccount(keccak256(stringToBytes(label)));
/** Autoridades exclusivas deste ambiente de teste (derivadas de rótulos públicos). */
export const EP03_KEYS = {
  registry: account("aegis-ep03-dataset-test-only:registry-authority"),
  approver: account("aegis-ep03-dataset-test-only:write-approver"),
};

interface Fixture {
  issuer: { issuerId: string; displayName: string };
  registryVersion: number;
  issuedAt: string;
  expiresAt: string;
  evaluation_clock: string;
  urls: Array<{ entryId: string; url: string; status: "ACTIVE" | "REVOKED"; validUntil?: string; revocationReason?: string }>;
  wallets: Array<{ entryId: string; address: string; chainId: number; role: string; status: "ACTIVE" | "REVOKED"; validUntil?: string; revocationReason?: string }>;
  spenders: Array<{ entryId: string; address: string; chainId: number; role: string; status: "ACTIVE" | "REVOKED"; allowanceCeiling: Record<string, string> }>;
  tokens: Array<{ entryId: string; address: string; chainId: number; symbol: string; name: string; decimals: number }>;
  communiques: Array<{ entryId: string; code: string; status: "ACTIVE" | "REVOKED"; validUntil: string; channel: string; text: string; revocationReason?: string }>;
}

export function loadFixture(): Fixture {
  return JSON.parse(readFileSync(join(DATASET_DIR, "dev", "registry_fixture.json"), "utf8")) as Fixture;
}

const id = (s: string) => s.toLowerCase();

/** Mapeamento fixture → manifesto (ver ADAPTADOR.md). */
export function fixtureToManifest(f: Fixture): Manifest {
  const revoked = (status: string, reason?: string) =>
    status === "REVOKED" ? { revokedAt: f.issuedAt, revocationReason: reason ?? "Revogado pela empresa." } : {};
  const entries: Entry[] = [
    ...f.urls.map((u) =>
      urlEntry({
        entryId: id(u.entryId),
        url: u.url,
        label: `Link oficial ${u.entryId}`,
        status: u.status,
        validUntil: u.validUntil ?? f.expiresAt,
        ...revoked(u.status, u.revocationReason),
      }),
    ),
    ...f.wallets.map((w) =>
      walletEntry({
        entryId: id(w.entryId),
        address: w.address,
        chainId: w.chainId,
        networkName: w.chainId === 11155111 ? "Sepolia (rede de teste)" : `chainId ${w.chainId}`,
        uses: ["deposit"],
        label: w.role,
        status: w.status,
        validUntil: w.validUntil ?? f.expiresAt,
        ...revoked(w.status, w.revocationReason),
      }),
    ),
    ...f.tokens.map((t) =>
      tokenEntry({
        entryId: id(t.entryId),
        address: t.address,
        chainId: t.chainId,
        symbol: t.symbol,
        name: t.name,
        decimals: t.decimals,
        label: `${t.symbol} — ${t.name}`,
        status: "ACTIVE",
        validUntil: f.expiresAt,
      }),
    ),
    ...f.spenders.map((s) =>
      spenderEntry({
        entryId: id(s.entryId),
        address: s.address,
        chainId: s.chainId,
        allowanceCeilings: Object.fromEntries(Object.entries(s.allowanceCeiling).map(([k, v]) => [id(k), v])),
        label: s.role,
        status: s.status,
        validUntil: f.expiresAt,
      }),
    ),
    ...f.communiques.map((c) =>
      noticeEntry({
        entryId: id(c.entryId),
        code: c.code,
        channel: c.channel === "sms" ? "sms" : "email",
        title: `Comunicado ${c.entryId}`,
        publishedAt: f.issuedAt,
        text: c.text,
        label: `Comunicado ${c.entryId}`,
        status: c.status,
        validUntil: c.validUntil,
        ...revoked(c.status, c.revocationReason),
      }),
    ),
  ];
  return {
    schema: "aegis.manifest/v1",
    environment: "local-preview",
    issuerId: f.issuer.issuerId,
    issuerName: f.issuer.displayName,
    registryVersion: f.registryVersion,
    issuedAt: f.issuedAt,
    expiresAt: f.expiresAt,
    entries,
  };
}

export interface Ep03Env {
  config: TrustedConfig;
  manifest: Manifest;
  manifestText: string;
  anchorText: string;
  now: Date;
  /** Dependências novas a cada chamada (checkpoint isolado por consulta). */
  deps: () => VerifyDeps;
}

export async function buildEp03Env(): Promise<Ep03Env> {
  const f = loadFixture();
  const manifest = fixtureToManifest(f);
  const signed = await signRegistry(serializeManifest(manifest), EP03_KEYS.registry, manifest);
  const config: TrustedConfig = {
    environment: "local-preview",
    issuerId: manifest.issuerId,
    registryAuthority: EP03_KEYS.registry.address,
    writeApprover: EP03_KEYS.approver.address,
    minRegistryVersion: 1,
  };
  const enc = new TextEncoder();
  const now = new Date(f.evaluation_clock);
  return {
    config,
    manifest,
    manifestText: signed.manifestText,
    anchorText: signed.anchorText,
    now,
    deps: () => ({
      config,
      now,
      checkpoints: memoryCheckpointStore(),
      fetchRegistry: async () => ({ manifestBytes: enc.encode(signed.manifestText), anchorBytes: enc.encode(signed.anchorText) }),
    }),
  };
}
