/**
 * Verificação contra o registro institucional assinado (spec §5–§6) para quatro tipos de
 * entrada: link (URL), carteira (endereço + rede), código/mensagem de comunicado e documento PDF.
 * Ordem: entrada → disponibilidade → limites → âncora/assinatura/autoridade → hash →
 * manifesto → coerência → relógio → versão/rollback → revogação → frescor → correspondência.
 * Falha fechada: qualquer exceção inesperada vira INVALID ou INCONCLUSIVE, nunca RECOGNIZED.
 */
import {
  type Address,
  getAddress,
  isAddressEqual,
  keccak256,
  recoverTypedDataAddress,
  stringToBytes,
} from "viem";
import type { VerificationState } from "../index.ts";
import { anchorTypedData } from "./eip712.ts";
import { LIMITS } from "./limits.ts";
import {
  type Anchor,
  AnchorSchema,
  type Entry,
  type Manifest,
  ManifestSchema,
  type NoticeEntry,
} from "./schema.ts";
import { parseStrictJson } from "./strict-json.ts";
import {
  CODE_IN_TEXT,
  CODE_REGEX,
  diffText,
  presentationEquivalent,
  documentValueHash,
  isPdf,
  MAX_DOCUMENT_BYTES,
  normalizeCode,
  normalizeText,
  normalizeWallet,
  noticeValueHash,
  sha256Hex,
  spenderValueHash,
  tokenValueHash,
  type TextDiff,
  textHash,
  WALLET_REJECTION_TEXT,
  walletValueHash,
} from "./subjects.ts";
import { normalizeUrl, URL_REJECTION_TEXT } from "./url.ts";

export interface TrustedConfig {
  /** Ambiente fixado na distribuição do verificador. */
  environment: "local-preview";
  issuerId: string;
  /** Raiz de confiança: única chave aceita para assinar o registro. */
  registryAuthority: Address;
  /** Chave de autorização de escrita/financeira: conhecida e SEMPRE recusada para registro. */
  writeApprover: Address;
  /** Menor versão aceitável (checkpoint fixado na distribuição). */
  minRegistryVersion: number;
}

export interface Checkpoint {
  version: number;
  hash: string;
}

/** Maior versão autenticada já vista por este verificador (proteção contra rollback). */
export interface CheckpointStore {
  get(): Checkpoint | null;
  record(cp: Checkpoint): void;
}

export interface RegistryBytes {
  manifestBytes: Uint8Array;
  anchorBytes: Uint8Array;
}

export interface VerifyDeps {
  config: TrustedConfig;
  /** Busca somente os arquivos do registro na origem do verificador — nunca o conteúdo informado. */
  fetchRegistry: () => Promise<RegistryBytes>;
  checkpoints: CheckpointStore;
  now?: Date;
}

export type SubjectKind = "url" | "wallet" | "notice" | "document";

export type Subject =
  | { kind: "url"; value: string }
  | { kind: "wallet"; address: string; chainId?: number; use?: WalletUse }
  | { kind: "notice"; code?: string; text?: string }
  | { kind: "document"; bytes: Uint8Array; fileName?: string };

/** Contexto de uso da carteira declarado pelo investidor (validado junto com endereço e rede). */
export type WalletUse = "deposit" | "payout" | "approval";

export const WALLET_USE_TEXT: Record<WalletUse, string> = {
  deposit: "enviar um aporte ou pagamento para esta carteira",
  payout: "conferir a origem de um valor recebido desta carteira",
  approval: "autorizar esta carteira ou contrato a movimentar meus tokens",
};

/**
 * Dimensões independentes do resultado (não confundir assinatura válida com atualidade):
 * - authenticity: assinatura da autoridade fixada e integridade dos bytes do manifesto;
 * - validity: janela de validade declarada no próprio registro assinado;
 * - freshness: confirmação de que esta é a versão mais recente — NUNCA confirmada no cenário
 *   local (não há fonte externa, como âncora em testnet);
 * - rollback: checkpoint local só detecta retorno a versões anteriores às já vistas NESTE
 *   navegador; não protege o primeiro acesso nem sobrevive à limpeza do armazenamento.
 */
