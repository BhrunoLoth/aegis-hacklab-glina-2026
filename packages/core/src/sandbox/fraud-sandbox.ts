/**
 * Sandbox criptográfico da "Anatomia de uma fraude" (Excellence, EP-03.x).
 *
 * - Autoridade de DEMONSTRAÇÃO segregada da raiz de confiança do produto: duas chaves descartáveis
 *   (registro e aprovador) geradas nesta sessão, mantidas apenas em memória dentro deste fechamento.
 *   Nenhuma chave privada é exposta, retornada, persistida ou transmitida.
 * - Usa o núcleo REAL: signRegistry, verify, verifyWriteAuthorization, applyDraft, assess, analyzeErc20.
 * - NÃO é publicação institucional, NÃO é ancoragem em blockchain e NÃO executa EVM.
 * - Não comprova resistência ao comprometimento do próprio verificador, do host ou das chaves.
 * Não faz parte das regras congeladas (rules-v1.1); só as consome.
 */
import { type Address, keccak256, stringToBytes, toHex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { type DraftChange, draftDigest, applyDraft, describeDraft, verifyWriteAuthorization, type WriteAuthorization, writeAuthorizationTypedData, WRITE_AUDIENCE, WRITE_PURPOSE } from "../authz/write-authorization.ts";
import { type AssessInput, assess, type Synthesis } from "../heuristics/synthesis.ts";
import { noticeEntry, serializeManifest, signRegistry, spenderEntry, tokenEntry, urlEntry, walletEntry } from "../trust/issue.ts";
import type { Manifest } from "../trust/schema.ts";
import { type CheckpointStore, memoryCheckpointStore, type TrustedConfig, type VerificationResult, type VerifyDeps, verify } from "../trust/verify.ts";

export const SANDBOX_ISSUER = "aurora-sandbox";
export const SANDBOX_LABEL = "Autoridade de demonstração gerada nesta sessão (descartável)";
export const SANDBOX_CHAIN = 11155111;
export const SANDBOX_NOTICE_CODE = "AUR-4HQZ-9MWT";

const derive = (label: string) => `0x${keccak256(stringToBytes(`aegis-sandbox:${label}`)).slice(-40)}` as Address;
/** Endereço que IMITA outro: mesmos 6 primeiros e 4 últimos dígitos hex, miolo diferente. */
export function imitate(address: string): Address {
  const a = address.toLowerCase();
  const mid = a.slice(8, -4).replace(/./g, (c) => (c === "e" ? "f" : "e"));
  return `${a.slice(0, 8)}${mid}${a.slice(-4)}` as Address;
}

export const SANDBOX_ADDRESSES = {
  officialWallet: derive("official-wallet"),
  /** Controle C: segunda carteira oficial (resgates), que a revogação NÃO atinge. */
  payoutWallet: derive("payout-wallet"),
  token: derive("token-abrl"),
  custody: derive("custody"),
  investor: derive("investor"),
} as const;
export const IMITATOR_WALLET = imitate(SANDBOX_ADDRESSES.officialWallet);

export const OFFICIAL_NOTICE_TEXT = `Aurora Investimentos (empresa fictícia): aportes em aBRL devem ser enviados somente para a carteira ${SANDBOX_ADDRESSES.officialWallet} na rede Sepolia. Confira sempre no verificador AEGIS.`;
export const BAIT_TEXT = `Aurora Investimentos (empresa fictícia): aportes em aBRL devem ser enviados somente para a carteira ${IMITATOR_WALLET} na rede Sepolia. Prazo: hoje, até as 18h. Para liberar o bônus de fim de ano, assine a autorização em https://aurora-bonus.example/assinar.`;

export interface SignedRegistry {
  version: number;
  manifestText: string;
  anchorText: string;
  manifest: Manifest;
}

export interface SandboxPublic {
  label: string;
  issuerId: string;
  registryAuthority: Address;
  approver: Address;
  config: TrustedConfig;
}

export interface ApprovalResult {
  draftSummary: ReturnType<typeof describeDraft>;
  authorization: WriteAuthorization;
  digest: `0x${string}`;
  verification: Awaited<ReturnType<typeof verifyWriteAuthorization>>;
}

/** Inverte um caractere hexadecimal do endereço oficial no texto do manifesto (JSON continua válido). */
export function tamperOneByte(manifestText: string): string {
  const target = SANDBOX_ADDRESSES.officialWallet.slice(2, 42);
  const i = manifestText.toLowerCase().indexOf(target.toLowerCase());
  if (i < 0) throw new Error("alvo da adulteração ausente");
  const pos = i + 10;
  const c = manifestText[pos] as string;
  const flipped = c === "0" ? "1" : c.toLowerCase() === "a" ? "b" : "0";
  return `${manifestText.slice(0, pos)}${flipped}${manifestText.slice(pos + 1)}`;
}

const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
const randomBytes32 = (): `0x${string}` => {
  const b = new Uint8Array(32);
  globalThis.crypto.getRandomValues(b);
  return toHex(b);
};

/**
 * Cria uma sessão de sandbox. As chaves privadas existem só aqui dentro.
 * `nowSeconds` é injetável para testes determinísticos.
 */
export async function createFraudSandbox(opts: { nowSeconds?: number } = {}) {
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
  const registryKey = privateKeyToAccount(generatePrivateKey());
  const approverKey = privateKeyToAccount(generatePrivateKey());

  const config: TrustedConfig = {
    environment: "local-preview",
    issuerId: SANDBOX_ISSUER,
    registryAuthority: registryKey.address,
    writeApprover: approverKey.address,
    minRegistryVersion: 1,
  };
  const checkpoints: CheckpointStore = memoryCheckpointStore();
  const window = (v: number) => ({ issuedAt: iso(now - 120 + v), expiresAt: iso(now + 86_400) });
  const common = { status: "ACTIVE" as const, validUntil: iso(now + 30 * 86_400) };

  const v1: Manifest = {
    schema: "aegis.manifest/v1",
    environment: "local-preview",
    issuerId: SANDBOX_ISSUER,
    issuerName: "Aurora Investimentos (empresa fictícia · sandbox)",
    registryVersion: 1,
    ...window(0),
    entries: [
      urlEntry({ entryId: "portal", url: "https://portal.aurora-invest.example/", label: "Portal oficial", ...common }),
      walletEntry({ entryId: "wallet-aportes", address: SANDBOX_ADDRESSES.officialWallet, chainId: SANDBOX_CHAIN, networkName: "Sepolia (rede de teste)", uses: ["deposit"], label: "Carteira oficial de aportes", ...common }),
      walletEntry({ entryId: "wallet-resgates", address: SANDBOX_ADDRESSES.payoutWallet, chainId: SANDBOX_CHAIN, networkName: "Sepolia (rede de teste)", uses: ["payout"], label: "Carteira oficial de resgates", ...common }),
      tokenEntry({ entryId: "token-abrl", address: SANDBOX_ADDRESSES.token, chainId: SANDBOX_CHAIN, symbol: "aBRL", name: "Aurora Real Digital (fictício)", decimals: 6, label: "aBRL", ...common }),
      spenderEntry({ entryId: "custodia", address: SANDBOX_ADDRESSES.custody, chainId: SANDBOX_CHAIN, allowanceCeilings: { "token-abrl": "10000000000" }, label: "Custódia Aurora", ...common }),
      noticeEntry({ entryId: "comunicado-aportes", code: SANDBOX_NOTICE_CODE, channel: "email", title: "Carteira oficial de aportes", publishedAt: iso(now - 3600), text: OFFICIAL_NOTICE_TEXT, label: "Comunicado de aportes", ...common }),
    ],
  };

  async function sign(m: Manifest): Promise<SignedRegistry> {
    const text = serializeManifest(m);
    const s = await signRegistry(text, registryKey, m);
    return { version: m.registryVersion, manifestText: s.manifestText, anchorText: s.anchorText, manifest: m };
  }

  const enc = new TextEncoder();
  const depsFor = (reg: { manifestText: string; anchorText: string }, store: CheckpointStore = checkpoints): VerifyDeps => ({
    config,
    checkpoints: store,
    now: new Date(now * 1000),
    fetchRegistry: async () => ({ manifestBytes: enc.encode(reg.manifestText), anchorBytes: enc.encode(reg.anchorText) }),
  });

  let current = await sign(v1);
  const history: SignedRegistry[] = [current];

  return {
    /** Dados públicos apenas (endereços, configuração). Nunca contém chave privada. */
    public: { label: SANDBOX_LABEL, issuerId: SANDBOX_ISSUER, registryAuthority: registryKey.address, approver: approverKey.address, config } satisfies SandboxPublic,
    nowSeconds: now,
    current: () => current,
    history: () => [...history],

    /** Verificação real no registro do sandbox (checkpoint compartilhado da sessão, para detectar rollback). */
    verifyIn: (subject: Parameters<typeof verify>[0], reg: SignedRegistry = current): Promise<VerificationResult> => verify(subject, depsFor(reg)),
    /** Mesma verificação, mas com checkpoint isolado (não altera o estado da sessão). */
    verifyIsolated: (subject: Parameters<typeof verify>[0], reg: { manifestText: string; anchorText: string }): Promise<VerificationResult> =>
      verify(subject, depsFor(reg, memoryCheckpointStore())),
    assessIn: (input: AssessInput, reg: SignedRegistry = current): Promise<Synthesis> => assess(input, depsFor(reg, memoryCheckpointStore())),

    /** Rascunho de resposta ao incidente: revoga a carteira oficial comprometida e publica um alerta. */
    incidentDraft(): DraftChange {
      return {
        issuerId: SANDBOX_ISSUER,
        baseVersion: current.version,
        operations: [
          { op: "REVOKE", entryId: "wallet-aportes", reason: "Chave da carteira oficial comprometida (exercício fictício)." },
        ],
      };
    },

    /**
     * O aprovador assina (EIP-712) a autorização do rascunho e o emissor a verifica de forma independente.
     * `signWith: "registry"` simula a tentativa de aprovar com a chave do REGISTRO (deve ser recusada).
     */
    async approve(change: DraftChange, o: { signWith?: "approver" | "registry"; tamperDraftAfterSigning?: boolean } = {}): Promise<ApprovalResult & { signature: `0x${string}` }> {
      const authorization: WriteAuthorization = {
        authId: randomBytes32(),
        audience: WRITE_AUDIENCE,
        purpose: WRITE_PURPOSE,
        issuerId: SANDBOX_ISSUER,
        draftId: "rascunho-incidente",
        draftDigest: draftDigest(change),
        baseVersion: change.baseVersion,
        targetVersion: change.baseVersion + 1,
        editorId: "editora.demo",
        approverId: "aprovador.demo",
        notBefore: now - 30,
        expiresAt: now + 600,
      };
      const signer = o.signWith === "registry" ? registryKey : approverKey;
      const signature = await signer.signTypedData(writeAuthorizationTypedData(authorization));
      const stored: DraftChange = o.tamperDraftAfterSigning
        ? { ...change, operations: [...change.operations, { op: "REVOKE", entryId: "custodia", reason: "Inserido depois da aprovação." }] }
        : change;
      const verification = await verifyWriteAuthorization({
        auth: authorization,
        signature,
        draft: { draftId: "rascunho-incidente", editorId: "editora.demo", change: stored },
        expectedApprover: approverKey.address,
        forbiddenSigners: [registryKey.address],
        approverId: "aprovador.demo",
        nowSeconds: now,
      });
      return { draftSummary: describeDraft(stored, current.manifest), authorization, digest: draftDigest(stored), verification, signature };
    },

    /** Publica (no sandbox) a nova versão: só com autorização verificada. Retorna o registro assinado. */
    async publish(change: DraftChange, approval: ApprovalResult): Promise<SignedRegistry> {
      if (!approval.verification.ok) throw new Error("publicação recusada: autorização não verificada");
      if (approval.digest !== draftDigest(change)) throw new Error("publicação recusada: rascunho difere do aprovado");
      const next = applyDraft(current.manifest, change, window(1));
      current = await sign(next);
      history.push(current);
      return current;
    },
  };
}

export type FraudSandbox = Awaited<ReturnType<typeof createFraudSandbox>>;
