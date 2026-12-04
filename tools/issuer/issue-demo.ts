/**
 * Emissor segregado do registro de DEMONSTRAÇÃO (cenário fictício e local).
 * - Gera (se ausentes) as chaves de teste em .keys/local-preview (ignorado pelo git).
 * - Publica a raiz de confiança (somente endereços públicos) em apps/web/src/trust-root.json.
 * - Assina o manifesto fictício e grava apps/web/public/registry/{manifest,anchor}.json.
 * - Autoverifica o resultado com o mesmo núcleo usado no navegador antes de gravar.
 * Uso: node tools/issuer/issue-demo.ts [--version N] [--days D]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  documentEntry,
  type Manifest,
  memoryCheckpointStore,
  noticeEntry,
  serializeManifest,
  spenderEntry,
  tokenEntry,
  signRegistry,
  type TrustedConfig,
  urlEntry,
  verifyUrl,
  walletEntry,
} from "@aegis/core";
import { getAddress, keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { REPO_ROOT } from "../lib/repo.ts";
import { ensureKeys, loadKey } from "./keys.ts";
import { buildFictitiousPdf } from "./pdf.ts";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const webDir = join(REPO_ROOT, "apps", "web");
const registryDir = join(webDir, "public", "registry");
const anchorPath = join(registryDir, "anchor.json");

const addresses = ensureKeys();
const trustRoot: TrustedConfig = {
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  registryAuthority: addresses["registry-authority"],
  writeApprover: addresses["write-approver"],
  minRegistryVersion: 1,
};

const previous = existsSync(anchorPath)
  ? (JSON.parse(readFileSync(anchorPath, "utf8")) as { registryVersion: number }).registryVersion
  : 0;
const version = Number(arg("version") ?? previous + 1);
const days = Number(arg("days") ?? 45);
const nowS = Math.floor(Date.now() / 1000);
const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");

// Documento fictício de exemplo e uma cópia com um byte alterado (publicados para teste).
const examplesDir = join(webDir, "public", "examples");
const INFORME = [
  "Aurora Investimentos - EMPRESA FICTICIA (demonstracao AEGIS)",
  "Informe de rendimentos 2026 - documento ficticio",
  "Cotista: Pessoa Ficticia da Silva",
  "Fundo: Aurora Renda (ficticio)",
  "Rendimentos no periodo: R$ 1.234,56",
  "Este documento nao tem valor legal nem financeiro.",
];
const pdfOficial = buildFictitiousPdf(INFORME);
const pdfAlterado = buildFictitiousPdf(INFORME.map((l) => l.replace("1.234,56", "9.234,56")));
mkdirSync(examplesDir, { recursive: true });
writeFileSync(join(examplesDir, "informe-2026-oficial-ficticio.pdf"), pdfOficial);
writeFileSync(join(examplesDir, "informe-2026-alterado-ficticio.pdf"), pdfAlterado);

/** Carteira fictícia derivada de rótulo público (sem dono conhecido). */
const demoWallet = getAddress(
  `0x${keccak256(stringToBytes("aegis-demo:aurora-treasury")).slice(-40)}`,
);
const validUntil = iso(nowS + 365 * 86400);