export interface VerificationChecks {
  authenticity: "VALID" | "INVALID" | "NOT_CHECKED";
  validity: "WITHIN" | "EXPIRED" | "INVALID" | "NOT_CHECKED";
  freshness: "NOT_CONFIRMED_LOCAL" | "NOT_CHECKED";
  rollback: "NO_REGRESSION_DETECTED" | "REGRESSION_DETECTED" | "NOT_CHECKED";
}

export interface RegistryInfo {
  issuerId: string;
  issuerName: string;
  registryVersion: number;
  issuedAt: string;
  expiresAt: string;
  manifestHash: string;
}

export interface VerificationResult {
  state: VerificationState;
  subject: SubjectKind;
  title: string;
  reasons: string[];
  guidance: string;
  scenario: "local-preview";
  checkedAt: string;
  /** Forma canônica do que foi conferido (URL, CAIP-10, código ou SHA-256). */
  canonical?: string;
  registry?: RegistryInfo;
  entry?: {
    entryId: string;
    label: string;
    validUntil: string;
    revokedAt?: string;
    detail?: string;
  };
  /**
   * Comunicado oficial autenticado (consulta por código ou texto). `messageMatch` separa a
   * EXISTÊNCIA do comunicado oficial da CORRESPONDÊNCIA com a mensagem recebida.
   */
  notice?: {
    code: string;
    title: string;
    channel: string;
    publishedAt: string;
    text: string;
    /** NORMALIZED_EQUAL (rules-v1.1): difere só em espaços/quebras de linha (presentationEquivalent). */
    messageMatch: "NOT_PROVIDED" | "EQUAL" | "NORMALIZED_EQUAL" | "DIFFERENT";
  };
  checks: VerificationChecks;
  /** Divergência entre o texto recebido e o oficial (quando houver texto recebido). */
  diff?: TextDiff;
}

const TITLES: Record<VerificationState, string> = {
  RECOGNIZED: "Confere com o registro oficial",
  UNRECOGNIZED: "Não reconhecido neste registro; confirme pelo canal oficial.",
  REVOKED: "Cancelado pela empresa.",
  INVALID: "Registro inválido.",
  STALE: "Registro pode estar desatualizado.",
  INCONCLUSIVE: "Não foi possível conferir.",
};

const NO_ACTION_CHANNEL =
  "procure a empresa por um canal que você já conhece, como o aplicativo oficial ou o telefone do seu contrato";

const GUIDANCE: Record<SubjectKind, Partial<Record<VerificationState, string>>> = {
  url: {
    RECOGNIZED:
      "Confirma a origem registrada deste endereço exato, não que o investimento seja seguro. Mensagens recebidas por este canal não ficam automaticamente autenticadas: confira valores e pedidos, e nunca informe senha ou frase de recuperação.",
    UNRECOGNIZED: `Não informe dados nem faça pagamentos por este endereço; ${NO_ACTION_CHANNEL}.`,
    REVOKED: `A empresa registrou e depois cancelou este endereço. Não o use; ${NO_ACTION_CHANNEL}.`,
  },
  wallet: {
    RECOGNIZED:
      "Esta carteira está no registro da empresa para esta rede. Isso confirma a origem registrada, não que a operação seja adequada: confira valor e finalidade, pois transferências em blockchain normalmente não podem ser desfeitas.",
    UNRECOGNIZED: `Não envie valores para esta carteira; ${NO_ACTION_CHANNEL}. O mesmo endereço em outra rede não é equivalente.`,
    REVOKED: `A empresa cancelou esta carteira. Não envie valores; ${NO_ACTION_CHANNEL}.`,
  },
  notice: {
    RECOGNIZED:
      "O conteúdo confere com o comunicado oficial publicado. Isso confirma o texto, não que você deva agir com pressa: siga apenas as instruções do comunicado, pelo canal oficial, e nunca informe senha ou frase de recuperação.",
    UNRECOGNIZED: `Não siga as instruções desta mensagem; ${NO_ACTION_CHANNEL}.`,
    REVOKED: `A empresa cancelou este comunicado. Não siga as instruções dele; ${NO_ACTION_CHANNEL}.`,
  },
  document: {
    RECOGNIZED:
      "Os bytes do arquivo são idênticos ao documento registrado. Isso não comprova que o arquivo seja seguro de abrir em outros programas nem que o investimento seja adequado.",
    UNRECOGNIZED: `Este arquivo não corresponde a nenhum documento registrado. Não use seus dados para pagar ou transferir; ${NO_ACTION_CHANNEL}. Uma cópia legítima regravada (por exemplo, “imprimir como PDF”) também muda o resultado.`,
    REVOKED: `A empresa cancelou este documento. Não use seus dados; ${NO_ACTION_CHANNEL}.`,
  },
};

