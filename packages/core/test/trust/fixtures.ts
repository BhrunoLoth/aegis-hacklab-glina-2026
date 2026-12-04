/**
 * Fixtures de teste do registro. Chaves DERIVADAS de rótulos públicos, exclusivas de teste
 * (determinísticas para reprodutibilidade); nunca usadas fora dos testes nem em rede pública.
 */
import { createHash } from "node:crypto";
import { getAddress, keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  type CheckpointStore,
  documentValueHash,
  type Entry,
  type Manifest,
  memoryCheckpointStore,
  noticeEntry,
  type RegistryBytes,
  serializeManifest,
  signRegistry,
  type TrustedConfig,
  type TypedDataSigner,
  urlEntry,
  type VerifyDeps,
  walletEntry,
} from "../../src/index.ts";

const testAccount = (label: string) => privateKeyToAccount(keccak256(stringToBytes(label)));

export const KEYS = {
  registry: testAccount("aegis-test-only:registry-authority"),
  approver: testAccount("aegis-test-only:write-approver"),
  stranger: testAccount("aegis-test-only:unknown-signer"),
};

export const NOW = new Date("2026-12-03T12:00:00Z");

export const CONFIG: TrustedConfig = {
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  registryAuthority: KEYS.registry.address,
  writeApprover: KEYS.approver.address,
  minRegistryVersion: 1,
};

export const URLS = {
  portal: "https://portal.aurora-invest.example/investidor",
  comunicados: "https://aurora-invest.example/comunicados?canal=oficial",
  promoRevogada: "https://promo.aurora-invest.example/campanha",
};

/** Carteira fictícia: endereço derivado de rótulo público (sem dono conhecido). */
export const WALLET = {
  address: getAddress(
    `0x${keccak256(stringToBytes("aegis-test-only:treasury-wallet")).slice(-40)}`,
  ),
  chainId: 11155111,
};

export const NOTICES = {
  assembleia: {
    code: "AUR-7K2M-Q9PX",
    text: "Aurora Investimentos informa: a assembleia de cotistas do fundo Aurora Renda (fictício) será realizada em 15/12/2026, às 10h, exclusivamente pelo aplicativo oficial.\nNão solicitamos senhas, códigos ou transferências por e-mail.",
  },
  prazo: {
    code: "AUR-5NVR-2ZQB",
    text: "Atenção: o prazo para atualização cadastral termina hoje às 23h59. Faça a atualização somente pelo aplicativo oficial.",
  },
  substituido: {
    code: "AUR-3HWD-8T4C",
    text: "Comunicado sobre o horário de atendimento de fim de ano.",
  },
};

/** PDF mínimo fictício e uma cópia com um único byte alterado. */
export const PDF_OFICIAL = new TextEncoder().encode(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n% Informe de rendimentos 2026 (FICTICIO) - valor: 1.234,56\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);
export const PDF_ALTERADO = (() => {
  const b = PDF_OFICIAL.slice();
  const i = new TextDecoder().decode(b).indexOf("1.234,56");
  b[i] = "9".charCodeAt(0);
  return b;
})();

function documentFixture(): Entry {
  const sha256 = createHash("sha256").update(PDF_OFICIAL).digest("hex");
  return {
    entryId: "doc-informe-2026",
    kind: "document",
    label: "Informe de rendimentos 2026",
    status: "ACTIVE",
    validUntil: "2027-06-30T00:00:00Z",
    sha256,
    fileName: "informe-rendimentos-2026-ficticio.pdf",
    sizeBytes: PDF_OFICIAL.byteLength,
    valueHash: documentValueHash(sha256),
  };
}

