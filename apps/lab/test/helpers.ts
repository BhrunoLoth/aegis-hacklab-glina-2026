/**
 * Utilitários de teste do laboratório: sobe a variante pedida em 127.0.0.1, com diretório
 * temporário descartável e dados/credenciais FICTÍCIOS gerados para o teste.
 * As chaves de teste são derivadas de rótulos públicos (sem valor fora dos testes).
 */
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type DraftChange,
  draftDigest,
  type Manifest,
  serializeManifest,
  urlEntry,
  walletEntry,
  WRITE_AUDIENCE,
  WRITE_PURPOSE,
  type WriteAuthorization,
  writeAuthorizationTypedData,
} from "@aegis/core";
import { keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Variant } from "../src/types.ts";
import { type RunningLab, startLab } from "../src/server.ts";

export const testAccount = (label: string) => privateKeyToAccount(keccak256(stringToBytes(label)));
export const KEYS = {
  approver: testAccount("aegis-lab-test-only:write-approver"),
  registry: testAccount("aegis-lab-test-only:registry-authority"),
  attacker: testAccount("aegis-lab-test-only:attacker"),
};

/** Senhas fictícias geradas por execução de teste. */
export const PASSWORDS = {
  ana: `ana-${randomBytes(8).toString("hex")}`,
  bruno: `bruno-${randomBytes(8).toString("hex")}`,
  carla: `carla-${randomBytes(8).toString("hex")}`,
  diego: `diego-${randomBytes(8).toString("hex")}`,
  eva: `eva-${randomBytes(8).toString("hex")}`,
};

export const USERS = [
  { username: "ana.editora", role: "editor" as const, password: PASSWORDS.ana },
  { username: "bruno.aprovador", role: "approver" as const, password: PASSWORDS.bruno },
  { username: "carla.admin", role: "admin" as const, password: PASSWORDS.carla },
  { username: "diego.cliente", role: "client" as const, password: PASSWORDS.diego },
  { username: "eva.cliente", role: "client" as const, password: PASSWORDS.eva },
];

export const BASE_MANIFEST: Manifest = {
  schema: "aegis.manifest/v1",
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  issuerName: "Aurora Investimentos (empresa fictícia)",
  registryVersion: 3,
  issuedAt: "2026-12-01T00:00:00Z",
  expiresAt: "2026-12-31T00:00:00Z",
  entries: [
    urlEntry({
      entryId: "url-portal",
      url: "https://portal.aurora-invest.example/investidor",
      label: "Portal do investidor",
      status: "ACTIVE",
      validUntil: "2027-06-30T00:00:00Z",
    }),
  ],
};
void serializeManifest;

/** Relógio controlável (ms). Começa em 03/12/2026 12:00 UTC. */
export function clock(start = Date.parse("2026-12-03T12:00:00Z")) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

export interface TestLab extends RunningLab {
  tmp: string;
  clock: ReturnType<typeof clock>;
  dispose: () => Promise<void>;
}

/** Custo de scrypt reduzido SÓ para acelerar testes (N=2^12); o padrão de produção é 2^17. */
export const TEST_KDF_N = 2 ** 12;

export async function launch(variant: Variant, extra: { secret?: string | null } = {}): Promise<TestLab> {
  const tmp = mkdtempSync(join(tmpdir(), `aegis-lab-${variant}-`));
  const c = clock();
  let manifest = BASE_MANIFEST;
  const lab = await startLab({
    variant,
    dataDir: join(tmp, "data"),
    approverAddress: KEYS.approver.address,
    registryAuthority: KEYS.registry.address,
    currentManifest: () => manifest,
    users: USERS,
    now: c.now,
    kdfN: TEST_KDF_N,
    ...(extra.secret === null ? {} : { secret: extra.secret ?? randomBytes(32).toString("hex") }),
  });
  void (manifest = BASE_MANIFEST);
  return {
    ...lab,
    tmp,
    clock: c,
    dispose: async () => {
      await lab.close();
      rmSync(tmp, { recursive: true, force: true });
    },
  };
}

export interface Resp {
  status: number;
  body: Record<string, unknown>;
  headers: Headers;
}

export async function req(
  lab: { url: string },
  method: string,
  path: string,
  opts: { cookie?: string; json?: unknown; raw?: Uint8Array; headers?: Record<string, string> } = {},
): Promise<Resp> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.cookie) headers.cookie = opts.cookie;
  let body: string | Uint8Array | undefined;
  if (opts.json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.json);
  } else if (opts.raw) {
    headers["content-type"] = headers["content-type"] ?? "application/pdf";
    body = opts.raw;
  }
  const res = await fetch(`${lab.url}${path}`, { method, headers, ...(body ? { body: body as never } : {}) });
  const text = await res.text();
  let parsed: Record<string, unknown>;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed, headers: res.headers };
}

export async function login(lab: { url: string }, username: string, password: string): Promise<string> {
  const r = await fetch(`${lab.url}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (r.status !== 200) throw new Error(`login falhou: ${r.status}`);
  const set = r.headers.get("set-cookie") ?? "";
  return set.split(";")[0] as string;
}

export const ATTACKER_WALLET = "0x000000000000000000000000000000000000dEaD";

export function walletChange(address: string = "0x8bdC9984149A40e4F387ABec7f49b9F5101dfAF0"): DraftChange {
  return {
    issuerId: "aurora-ficticia",
    baseVersion: 3,
    operations: [
      {
        op: "ADD",
        entry: walletEntry({
          entryId: "wallet-deposito",
          label: "Carteira de depósito",
          address,
          chainId: 11155111,
          networkName: "Sepolia (rede de teste)",
          uses: ["deposit"],
          status: "ACTIVE",
          validUntil: "2027-06-30T00:00:00Z",
        }),
      },
    ],
  };
}

export async function signAuthorization(
  signer: { signTypedData: (a: never) => Promise<`0x${string}`> },
  fields: { draftId: string; change: DraftChange; editorId?: string; approverId?: string; nowS: number; authId?: string; digest?: string },
): Promise<{ authorization: WriteAuthorization; signature: `0x${string}` }> {
  const authorization: WriteAuthorization = {
    authId: fields.authId ?? keccak256(randomBytes(32)),
    audience: WRITE_AUDIENCE,
    purpose: WRITE_PURPOSE,
    issuerId: fields.change.issuerId,
    draftId: fields.draftId,
    draftDigest: fields.digest ?? draftDigest(fields.change),
    baseVersion: fields.change.baseVersion,
    targetVersion: fields.change.baseVersion + 1,
    editorId: fields.editorId ?? "ana.editora",
    approverId: fields.approverId ?? "bruno.aprovador",
    notBefore: fields.nowS - 5,
    expiresAt: fields.nowS + 600,
  };
  const signature = await signer.signTypedData(writeAuthorizationTypedData(authorization) as never);
  return { authorization, signature };
}

/** PDF fictício mínimo para upload (bytes; o laboratório não interpreta o conteúdo). */
export const PDF = new TextEncoder().encode("%PDF-1.4\n% documento ficticio de teste\n%%EOF\n");