const GENERIC_GUIDANCE: Partial<Record<VerificationState, string>> = {
  INVALID:
    "Os dados do registro não passaram na verificação criptográfica e foram descartados. Não tome decisões com base neles; tente mais tarde ou procure a empresa por um canal conhecido.",
  STALE:
    "Não há confirmação atual do registro. Aguarde uma versão atualizada ou confirme pelo canal oficial antes de agir.",
  INCONCLUSIVE:
    "Não foi possível chegar a um resultado. Isso não indica que seja seguro nem que seja falso; confirme pelo canal oficial.",
};

const NOT_CHECKED: VerificationChecks = {
  authenticity: "NOT_CHECKED",
  validity: "NOT_CHECKED",
  freshness: "NOT_CHECKED",
  rollback: "NOT_CHECKED",
};

const SCENARIO_NOTE =
  "Cenário fictício e local: registro de demonstração, sem âncora em blockchain.";

const decoder = new TextDecoder("utf-8", { fatal: true });
const hashText = (s: string) => keccak256(stringToBytes(s));

/** Hash de uma URL canônica, como gravado em Entry.valueHash. */
export const urlValueHash = (canonical: string) => hashText(canonical);

type RegistryCheck =
  | { ok: true; manifest: Manifest; anchor: Anchor; manifestHash: string }
  | { ok: false; state: "INVALID"; stage: FailStage; reasons: string[] };

/** Etapa em que o registro falhou (para separar autenticidade, validade e versão). */
export type FailStage = "FORMAT" | "AUTH" | "INTEGRITY" | "TIME" | "VERSION";

const invalid = (stage: FailStage, ...reasons: string[]): RegistryCheck => ({
  ok: false,
  state: "INVALID",
  stage,
  reasons,
});

/** Coerência de uma entrada assinada: forma canônica e hash correspondentes ao tipo. */
function entryIsCoherent(e: Entry): boolean {
  switch (e.kind) {
    case "url": {
      const n = normalizeUrl(e.display);
      return n.ok && n.canonical === e.display && urlValueHash(n.canonical) === e.valueHash;
    }
    case "wallet": {
      let checksummed: string;
      try {
        checksummed = getAddress(e.address);
      } catch {
        return false;
      }
      return checksummed === e.address && walletValueHash(e.address, e.chainId) === e.valueHash;
    }
    case "notice":
      return (
        CODE_REGEX.test(e.code) &&
        normalizeText(e.text) === e.text &&
        textHash(e.text) === e.textHash &&
        noticeValueHash(e.code) === e.valueHash
      );
    case "document":
      return documentValueHash(e.sha256) === e.valueHash;
    case "token":
    case "spender": {
      let checksummed: string;
      try {
        checksummed = getAddress(e.address);
      } catch {
        return false;
      }
      const expected =
        e.kind === "token"
          ? tokenValueHash(e.address, e.chainId)
          : spenderValueHash(e.address, e.chainId);
      return checksummed === e.address && expected === e.valueHash;
    }
  }
}