export function baseManifest(overrides: Partial<Manifest> = {}): Manifest {
  return {
    schema: "aegis.manifest/v1",
    environment: "local-preview",
    issuerId: "aurora-ficticia",
    issuerName: "Aurora Investimentos (fictícia)",
    registryVersion: 3,
    issuedAt: "2026-12-01T00:00:00Z",
    expiresAt: "2026-12-31T00:00:00Z",
    entries: [
      urlEntry({
        entryId: "url-portal",
        url: URLS.portal,
        label: "Portal do investidor",
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
      urlEntry({
        entryId: "url-comunicados",
        url: URLS.comunicados,
        label: "Comunicados oficiais",
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
      urlEntry({
        entryId: "url-promo",
        url: URLS.promoRevogada,
        label: "Campanha promocional",
        status: "REVOKED",
        validUntil: "2027-06-30T00:00:00Z",
        revokedAt: "2026-11-20T00:00:00Z",
        revocationReason: "Campanha encerrada; endereço desativado.",
      }),
      walletEntry({
        entryId: "wallet-tesouraria",
        label: "Carteira de recebimento da tesouraria",
        address: WALLET.address,
        chainId: WALLET.chainId,
        networkName: "Sepolia (rede de teste)",
        uses: ["deposit"],
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
      noticeEntry({
        entryId: "notice-assembleia",
        label: "Convocação de assembleia",
        code: NOTICES.assembleia.code,
        channel: "email",
        title: "Convocação de assembleia de cotistas",
        publishedAt: "2026-12-01T00:00:00Z",
        text: NOTICES.assembleia.text,
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
      noticeEntry({
        entryId: "notice-prazo",
        label: "Prazo de atualização cadastral",
        code: NOTICES.prazo.code,
        channel: "app",
        title: "Prazo de atualização cadastral",
        publishedAt: "2026-12-02T00:00:00Z",
        text: NOTICES.prazo.text,
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
      noticeEntry({
        entryId: "notice-substituido",
        label: "Horário de fim de ano",
        code: NOTICES.substituido.code,
        channel: "sms",
        title: "Horário de atendimento de fim de ano",
        publishedAt: "2026-11-10T00:00:00Z",
        text: NOTICES.substituido.text,
        status: "REVOKED",
        validUntil: "2027-06-30T00:00:00Z",
        revokedAt: "2026-11-25T00:00:00Z",
        revocationReason: "Substituído por novo comunicado.",
      }),
      documentFixture(),
    ],
    ...overrides,
  };
}

const enc = new TextEncoder();

export interface BuildOptions {
  manifest?: Manifest;
  /** Texto do manifesto já serializado (permite JSON não canônico, ex.: chave duplicada). */
  manifestText?: string;
  signer?: TypedDataSigner;
  /** Altera o texto do manifesto DEPOIS da assinatura (adulteração). */
  tamperManifest?: (text: string) => string;
  /** Altera o texto da âncora DEPOIS da assinatura. */
  tamperAnchor?: (text: string) => string;
}

export async function buildRegistry(opts: BuildOptions = {}): Promise<RegistryBytes> {
  const m = opts.manifest ?? baseManifest();
  const text = opts.manifestText ?? serializeManifest(m);
  const signed = await signRegistry(text, opts.signer ?? KEYS.registry, {
    environment: m.environment,
    issuerId: m.issuerId,
    registryVersion: m.registryVersion,
    issuedAt: m.issuedAt,
    expiresAt: m.expiresAt,
  });
  const manifestText = opts.tamperManifest ? opts.tamperManifest(signed.manifestText) : text;
  const anchorText = opts.tamperAnchor ? opts.tamperAnchor(signed.anchorText) : signed.anchorText;
  return { manifestBytes: enc.encode(manifestText), anchorBytes: enc.encode(anchorText) };
}

export function deps(
  bytes: RegistryBytes | (() => Promise<RegistryBytes>),
  extra: { checkpoints?: CheckpointStore; now?: Date; config?: TrustedConfig } = {},
): VerifyDeps & { calls: number } {
  const d = {
    calls: 0,
    config: extra.config ?? CONFIG,
    checkpoints: extra.checkpoints ?? memoryCheckpointStore(),
    now: extra.now ?? NOW,
    fetchRegistry: async () => {
      d.calls++;
      return typeof bytes === "function" ? bytes() : bytes;
    },
  };
  return d;
}