const manifest: Manifest = {
  schema: "aegis.manifest/v1",
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  issuerName: "Aurora Investimentos (empresa fictícia)",
  registryVersion: version,
  issuedAt: iso(nowS),
  expiresAt: iso(nowS + days * 86400),
  entries: [
    urlEntry({
      entryId: "url-portal",
      url: "https://portal.aurora-invest.example/investidor",
      label: "Portal do investidor",
      status: "ACTIVE",
      validUntil: iso(nowS + 365 * 86400),
    }),
    urlEntry({
      entryId: "url-comunicados",
      url: "https://aurora-invest.example/comunicados?canal=oficial",
      label: "Página de comunicados oficiais",
      status: "ACTIVE",
      validUntil: iso(nowS + 365 * 86400),
    }),
    urlEntry({
      entryId: "url-campanha-2026",
      url: "https://promo.aurora-invest.example/campanha-2026",
      label: "Campanha promocional 2026",
      status: "REVOKED",
      validUntil: iso(nowS + 365 * 86400),
      revokedAt: iso(nowS - 86400),
      revocationReason: "Campanha encerrada; o endereço foi desativado pela empresa.",
    }),
    walletEntry({
      entryId: "wallet-tesouraria",
      label: "Carteira de recebimento da tesouraria",
      address: demoWallet,
      chainId: 11155111,
      networkName: "Sepolia (rede de teste)",
      uses: ["deposit"],
      status: "ACTIVE",
      validUntil,
    }),
    noticeEntry({
      entryId: "notice-assembleia",
      label: "Convocação de assembleia",
      code: "AUR-7K2M-Q9PX",
      channel: "email",
      title: "Convocação de assembleia de cotistas",
      publishedAt: iso(nowS),
      text: "Aurora Investimentos informa: a assembleia de cotistas do fundo Aurora Renda (fictício) será realizada em 15/12/2026, às 10h, exclusivamente pelo aplicativo oficial.\nNão solicitamos senhas, códigos ou transferências por e-mail.",
      status: "ACTIVE",
      validUntil,
    }),
    noticeEntry({
      entryId: "notice-prazo",
      label: "Prazo de atualização cadastral",
      code: "AUR-5NVR-2ZQB",
      channel: "app",
      title: "Prazo de atualização cadastral",
      publishedAt: iso(nowS),
      text: "Atenção: o prazo para atualização cadastral termina hoje às 23h59. Faça a atualização somente pelo aplicativo oficial.",
      status: "ACTIVE",
      validUntil,
    }),
    noticeEntry({
      entryId: "notice-horario",
      label: "Horário de atendimento de fim de ano",
      code: "AUR-3HWD-8T4C",
      channel: "sms",
      title: "Horário de atendimento de fim de ano",
      publishedAt: iso(nowS - 7 * 86400),
      text: "Nosso atendimento funcionará em horário reduzido entre 24/12 e 02/01.",
      status: "REVOKED",
      validUntil,
      revokedAt: iso(nowS - 86400),
      revocationReason: "Substituído por um novo comunicado com horários corrigidos.",
    }),
    // Metadados confiáveis para o Transaction Guard (EP-03): token e contrato de custódia fictícios.
    tokenEntry({
      entryId: "token-abrl",
      address: getAddress(`0x${keccak256(stringToBytes("aegis-demo:abrl-token")).slice(-40)}`),
      chainId: 11155111,
      symbol: "aBRL",
      name: "Aurora Real Digital (fictício)",
      decimals: 6,
      label: "Token aBRL (fictício)",
      status: "ACTIVE",
      validUntil,
    }),
    spenderEntry({
      entryId: "spender-custodia",
      address: getAddress(`0x${keccak256(stringToBytes("aegis-demo:custody-spender")).slice(-40)}`),
      chainId: 11155111,
      allowanceCeilings: { "token-abrl": "10000000000" },
      label: "Contrato de custódia Aurora (fictício)",
      status: "ACTIVE",
      validUntil,
    }),
    await documentEntry({
      entryId: "doc-informe-2026",
      label: "Informe de rendimentos 2026",
      bytes: pdfOficial,
      fileName: "informe-2026-oficial-ficticio.pdf",
      status: "ACTIVE",
      validUntil,
    }),
  ],
};

const signer = privateKeyToAccount(loadKey("registry-authority"));
const signed = await signRegistry(serializeManifest(manifest), signer, manifest);

// Autoverificação com o núcleo antes de publicar.
const enc = new TextEncoder();
const check = await verifyUrl("https://portal.aurora-invest.example/investidor", {
  config: trustRoot,
  checkpoints: memoryCheckpointStore(),
  fetchRegistry: async () => ({
    manifestBytes: enc.encode(signed.manifestText),
    anchorBytes: enc.encode(signed.anchorText),
  }),
});
if (check.state !== "RECOGNIZED") throw new Error(`autoverificação falhou: ${check.state}`);

mkdirSync(registryDir, { recursive: true });
writeFileSync(join(registryDir, "manifest.json"), signed.manifestText);
writeFileSync(anchorPath, signed.anchorText);
writeFileSync(join(webDir, "src", "trust-root.json"), `${JSON.stringify(trustRoot, null, 2)}\n`);
console.log(`carteira fictícia: ${demoWallet} (Sepolia, chainId 11155111)`);
console.log(`registro v${version} emitido; válido até ${manifest.expiresAt}`);
console.log(`autoridade de registro: ${trustRoot.registryAuthority}`);
console.log(`aprovador (nunca aceito para registro): ${trustRoot.writeApprover}`);