/** Valida o registro (assinatura, hash, esquema, coerência, relógio e versão). Não consulta entradas. */
export async function checkRegistry(
  bytes: RegistryBytes,
  config: TrustedConfig,
  checkpoints: CheckpointStore,
  now: Date,
): Promise<RegistryCheck> {
  if (bytes.anchorBytes.byteLength > LIMITS.anchorMaxBytes) {
    return invalid("FORMAT", "A âncora do registro excede o tamanho máximo permitido.");
  }
  if (bytes.manifestBytes.byteLength > LIMITS.manifestMaxBytes) {
    return invalid("FORMAT", "O manifesto excede o tamanho máximo permitido.");
  }

  let anchor: Anchor;
  try {
    const parsed = AnchorSchema.safeParse(parseStrictJson(decoder.decode(bytes.anchorBytes)));
    if (!parsed.success) return invalid("FORMAT", "A âncora do registro tem formato inválido.");
    anchor = parsed.data;
  } catch {
    return invalid("FORMAT", "A âncora do registro não é um JSON estrito válido (ex.: chave duplicada).");
  }
  if (anchor.environment !== config.environment) {
    return invalid("FORMAT", "A âncora pertence a outro ambiente criptográfico.");
  }

  let signer: Address;
  try {
    signer = await recoverTypedDataAddress({
      ...anchorTypedData(anchor),
      signature: anchor.signature as `0x${string}`,
    });
  } catch {
    return invalid("AUTH", "A assinatura do registro é inválida.");
  }
  if (isAddressEqual(signer, config.writeApprover)) {
    return invalid("AUTH", 
      "O registro foi assinado com a chave de autorização de operações, que não pode assinar registros.",
    );
  }
  if (!isAddressEqual(signer, config.registryAuthority)) {
    return invalid("AUTH", "O registro não foi assinado pela autoridade configurada neste verificador.");
  }

  const manifestHash = keccak256(bytes.manifestBytes);
  if (manifestHash !== anchor.manifestHash) {
    return invalid("INTEGRITY", "O conteúdo do manifesto foi alterado depois de assinado.");
  }

  let manifest: Manifest;
  try {
    const parsed = ManifestSchema.safeParse(parseStrictJson(decoder.decode(bytes.manifestBytes)));
    if (!parsed.success) return invalid("INTEGRITY", "O manifesto assinado tem formato inválido.");
    manifest = parsed.data;
  } catch {
    return invalid("INTEGRITY", "O manifesto assinado não é um JSON estrito válido (ex.: chave duplicada).");
  }

  if (
    manifest.issuerId !== anchor.issuerId ||
    manifest.registryVersion !== anchor.registryVersion ||
    manifest.issuedAt !== anchor.issuedAt ||
    manifest.expiresAt !== anchor.expiresAt ||
    manifest.environment !== anchor.environment
  ) {
    return invalid("INTEGRITY", "O manifesto não corresponde aos dados assinados na âncora.");
  }
  if (manifest.issuerId !== config.issuerId) {
    return invalid("INTEGRITY", "O registro pertence a outro emissor.");
  }

  const ids = new Set<string>();
  const values = new Set<string>();
  const texts = new Set<string>();
  for (const e of manifest.entries) {
    if (ids.has(e.entryId)) return invalid("INTEGRITY", `Identificador de entrada duplicado: ${e.entryId}.`);
    ids.add(e.entryId);
    if (values.has(e.valueHash)) return invalid("INTEGRITY", "Há entradas conflitantes para o mesmo valor.");
    values.add(e.valueHash);
    if (e.kind === "notice") {
      if (texts.has(e.textHash)) return invalid("INTEGRITY", "Há comunicados conflitantes com o mesmo texto.");
      texts.add(e.textHash);
    }
    if (!entryIsCoherent(e)) {
      return invalid("INTEGRITY", `A entrada ${e.entryId} não está em forma canônica coerente com seu hash.`);
    }
  }

  const issued = Date.parse(manifest.issuedAt);
  const expires = Date.parse(manifest.expiresAt);
  if (issued > now.getTime() + LIMITS.clockSkewSeconds * 1000) {
    return invalid("TIME", "O registro tem data de emissão no futuro (relógio inconsistente).");
  }
  if (expires <= issued) return invalid("TIME", "O registro tem validade incoerente.");

  if (manifest.registryVersion < config.minRegistryVersion) {
    return invalid("VERSION", "Versão do registro anterior à mínima aceita (possível retrocesso).");
  }
  const cp = checkpoints.get();
  if (cp && manifest.registryVersion < cp.version) {
    return invalid("VERSION", 
      `Versão ${manifest.registryVersion} é anterior à versão ${cp.version} já verificada (possível retrocesso).`,
    );
  }
  if (cp && manifest.registryVersion === cp.version && manifestHash !== cp.hash) {
    return invalid("VERSION", "Existem dois registros diferentes com a mesma versão (conflito).");
  }
  return { ok: true, manifest, anchor, manifestHash };
}

/** Entrada preparada: chave de busca e dados para comparação, ou motivo de INCONCLUSIVE. */
type Prepared =
  | { ok: false; reasons: string[]; canonical?: string }
  | {
      ok: true;
      /** Busca pelo valueHash (url, carteira, código, documento) ou pelo hash do texto. */
      lookup: { by: "value"; hash: string } | { by: "text"; hash: string };
      canonical: string;
      notes: string[];
      receivedText?: string;
    };

async function prepare(subject: Subject): Promise<Prepared> {
  switch (subject.kind) {
    case "url": {
      const norm = normalizeUrl(subject.value);
      if (!norm.ok) return { ok: false, reasons: [URL_REJECTION_TEXT[norm.reason]] };
      return {
        ok: true,
        lookup: { by: "value", hash: urlValueHash(norm.canonical) },
        canonical: norm.canonical,
        notes: norm.hasFragment
          ? [
              "O endereço tem um trecho após #. Em aplicações web ele pode abrir outra tela, por isso faz parte da comparação.",
            ]
          : [],
      };
    }
    case "wallet": {
      const w = normalizeWallet(subject.address, subject.chainId);
      if (!w.ok) return { ok: false, reasons: [WALLET_REJECTION_TEXT[w.reason]] };
      if (!subject.use || !(subject.use in WALLET_USE_TEXT)) {
        return {
          ok: false,
          reasons: [
            "Informe para que você vai usar esta carteira (enviar valores, conferir um recebimento ou autorizar permissões). Endereço, rede e finalidade são conferidos juntos.",
          ],
        };
      }
      return {
        ok: true,
        lookup: { by: "value", hash: walletValueHash(w.address, w.chainId) },
        canonical: w.caip10,
        notes: [],
      };
    }
    case "notice": {
      const rawText = subject.text ?? "";
      if (rawText.length > LIMITS.maxStringLength) {
        return { ok: false, reasons: ["A mensagem é longa demais para ser conferida."] };
      }
      const received = rawText.trim() ? normalizeText(rawText) : undefined;
      let code: string | undefined;
      const notes: string[] = [];
      if (subject.code?.trim()) {
        const c = normalizeCode(subject.code);
        if (!c.ok) {
          return {
            ok: false,
            reasons: ["O código informado não segue o formato AAA-XXXX-XXXX do registro."],
          };
        }
        code = c.code;
      } else if (received) {
        const found = [...received.matchAll(CODE_IN_TEXT)]
          .map((m) => normalizeCode(m[0]))
          .find((c) => c.ok);
        if (found?.ok) {
          code = found.code;
          notes.push(`Código ${code} encontrado dentro da mensagem.`);
        }
      }
      if (code) {
        return {
          ok: true,
          lookup: { by: "value", hash: noticeValueHash(code) },
          canonical: code,
          notes,
          ...(received ? { receivedText: received } : {}),
        };
      }
      if (received) {
        return {
          ok: true,
          lookup: { by: "text", hash: textHash(received) },
          canonical: "texto da mensagem",
          notes,
          receivedText: received,
        };
      }
      return {
        ok: false,
        reasons: ["Informe o código do comunicado ou cole o texto da mensagem."],
      };
    }
    case "document": {
      const b = subject.bytes;
      if (b.byteLength === 0) return { ok: false, reasons: ["O arquivo está vazio."] };
      if (b.byteLength > MAX_DOCUMENT_BYTES) {
        return { ok: false, reasons: ["O arquivo excede 20 MB e não foi conferido."] };
      }
      if (!isPdf(b)) {
        return { ok: false, reasons: ["O arquivo não começa com a assinatura de um PDF (%PDF-)."] };
      }
      const sha = await sha256Hex(b);
      return {
        ok: true,
        lookup: { by: "value", hash: documentValueHash(sha) },
        canonical: `sha256:${sha}`,
        notes: ["O arquivo foi lido apenas neste dispositivo; nada foi enviado."],
      };
    }
  }
}

function entryDetail(e: Entry): string | undefined {
  switch (e.kind) {
    case "wallet":
      return `${e.networkName} (chainId ${e.chainId}); finalidades registradas: ${e.uses.map((u) => WALLET_USE_TEXT[u]).join("; ")}`;
    case "notice":
      return `${e.title} — canal: ${e.channel}`;
    case "document":
      return `${e.fileName} (${e.sizeBytes} bytes)`;
    default:
      return undefined;
  }
}

export async function verify(subject: Subject, deps: VerifyDeps): Promise<VerificationResult> {
  const now = deps.now ?? new Date();
  const kind = subject.kind;
  const result = (
    state: VerificationState,
    reasons: string[],
    extra: Partial<VerificationResult> = {},
  ): VerificationResult => ({
    state,
    subject: kind,
    title: TITLES[state],
    reasons: [...reasons, SCENARIO_NOTE],
    guidance: GUIDANCE[kind][state] ?? GENERIC_GUIDANCE[state] ?? "",
    scenario: "local-preview",
    checkedAt: now.toISOString(),
    checks: NOT_CHECKED,
    ...extra,
  });

  let prep: Prepared;
  try {
    prep = await prepare(subject);
  } catch {
    prep = { ok: false, reasons: ["A entrada não pôde ser interpretada."] };
  }
  if (!prep.ok) return result("INCONCLUSIVE", prep.reasons);
  const { canonical, notes } = prep;

  let bytes: RegistryBytes;
  try {
    bytes = await deps.fetchRegistry();
  } catch {
    return result("INCONCLUSIVE", ["O registro oficial não está disponível agora.", ...notes], {
      canonical,
    });
  }

  let check: RegistryCheck;
  try {
    check = await checkRegistry(bytes, deps.config, deps.checkpoints, now);
  } catch {
    check = invalid("FORMAT", "Falha inesperada ao validar o registro.");
  }
  if (!check.ok) {
    const stage = check.stage;
    const checks: VerificationChecks =
      stage === "TIME"
        ? { ...NOT_CHECKED, authenticity: "VALID", validity: "INVALID" }
        : stage === "VERSION"
          ? { ...NOT_CHECKED, authenticity: "VALID", rollback: "REGRESSION_DETECTED" }
          : { ...NOT_CHECKED, authenticity: "INVALID" };
    return result("INVALID", [...check.reasons, ...notes], { canonical, checks });
  }

  const { manifest, manifestHash } = check;
  deps.checkpoints.record({ version: manifest.registryVersion, hash: manifestHash });
  const registry: RegistryInfo = {
    issuerId: manifest.issuerId,
    issuerName: manifest.issuerName,
    registryVersion: manifest.registryVersion,
    issuedAt: manifest.issuedAt,
    expiresAt: manifest.expiresAt,
    manifestHash,
  };

  const hash = prep.lookup.hash;
  const found: Entry | undefined =
    prep.lookup.by === "value"
      ? manifest.entries.find((e) => e.valueHash === hash)
      : manifest.entries.find((e) => e.kind === "notice" && e.textHash === hash);
  const match = found && found.kind === kind ? found : undefined;

  const extra: Partial<VerificationResult> = {
    canonical,
    registry,
    checks: {
      authenticity: "VALID",
      validity: now.getTime() > Date.parse(manifest.expiresAt) ? "EXPIRED" : "WITHIN",
      freshness: "NOT_CONFIRMED_LOCAL",
      rollback: "NO_REGRESSION_DETECTED",
    },
  };
  if (match) {
    const detail = entryDetail(match);
    extra.entry = {
      entryId: match.entryId,
      label: match.label,
      validUntil: match.validUntil,
      ...(match.revokedAt ? { revokedAt: match.revokedAt } : {}),
      ...(detail ? { detail } : {}),
    };
    if (match.kind === "notice") {
      const n = match as NoticeEntry;
      extra.notice = {
        code: n.code,
        title: n.title,
        channel: n.channel,
        publishedAt: n.publishedAt,
        text: n.text,
        messageMatch: "NOT_PROVIDED",
      };
      if (prep.receivedText !== undefined) {
        extra.diff = diffText(n.text, prep.receivedText);
        extra.notice.messageMatch = extra.diff.equal
          ? "EQUAL"
          : presentationEquivalent(n.text, prep.receivedText)
            ? "NORMALIZED_EQUAL"
            : "DIFFERENT";
      }
    }
  }

  if (match?.status === "REVOKED") {
    return result(
      "REVOKED",
      [
        `Cancelado pela empresa em ${match.revokedAt}: ${match.revocationReason}`,
        `Revogação autenticada na versão ${manifest.registryVersion} do registro.`,
        ...notes,
      ],
      extra,
    );
  }
  if (now.getTime() > Date.parse(manifest.expiresAt)) {
    return result(
      "STALE",
      [`A validade do registro terminou em ${manifest.expiresAt}.`, ...notes],
      extra,
    );
  }
  if (match && now.getTime() > Date.parse(match.validUntil)) {
    return result(
      "UNRECOGNIZED",
      [`O registro deste item venceu em ${match.validUntil}.`, ...notes],
      extra,
    );
  }
  if (match) {
    if (match.kind === "wallet" && subject.kind === "wallet" && subject.use && !match.uses.includes(subject.use)) {
      return result(
        "UNRECOGNIZED",
        [
          `Esta carteira está no registro, mas para outra finalidade: ${match.uses.map((u) => WALLET_USE_TEXT[u]).join("; ")}.`,
          `Ela não está registrada para ${WALLET_USE_TEXT[subject.use]}.`,
          ...notes,
        ],
        extra,
      );
    }
    if (match.kind === "notice" && extra.notice?.messageMatch === "DIFFERENT") {
      return result(
        "UNRECOGNIZED",
        [
          `O código ${match.code} existe, mas o texto recebido é DIFERENTE do comunicado oficial.`,
          "Mensagens adulteradas costumam reaproveitar um código verdadeiro. Compare com o texto oficial abaixo.",
          ...notes,
        ],
        extra,
      );
    }
    const reasons =
      match.kind === "notice"
        ? extra.diff?.equal
          ? [`O texto recebido é idêntico ao comunicado oficial "${match.title}".`]
          : extra.notice?.messageMatch === "NORMALIZED_EQUAL"
            ? [
                `O texto recebido tem as mesmas palavras, números, pontuação e links do comunicado oficial "${match.title}"; difere só em espaços ou quebras de linha.`,
                "Diferenças de espaçamento são comuns ao copiar mensagens; qualquer outra diferença seria tratada como divergência.",
              ]
            : [
              `O código ${match.code} corresponde ao comunicado oficial "${match.title}".`,
              "Só o código foi conferido: isso não prova que a mensagem que você recebeu é esta. Compare com o texto oficial abaixo.",
            ]
        : match.kind === "wallet" && subject.kind === "wallet" && subject.use
          ? [
              `Carteira registrada como "${match.label}" por ${manifest.issuerName}, nesta rede, para ${WALLET_USE_TEXT[subject.use]}.`,
              "Reconhecimento institucional não garante que a transferência seja segura ou adequada.",
            ]
          : [`Registrado como "${match.label}" por ${manifest.issuerName}.`];
    return result(
      "RECOGNIZED",
      [
        ...reasons,
        "Assinatura e integridade do registro válidas; registro dentro da validade declarada.",
        "Atualidade não confirmada por fonte externa (cenário local, sem âncora em blockchain).",
        ...notes,
      ],
      extra,
    );
  }
  const notFound: Record<SubjectKind, string[]> = {
    url: [
      "Este endereço exato não consta no registro válido da empresa.",
      "Endereços parecidos, subdomínios ou caminhos diferentes não são considerados equivalentes.",
    ],
    wallet: ["Esta carteira, nesta rede, não consta no registro válido da empresa."],
    notice:
      prep.lookup.by === "value"
        ? ["Nenhum comunicado com este código consta no registro válido da empresa."]
        : ["Nenhum comunicado com este texto exato consta no registro válido da empresa."],
    document: ["Nenhum documento registrado tem exatamente estes bytes (SHA-256)."],
  };
  return result("UNRECOGNIZED", [...notFound[kind], ...notes], extra);
}

/** Verificação de URL (compatibilidade com o incremento anterior). */
export const verifyUrl = (input: string, deps: VerifyDeps) =>
  verify({ kind: "url", value: input }, deps);

/** Checkpoint em memória (testes e fallback quando não há armazenamento local). */
export function memoryCheckpointStore(initial: Checkpoint | null = null): CheckpointStore {
  let cp = initial;
  return {
    get: () => cp,
    record: (next) => {
      if (!cp || next.version > cp.version) cp = next;
    },
  };
}
