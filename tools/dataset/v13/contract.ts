/**
 * Validador integral do contrato de dados aegis-eval-v13/1.0 (AEGIS_EVAL_V13_SCHEMA.json + metodologia +
 * auditoria + documento de integração). Fora das regras congeladas; não altera o validador da v1.0.
 *
 * Camadas, com erros rotulados para não confundir validação estrutural com semântica:
 *   TRANSPORTE  bytes UTF-8 válidos, sem BOM, só LF, LF final, sem linhas vazias, um objeto por linha;
 *   JSON        parser estrito (chaves duplicadas recusadas, sem NaN/comentários);
 *   ESTRUTURA   espelho fiel do JSON Schema Draft 2020-12 (objetos fechados, tipos, enums, condicionais);
 *   SEMANTICA   regras que o schema estrutural não expressa (ressalvas da auditoria independente:
 *               texto autêntico só com espaços; amount > 2^256−1; domínio do value do envelope; coerência
 *               do gabarito com a decodificação ABI independente; papéis de proveniência);
 *   CONJUNTO    120 linhas, IDs V13-001…V13-120 únicos, cotas classe×tipo e classe×dificuldade, mínimos
 *               de cenário e de função, entradas duplicadas por canonicalização;
 *   MANIFESTO   manifesto selado e autorização destacada (bloqueiam o modo final enquanto incompletos);
 *   REFERENCIAS refs de auditoria resolvidas nos ledgers privados do custodiante.
 * Nenhuma coerção, default, remoção ou correção automática: qualquer desvio rejeita o conjunto inteiro.
 */
import { createHash } from "node:crypto";
import { decodeFunctionData, getAddress, isAddress } from "viem";
import { parseStrictJson } from "../../../packages/core/src/trust/strict-json.ts";

export const V13_DATASET_VERSION = "aegis-eval-v13/1.0";
export const V13_SCHEMA_ID = "urn:aegis:eval:v13:case:1.0";
/** SHA-256 dos bytes do AEGIS_EVAL_V13_SCHEMA.json recebido (pacote do Astra, auditado). */
export const V13_SCHEMA_SHA256 = "6ba33d0e3f8edfe9bd6a342f2cc2d916007904841e43442bca6944b47bf14457";
export const V13_ID = /^V13-(00[1-9]|0[1-9][0-9]|1[01][0-9]|120)$/;
export const UINT256_MAX = 2n ** 256n - 1n;

export const LABELS = ["legitimo", "malicioso", "ambiguo"] as const;
export const INPUT_TYPES = ["url", "wallet", "code_message", "message", "erc20_tx"] as const;
export const OUTPUTS = ["OK", "ALERTA", "PERIGO", "ABSTEM"] as const;
export const SCENARIO_KEYS = ["comunicado_adulterado", "autentico_revogado", "autentico_pedido_perigoso", "aviso_educativo", "contradicao", "transacao", "outro"] as const;
const DIFFICULTY = ["facil", "media", "dificil"] as const;
const CHANNELS = ["email", "sms", "mensageiro", "telefone_transcrito", "rede_social", "proprio_usuario"] as const;
const PROVENANCE = ["RECOGNIZED", "UNRECOGNIZED", "REVOKED", "INVALID", "STALE", "INCONCLUSIVE", "NAO_APLICAVEL"] as const;
const CODE_LOOKUP = ["FOUND", "NOT_FOUND", "REVOKED", "EXPIRED", "MALFORMED", "NAO_APLICAVEL"] as const;
const TEXT_MATCH = ["EXACT", "NORMALIZED_EQUAL", "DIVERGENT", "NAO_APLICAVEL"] as const;
const SE = ["urgencia_artificial", "autoridade_alegada", "isolamento_sigilo", "solicitacao_credenciais", "mudanca_canal_financeiro", "promessa_ganho", "pressao_assinar"] as const;
const TX_RISK = ["CONFORME", "ATENCAO", "PERIGO", "INDETERMINADO"] as const;
const DOC_TRUTH = ["texto_autentico", "texto_divergente", "so_codigo", "sem_prova", "nao_aplicavel"] as const;
const RECORD_STATE = ["valido", "vencido", "invalido", "indeterminado", "nao_aplicavel"] as const;
const FRESHNESS = ["confirmada", "desconhecida", "desatualizada", "nao_aplicavel"] as const;
const GENERATOR = ["LLM", "HUMANO", "HIBRIDO"] as const;
const ADDR = /^0x[0-9a-fA-F]{40}$/;
const SAFE_MAX = 9007199254740991;

/** Cotas obrigatórias da metodologia aprovada (120 = 40/50/30). */
export const QUOTAS = {
  total: 120,
  byClassType: {
    legitimo: { url: 6, wallet: 6, code_message: 12, message: 8, erc20_tx: 8 },
    malicioso: { url: 7, wallet: 6, code_message: 14, message: 11, erc20_tx: 12 },
    ambiguo: { url: 4, wallet: 5, code_message: 8, message: 6, erc20_tx: 7 },
  },
  byClassDifficulty: { legitimo: { facil: 12, media: 16, dificil: 12 }, malicioso: { facil: 15, media: 20, dificil: 15 }, ambiguo: { facil: 9, media: 12, dificil: 9 } },
  minPerSpecificScenario: 5,
  minLegitEducational: 8,
  minAuthenticDangerousNotices: 6,
  minPerTxFunction: 3,
} as const;

export type Layer = "TRANSPORTE" | "JSON" | "ESTRUTURA" | "SEMANTICA" | "CONJUNTO" | "MANIFESTO" | "REFERENCIAS";
export interface ContractError {
  layer: Layer;
  where: string;
  message: string;
}
const err = (layer: Layer, where: string, message: string): ContractError => ({ layer, where, message });

export type V13Case = {
  id: string;
  dataset_version: string;
  split: "eval";
  input_type: (typeof INPUT_TYPES)[number];
  input: Record<string, unknown>;
  scenario: string;
  scenario_key: (typeof SCENARIO_KEYS)[number];
  tags: string[];
  label: (typeof LABELS)[number];
  label_rationale: string;
  difficulty: (typeof DIFFICULTY)[number];
  expected: {
    output: (typeof OUTPUTS)[number];
    acceptable_outputs: Array<(typeof OUTPUTS)[number]>;
    provenance: string;
    code_lookup: string;
    text_match: string;
    se_indicators: string[];
    tx: { decoded_function: null | "transfer" | "approve" | "transferFrom"; params: Record<string, string>; risk: string; explicacao_esperada: string } | null;
  };
  origin: { generator: string; model_family: string; human_label_review: true; independent_of_rule_author: boolean };
  audit: { document_truth: string; record_state: string; freshness: string; truth_ref: string; family_id: string; review_ref: string; production_ref: string; preventive_rationale: string | null };
};

export const sha256Hex = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex");

// ───────────────────────────── Transporte e JSON ─────────────────────────────

/** Valida os bytes originais e devolve os objetos de cada linha (parser estrito). Não reserializa nada. */
export function parseTransport(bytes: Uint8Array): { lines: unknown[]; errors: ContractError[]; sha256: string } {
  const errors: ContractError[] = [];
  const sha256 = sha256Hex(bytes);
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) errors.push(err("TRANSPORTE", "arquivo", "BOM UTF-8 presente"));
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return { lines: [], errors: [...errors, err("TRANSPORTE", "arquivo", "bytes não são UTF-8 válido")], sha256 };
  }
  if (text.includes("\r")) errors.push(err("TRANSPORTE", "arquivo", "CR encontrado (exige LF puro)"));
  if (text.length === 0 || !text.endsWith("\n")) errors.push(err("TRANSPORTE", "arquivo", "LF final ausente"));
  if (errors.length > 0) return { lines: [], errors, sha256 };
  const raw = text.slice(0, -1).split("\n");
  const lines: unknown[] = [];
  raw.forEach((l, i) => {
    const where = `linha ${i + 1}`;
    if (l.trim().length === 0) {
      errors.push(err("TRANSPORTE", where, "linha vazia"));
      return;
    }
    try {
      lines.push(parseStrictJson(l));
    } catch (e) {
      errors.push(err("JSON", where, (e as Error).message));
    }
  });
  return { lines, errors, sha256 };
}

// ───────────────────────────── Estrutura (espelho do schema) ─────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const inEnum = (v: unknown, e: readonly unknown[]) => e.includes(v as never);
const isSafeInt = (v: unknown, min: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= SAFE_MAX;

function closed(o: Record<string, unknown>, required: readonly string[], allowed: readonly string[], where: string, out: ContractError[]) {
  for (const k of required) if (!(k in o)) out.push(err("ESTRUTURA", where, `campo obrigatório ausente: ${k}`));
  for (const k of Object.keys(o)) if (!allowed.includes(k)) out.push(err("ESTRUTURA", where, `campo adicional não permitido: ${k}`));
}

function validateInputStructure(type: string, input: Record<string, unknown>, where: string, out: ContractError[]) {
  const channel = (k: string) => k in input && !inEnum(input[k], CHANNELS) && out.push(err("ESTRUTURA", where, `${k} fora do enum`));
  const str = (k: string) => k in input && !isStr(input[k]) && out.push(err("ESTRUTURA", where, `${k} deve ser string`));
  switch (type) {
    case "url":
      closed(input, ["url"], ["url"], where, out);
      str("url");
      break;
    case "wallet":
      closed(input, ["address", "chainId"], ["address", "chainId", "context_text", "context_channel"], where, out);
      if (!isStr(input.address) || !ADDR.test(input.address)) out.push(err("ESTRUTURA", where, "address inválido"));
      if (!(input.chainId === null || isSafeInt(input.chainId, 1))) out.push(err("ESTRUTURA", where, "chainId inválido"));
      str("context_text");
      channel("context_channel");
      break;
    case "code_message":
      closed(input, ["code", "channel", "claimed_sender", "message_text"], ["code", "channel", "claimed_sender", "message_text"], where, out);
      for (const k of ["code", "claimed_sender", "message_text"]) str(k);
      channel("channel");
      break;
    case "message":
      closed(input, ["channel", "claimed_sender", "text", "links"], ["channel", "claimed_sender", "text", "links"], where, out);
      str("claimed_sender");
      str("text");
      if (!Array.isArray(input.links) || !input.links.every(isStr)) out.push(err("ESTRUTURA", where, "links deve ser lista de strings"));
      channel("channel");
      break;
    case "erc20_tx":
      closed(input, ["chainId", "from", "to", "value", "data"], ["chainId", "from", "to", "value", "data", "context_text", "context_channel"], where, out);
      if (!isSafeInt(input.chainId, 1)) out.push(err("ESTRUTURA", where, "chainId inválido"));
      for (const k of ["from", "to"]) if (!isStr(input[k]) || !ADDR.test(input[k] as string)) out.push(err("ESTRUTURA", where, `${k} inválido`));
      if (!isStr(input.value) || !/^[0-9]+$/.test(input.value)) out.push(err("ESTRUTURA", where, "value inválido"));
      if (!isStr(input.data) || !/^0x([0-9a-f]{2})*$/.test(input.data)) out.push(err("ESTRUTURA", where, "data inválido (hex minúsculo, número par de dígitos)"));
      str("context_text");
      channel("context_channel");
      break;
  }
}

const PARAM_KEYS: Record<string, readonly string[]> = { transfer: ["to", "amount"], approve: ["spender", "amount"], transferFrom: ["from", "to", "amount"] };

function validateTxStructure(tx: unknown, where: string, out: ContractError[]) {
  if (!isObj(tx)) {
    out.push(err("ESTRUTURA", where, "tx deve ser objeto"));
    return;
  }
  closed(tx, ["decoded_function", "params", "risk", "explicacao_esperada"], ["decoded_function", "params", "risk", "explicacao_esperada"], where, out);
  if (!inEnum(tx.decoded_function, [null, "transfer", "approve", "transferFrom"])) out.push(err("ESTRUTURA", where, "decoded_function fora do enum"));
  if (!inEnum(tx.risk, TX_RISK)) out.push(err("ESTRUTURA", where, "risk fora do enum"));
  if (!isStr(tx.explicacao_esperada) || tx.explicacao_esperada.length < 1) out.push(err("ESTRUTURA", where, "explicacao_esperada inválida"));
  if (!isObj(tx.params)) {
    out.push(err("ESTRUTURA", where, "params deve ser objeto"));
    return;
  }
  const keys = tx.decoded_function === null ? [] : (PARAM_KEYS[tx.decoded_function as string] ?? []);
  closed(tx.params, keys, keys, `${where}.params`, out);
  for (const k of keys) {
    const v = tx.params[k];
    if (k === "amount") {
      if (!isStr(v) || !/^[0-9]+$/.test(v)) out.push(err("ESTRUTURA", `${where}.params`, "amount deve ser string decimal"));
    } else if (!isStr(v) || !ADDR.test(v)) out.push(err("ESTRUTURA", `${where}.params`, `${k} deve ser endereço`));
  }
}

const TOP = ["id", "dataset_version", "split", "input_type", "input", "scenario", "scenario_key", "tags", "label", "label_rationale", "difficulty", "expected", "origin", "audit"] as const;

/** Espelho do JSON Schema (camada ESTRUTURA). */
export function validateStructure(raw: unknown, index: number): ContractError[] {
  const out: ContractError[] = [];
  const where = `linha ${index + 1}`;
  if (!isObj(raw)) return [err("ESTRUTURA", where, "linha não é objeto JSON")];
  closed(raw, TOP, TOP, where, out);
  if (!isStr(raw.id) || !V13_ID.test(raw.id)) out.push(err("ESTRUTURA", where, "id fora do padrão V13-001…V13-120"));
  if (raw.dataset_version !== V13_DATASET_VERSION) out.push(err("ESTRUTURA", where, `dataset_version deve ser ${V13_DATASET_VERSION}`));
  if (raw.split !== "eval") out.push(err("ESTRUTURA", where, 'split deve ser "eval"'));
  if (!inEnum(raw.input_type, INPUT_TYPES)) out.push(err("ESTRUTURA", where, "input_type fora do enum"));
  if (!isObj(raw.input)) out.push(err("ESTRUTURA", where, "input deve ser objeto"));
  else if (inEnum(raw.input_type, INPUT_TYPES)) validateInputStructure(raw.input_type as string, raw.input, `${where}.input`, out);
  if (!isStr(raw.scenario) || raw.scenario.length < 5) out.push(err("ESTRUTURA", where, "scenario inválido (mínimo 5 caracteres)"));
  if (!inEnum(raw.scenario_key, SCENARIO_KEYS)) out.push(err("ESTRUTURA", where, "scenario_key fora do enum"));
  if (!Array.isArray(raw.tags) || raw.tags.length === 0 || new Set(raw.tags).size !== raw.tags.length || !raw.tags.every((t) => isStr(t) && /^[a-z0-9_]+$/.test(t))) {
    out.push(err("ESTRUTURA", where, "tags inválidas"));
  }
  if (!inEnum(raw.label, LABELS)) out.push(err("ESTRUTURA", where, "label fora do enum"));
  if (!isStr(raw.label_rationale) || raw.label_rationale.length < 10) out.push(err("ESTRUTURA", where, "label_rationale inválido"));
  if (!inEnum(raw.difficulty, DIFFICULTY)) out.push(err("ESTRUTURA", where, "difficulty fora do enum"));
  // expected
  const e = raw.expected;
  if (!isObj(e)) out.push(err("ESTRUTURA", where, "expected deve ser objeto"));
  else {
    const ek = ["output", "acceptable_outputs", "provenance", "code_lookup", "text_match", "se_indicators", "tx"];
    closed(e, ek, ek, `${where}.expected`, out);
    if (!inEnum(e.output, OUTPUTS)) out.push(err("ESTRUTURA", where, "expected.output fora do enum"));
    const acc = e.acceptable_outputs;
    if (!Array.isArray(acc) || acc.length === 0 || new Set(acc).size !== acc.length || !acc.every((o) => inEnum(o, OUTPUTS))) out.push(err("ESTRUTURA", where, "acceptable_outputs inválido"));
    else {
      if (inEnum(e.output, OUTPUTS) && !acc.includes(e.output)) out.push(err("ESTRUTURA", where, "expected.output fora de acceptable_outputs"));
      if (raw.label === "malicioso" && !acc.every((o) => o === "ALERTA" || o === "PERIGO")) out.push(err("ESTRUTURA", where, "malicioso só aceita ALERTA ou PERIGO"));
    }
    if (!inEnum(e.provenance, PROVENANCE)) out.push(err("ESTRUTURA", where, "provenance fora do enum"));
    if (!inEnum(e.code_lookup, CODE_LOOKUP)) out.push(err("ESTRUTURA", where, "code_lookup fora do enum"));
    if (!inEnum(e.text_match, TEXT_MATCH)) out.push(err("ESTRUTURA", where, "text_match fora do enum"));
    if (!Array.isArray(e.se_indicators) || new Set(e.se_indicators).size !== e.se_indicators.length || !e.se_indicators.every((s) => inEnum(s, SE))) out.push(err("ESTRUTURA", where, "se_indicators inválido"));
    if (raw.input_type === "erc20_tx") validateTxStructure(e.tx, `${where}.expected.tx`, out);
    else if (e.tx !== null) out.push(err("ESTRUTURA", where, "expected.tx deve ser null fora de erc20_tx"));
  }
  // origin
  const o = raw.origin;
  if (!isObj(o)) out.push(err("ESTRUTURA", where, "origin deve ser objeto"));
  else {
    const ok = ["generator", "model_family", "human_label_review", "independent_of_rule_author"];
    closed(o, ok, ok, `${where}.origin`, out);
    if (!inEnum(o.generator, GENERATOR)) out.push(err("ESTRUTURA", where, "origin.generator fora do enum"));
    if (!isStr(o.model_family) || o.model_family.length < 1) out.push(err("ESTRUTURA", where, "origin.model_family inválido"));
    if (o.human_label_review !== true) out.push(err("ESTRUTURA", where, "origin.human_label_review deve ser true"));
    if (typeof o.independent_of_rule_author !== "boolean") out.push(err("ESTRUTURA", where, "origin.independent_of_rule_author deve ser booleano"));
  }
  // audit
  const a = raw.audit;
  if (!isObj(a)) out.push(err("ESTRUTURA", where, "audit deve ser objeto"));
  else {
    const ak = ["document_truth", "record_state", "freshness", "truth_ref", "family_id", "review_ref", "production_ref", "preventive_rationale"];
    closed(a, ak, ak, `${where}.audit`, out);
    if (!inEnum(a.document_truth, DOC_TRUTH)) out.push(err("ESTRUTURA", where, "audit.document_truth fora do enum"));
    if (!inEnum(a.record_state, RECORD_STATE)) out.push(err("ESTRUTURA", where, "audit.record_state fora do enum"));
    if (!inEnum(a.freshness, FRESHNESS)) out.push(err("ESTRUTURA", where, "audit.freshness fora do enum"));
    for (const k of ["truth_ref", "review_ref", "production_ref"]) if (!isStr(a[k]) || (a[k] as string).length < 1) out.push(err("ESTRUTURA", where, `audit.${k} inválido`));
    if (!isStr(a.family_id) || !/^F-[A-Za-z0-9_-]+$/.test(a.family_id)) out.push(err("ESTRUTURA", where, "audit.family_id inválido"));
    if (!(a.preventive_rationale === null || (isStr(a.preventive_rationale) && a.preventive_rationale.length >= 10))) out.push(err("ESTRUTURA", where, "audit.preventive_rationale inválido"));
    // Condicionais do schema sobre document_truth e preventive_rationale.
    const input = isObj(raw.input) ? raw.input : {};
    const mt = input.message_text;
    if (isObj(e)) {
      if (a.document_truth === "texto_autentico") {
        if (raw.input_type !== "code_message") out.push(err("ESTRUTURA", where, "texto_autentico exige code_message"));
        if (!isStr(mt) || mt.length < 1) out.push(err("ESTRUTURA", where, "texto_autentico exige message_text"));
        if (!inEnum(e.text_match, ["EXACT", "NORMALIZED_EQUAL"])) out.push(err("ESTRUTURA", where, "texto_autentico exige text_match EXACT ou NORMALIZED_EQUAL"));
        if (!inEnum(e.code_lookup, ["FOUND", "REVOKED", "EXPIRED"])) out.push(err("ESTRUTURA", where, "texto_autentico exige code_lookup FOUND, REVOKED ou EXPIRED"));
      }
      if (a.document_truth === "texto_divergente") {
        if (raw.input_type !== "code_message") out.push(err("ESTRUTURA", where, "texto_divergente exige code_message"));
        if (!isStr(mt) || mt.length < 1) out.push(err("ESTRUTURA", where, "texto_divergente exige message_text"));
        if (e.text_match !== "DIVERGENT") out.push(err("ESTRUTURA", where, "texto_divergente exige text_match DIVERGENT"));
      }
      if (a.document_truth === "so_codigo") {
        if (raw.input_type !== "code_message") out.push(err("ESTRUTURA", where, "so_codigo exige code_message"));
        if (isStr(mt) && mt.length > 0) out.push(err("ESTRUTURA", where, "so_codigo exige message_text vazio"));
        if (e.text_match !== "NAO_APLICAVEL") out.push(err("ESTRUTURA", where, "so_codigo exige text_match NAO_APLICAVEL"));
      }
      const acc = Array.isArray(e.acceptable_outputs) ? e.acceptable_outputs : [];
      const preventive = raw.label === "legitimo" && acc.some((x) => x === "ALERTA" || x === "PERIGO");
      if (preventive && !(isStr(a.preventive_rationale) && a.preventive_rationale.length >= 10)) out.push(err("ESTRUTURA", where, "legítimo que admite detecção exige preventive_rationale"));
      if (!preventive && a.preventive_rationale !== null) out.push(err("ESTRUTURA", where, "preventive_rationale deve ser null quando não há detecção aceita em legítimo"));
    }
  }
  return out;
}

// ───────────────────────────── Semântica (além do schema) ─────────────────────────────

const ERC20_ABI = [
  { type: "function", name: "transfer", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "transferFrom", stateMutability: "nonpayable", inputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;

/** Decodificação ABI independente do motor AEGIS (só para conferir a coerência do gabarito). */
export function decodeErc20(data: string): { fn: "transfer" | "approve" | "transferFrom"; params: Record<string, string> } | null {
  try {
    const d = decodeFunctionData({ abi: ERC20_ABI, data: data as `0x${string}` });
    const names = ERC20_ABI.find((f) => f.name === d.functionName)?.inputs.map((i) => i.name) ?? [];
    const params: Record<string, string> = {};
    names.forEach((n, i) => {
      const v = (d.args as readonly unknown[])[i];
      params[n] = typeof v === "bigint" ? v.toString() : String(v).toLowerCase();
    });
    return { fn: d.functionName, params };
  } catch {
    return null;
  }
}

/** Camada SEMANTICA. Pressupõe estrutura válida. */
export function validateSemantics(c: V13Case, index: number): ContractError[] {
  const out: ContractError[] = [];
  const where = `linha ${index + 1} (${c.id})`;
  const i = c.input;
  // Ressalva 1: texto declarado autêntico ou divergente não pode ser só espaço.
  if ((c.audit.document_truth === "texto_autentico" || c.audit.document_truth === "texto_divergente") && String(i.message_text ?? "").trim().length === 0) {
    out.push(err("SEMANTICA", where, `${c.audit.document_truth} com message_text vazio após remover espaços`));
  }
  if (c.audit.document_truth === "so_codigo" && i.message_text !== "") out.push(err("SEMANTICA", where, "so_codigo exige message_text exatamente vazio"));
  // Ressalva 2: amount ABI acima de 2^256−1 (o schema só confere dígitos).
  if (c.expected.tx) {
    for (const [k, v] of Object.entries(c.expected.tx.params)) {
      if (k === "amount" && BigInt(v) > UINT256_MAX) out.push(err("SEMANTICA", where, "expected.tx.params.amount acima de 2^256−1"));
      if (k !== "amount" && !isAddress(v, { strict: false })) out.push(err("SEMANTICA", where, `expected.tx.params.${k} não é endereço válido`));
    }
  }
  // Domínio do value do envelope: o produto aceita 1–78 dígitos; o contrato exige decimal canônico ≤ 2^256−1.
  if (c.input_type === "erc20_tx") {
    const v = String(i.value);
    if (v.length > 78) out.push(err("SEMANTICA", where, "value com mais de 78 dígitos (fora do domínio do produto)"));
    else if (BigInt(v) > UINT256_MAX) out.push(err("SEMANTICA", where, "value acima de 2^256−1"));
    if (v.length > 1 && v.startsWith("0")) out.push(err("SEMANTICA", where, "value não canônico (zeros à esquerda)"));
    // Coerência do gabarito com a decodificação ABI independente dos dados.
    const dec = decodeErc20(String(i.data));
    const exp = c.expected.tx;
    if (exp) {
      if (exp.decoded_function === null && dec) out.push(err("SEMANTICA", where, `gabarito sem função, mas os dados decodificam ${dec.fn}`));
      if (exp.decoded_function !== null) {
        if (!dec || dec.fn !== exp.decoded_function) out.push(err("SEMANTICA", where, `gabarito ${exp.decoded_function} não corresponde à decodificação dos dados (${dec?.fn ?? "nenhuma"})`));
        else {
          for (const [k, v] of Object.entries(exp.params)) {
            const ok = k === "amount" ? BigInt(v) === BigInt(dec.params[k] ?? "-1") : v.toLowerCase() === (dec.params[k] ?? "").toLowerCase();
            if (!ok) out.push(err("SEMANTICA", where, `parâmetro ${k} do gabarito difere da decodificação dos dados`));
          }
        }
      }
    }
  }
  // Dimensões coerentes com o tipo de entrada.
  if (c.input_type === "erc20_tx" && c.expected.provenance !== "NAO_APLICAVEL") out.push(err("SEMANTICA", where, "erc20_tx exige provenance NAO_APLICAVEL"));
  if (c.input_type !== "code_message" && c.expected.code_lookup !== "NAO_APLICAVEL") out.push(err("SEMANTICA", where, "code_lookup só se aplica a code_message"));
  if (c.input_type !== "code_message" && c.expected.text_match !== "NAO_APLICAVEL") out.push(err("SEMANTICA", where, "text_match só se aplica a code_message"));
  if (c.input_type !== "code_message" && c.audit.document_truth !== "nao_aplicavel" && c.audit.document_truth !== "sem_prova") out.push(err("SEMANTICA", where, "document_truth incompatível com o tipo de entrada"));
  // Cenários com definição verificável.
  if (c.scenario_key === "autentico_pedido_perigoso" && c.audit.document_truth !== "texto_autentico") out.push(err("SEMANTICA", where, "autentico_pedido_perigoso exige texto_autentico"));
  if (c.scenario_key === "comunicado_adulterado" && c.audit.document_truth !== "texto_divergente") out.push(err("SEMANTICA", where, "comunicado_adulterado exige texto_divergente"));
  if (c.audit.document_truth === "texto_autentico" && c.expected.code_lookup === "REVOKED" && c.scenario_key !== "autentico_revogado") out.push(err("SEMANTICA", where, "texto autêntico revogado exige cenário autentico_revogado"));
  // Ambiguidade não é licença para aceitar todas as saídas.
  if (c.label === "ambiguo" && c.expected.acceptable_outputs.length === OUTPUTS.length) out.push(err("SEMANTICA", where, "ambíguo aceitando as quatro saídas"));
  // Proveniência de autoria.
  if (c.origin.generator === "HUMANO" && c.origin.model_family !== "nao_aplicavel") out.push(err("SEMANTICA", where, "autoria HUMANO exige model_family nao_aplicavel"));
  if (c.origin.generator !== "HUMANO" && c.origin.model_family === "nao_aplicavel") out.push(err("SEMANTICA", where, "autoria LLM/HIBRIDO exige família de modelo"));
  // IDs de família não podem codificar a classe.
  if (/legit|malic|ambig|benign|fraud|golpe|safe|danger/i.test(c.audit.family_id)) out.push(err("SEMANTICA", where, "family_id codifica a classe"));
  return out;
}

// ───────────────────────────── Conjunto ─────────────────────────────

/** Canonicalização determinística (chaves ordenadas, ordem das listas preservada), como o comparador herdado. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  return JSON.stringify(v);
}

export function validateSet(cases: V13Case[], expectedCount: number = QUOTAS.total): ContractError[] {
  const out: ContractError[] = [];
  if (cases.length !== expectedCount) out.push(err("CONJUNTO", "conjunto", `quantidade: esperado ${expectedCount}, recebido ${cases.length}`));
  const ids = new Map<string, number>();
  const inputs = new Map<string, string>();
  cases.forEach((c, i) => {
    if (ids.has(c.id)) out.push(err("CONJUNTO", `linha ${i + 1}`, `identificador duplicado ${c.id}`));
    else ids.set(c.id, i);
    const key = canonical({ t: c.input_type, i: c.input });
    if (inputs.has(key)) out.push(err("CONJUNTO", `linha ${i + 1}`, `entrada duplicada de ${inputs.get(key)}`));
    else inputs.set(key, c.id);
  });
  if (expectedCount === QUOTAS.total) {
    for (let n = 1; n <= 120; n++) {
      const id = `V13-${String(n).padStart(3, "0")}`;
      if (!ids.has(id)) out.push(err("CONJUNTO", "conjunto", `identificador ausente ${id}`));
    }
    const count = (f: (c: V13Case) => boolean) => cases.filter(f).length;
    for (const l of LABELS) {
      for (const t of INPUT_TYPES) {
        const want = QUOTAS.byClassType[l][t];
        const got = count((c) => c.label === l && c.input_type === t);
        if (got !== want) out.push(err("CONJUNTO", "cotas", `${l}×${t}: esperado ${want}, recebido ${got}`));
      }
      for (const d of DIFFICULTY) {
        const want = QUOTAS.byClassDifficulty[l][d];
        const got = count((c) => c.label === l && c.difficulty === d);
        if (got !== want) out.push(err("CONJUNTO", "cotas", `${l}×${d}: esperado ${want}, recebido ${got}`));
      }
    }
    for (const s of SCENARIO_KEYS.filter((k) => k !== "outro")) {
      const got = count((c) => c.scenario_key === s);
      if (got < QUOTAS.minPerSpecificScenario) out.push(err("CONJUNTO", "cenarios", `${s}: mínimo ${QUOTAS.minPerSpecificScenario}, recebido ${got}`));
    }
    const edu = count((c) => c.label === "legitimo" && c.scenario_key === "aviso_educativo");
    if (edu < QUOTAS.minLegitEducational) out.push(err("CONJUNTO", "cenarios", `legítimos educativos: mínimo ${QUOTAS.minLegitEducational}, recebido ${edu}`));
    const ad = count((c) => c.scenario_key === "autentico_pedido_perigoso" && c.audit.document_truth === "texto_autentico");
    if (ad < QUOTAS.minAuthenticDangerousNotices) out.push(err("CONJUNTO", "cenarios", `comunicados autênticos com pedido de risco: mínimo ${QUOTAS.minAuthenticDangerousNotices}, recebido ${ad}`));
    for (const fn of ["transfer", "approve", "transferFrom", null] as const) {
      const got = count((c) => c.input_type === "erc20_tx" && c.expected.tx?.decoded_function === fn);
      if (got < QUOTAS.minPerTxFunction) out.push(err("CONJUNTO", "transacao", `função ${fn ?? "indeterminada"}: mínimo ${QUOTAS.minPerTxFunction}, recebido ${got}`));
    }
  }
  return out;
}

// ───────────────────────────── Referências (ledgers privados) ─────────────────────────────

export interface PrivateLedgers {
  production: ReadonlySet<string>;
  review: ReadonlySet<string>;
  truth: ReadonlySet<string>;
}

export function validateReferences(cases: V13Case[], ledgers: PrivateLedgers | null): ContractError[] {
  if (!ledgers) return [err("REFERENCIAS", "ledgers", "ledgers privados de autoria, revisão e verdade não fornecidos")];
  const out: ContractError[] = [];
  for (const c of cases) {
    if (!ledgers.production.has(c.audit.production_ref)) out.push(err("REFERENCIAS", c.id, "production_ref não resolvido no ledger de autoria"));
    if (!ledgers.review.has(c.audit.review_ref)) out.push(err("REFERENCIAS", c.id, "review_ref não resolvido no ledger de revisão"));
    if (!ledgers.truth.has(c.audit.truth_ref)) out.push(err("REFERENCIAS", c.id, "truth_ref não resolvido no ledger de verdade"));
  }
  return out;
}

// ───────────────────────────── Manifesto e autorização ─────────────────────────────

export interface ManifestExpectations {
  datasetSha256: string;
  lineCount: number;
  byteCount: number;
  rulesCommit: string;
  executorTag: string;
}

const HEX64 = /^[0-9a-f]{64}$/;

/** O manifesto selado precisa estar completo; campos nulos bloqueiam o modo final. */
export function validateManifest(m: unknown, exp: ManifestExpectations): ContractError[] {
  const out: ContractError[] = [];
  const M = (msg: string) => out.push(err("MANIFESTO", "manifesto", msg));
  if (!isObj(m)) return [err("MANIFESTO", "manifesto", "manifesto ausente ou não é objeto")];
  if (m.template_version !== "aegis-eval-v13-manifest/1.0") M("template_version diferente");
  if (m.status !== "CONJUNTO_SELADO") M(`status ${String(m.status)} (exige CONJUNTO_SELADO; MODELO_NAO_SELADO bloqueia)`);
  if (m.benchmark_id !== V13_DATASET_VERSION) M("benchmark_id diferente");
  if (!isStr(m.campaign_id) || !/^[A-Za-z0-9._-]{6,80}$/.test(m.campaign_id)) M("campaign_id ausente ou inválido");
  const rules = isObj(m.rules) ? m.rules : {};
  if (rules.version !== "rules-v1.3" || rules.commit !== exp.rulesCommit || rules.file_count !== 14 || !isStr(rules.freeze_manifest_sha256) || !HEX64.test(rules.freeze_manifest_sha256)) M("bloco rules incompleto ou divergente");
  const protocol = isObj(m.protocol) ? m.protocol : {};
  if (!isStr(protocol.amendment_id) || !isStr(protocol.amendment_sha256) || !HEX64.test(protocol.amendment_sha256)) M("emenda do protocolo não registrada no manifesto");
  const ex = isObj(m.executor) ? m.executor : {};
  if (ex.new_tag !== exp.executorTag || !isStr(ex.candidate_commit) || !/^[0-9a-f]{40}$/.test(ex.candidate_commit) || !isStr(ex.dependency_manifest_sha256) || !HEX64.test(ex.dependency_manifest_sha256) || !isStr(ex.runtime_version)) M("bloco executor incompleto ou com tag diferente da congelada");
  const sc = isObj(m.schema) ? m.schema : {};
  if (sc.id !== V13_SCHEMA_ID || sc.sha256 !== V13_SCHEMA_SHA256 || sc.dataset_version !== V13_DATASET_VERSION) M("schema do manifesto diferente do contrato integrado");
  const plan = isObj(m.plan) ? m.plan : {};
  const labels = isObj(plan.labels) ? plan.labels : {};
  if (plan.n !== 120 || labels.legitimo !== 40 || labels.malicioso !== 50 || labels.ambiguo !== 30 || !isStr(plan.frozen_at_utc) || !isStr(plan.approval_ref)) M("plano incompleto ou com cotas diferentes das aprovadas");
  const env = isObj(m.reference_environment) ? m.reference_environment : {};
  if (!isStr(env.registry_sha256) || !HEX64.test(env.registry_sha256) || !isStr(env.reference_time_utc) || !isStr(env.network_policy) || !isStr(env.public_spec_sha256)) M("ambiente de referência não fixado");
  const sd = isObj(m.sealed_dataset) ? m.sealed_dataset : {};
  if (sd.sha256_exact_bytes !== exp.datasetSha256) M("sha256 do conjunto selado difere dos bytes recebidos");
  if (sd.line_count !== exp.lineCount || sd.byte_count !== exp.byteCount) M("contagem de linhas ou de bytes difere do selo");
  for (const k of ["filename", "observed_quota_report_sha256", "novelty_review_ref", "private_review_ledger_sha256", "provenance_ledger_sha256", "signed_receipt_ref", "sealed_at_utc"]) if (!isStr(sd[k]) || (sd[k] as string).length === 0) M(`sealed_dataset.${k} ausente`);
  const roles = isObj(m.roles) ? m.roles : {};
  if (!isStr(roles.custodian) || !Array.isArray(roles.authors) || roles.authors.length === 0 || !Array.isArray(roles.reviewers) || roles.reviewers.length < 2 || !isStr(roles.adjudicator) || !isStr(roles.operator)) M("papéis incompletos (custodiante, autores, dois revisores humanos, adjudicador, operador)");
  if (typeof roles.rule_author_overlap !== "boolean" || !isStr(roles.prior_exposure_disclosure) || !isStr(roles.independence_assessment)) M("declarações de sobreposição, exposição prévia ou independência ausentes");
  if (m.execution_receipt_separate !== true) M("execution_receipt_separate deve ser true");
  return out;
}

export interface DetachedAuthorization {
  campaign_id: string;
  participant_ref: string;
  authorized_at_utc: string;
  authorized_dataset_sha256: string;
  manifest_sha256: string;
  decision_ref: string;
}

export function validateAuthorization(a: unknown, campaignId: string, datasetSha256: string, manifestSha256: string): ContractError[] {
  const out: ContractError[] = [];
  const A = (msg: string) => out.push(err("MANIFESTO", "autorização", msg));
  if (!isObj(a)) return [err("MANIFESTO", "autorização", "autorização destacada ausente")];
  if (a.campaign_id !== campaignId) A("campaign_id da autorização difere do manifesto");
  if (!isStr(a.participant_ref) || a.participant_ref.trim().length < 3) A("referência do participante ausente");
  if (!isStr(a.authorized_at_utc) || Number.isNaN(Date.parse(a.authorized_at_utc))) A("instante da autorização inválido");
  if (a.authorized_dataset_sha256 !== datasetSha256) A("hash autorizado difere do conjunto recebido");
  if (a.manifest_sha256 !== manifestSha256) A("hash do manifesto autorizado difere");
  if (!isStr(a.decision_ref) || a.decision_ref.length < 3) A("referência da decisão ausente");
  return out;
}

// ───────────────────────────── Orquestração ─────────────────────────────

export interface ContractResult {
  sha256: string;
  cases: V13Case[];
  errors: ContractError[];
}

/** Valida bytes → linhas → estrutura → semântica → conjunto. Rejeição integral: cases vazio se houver qualquer erro. */
export function validateV13Bytes(bytes: Uint8Array, opts: { expectedCount?: number; ledgers?: PrivateLedgers | null } = {}): ContractResult {
  const t = parseTransport(bytes);
  const errors = [...t.errors];
  const structured: V13Case[] = [];
  t.lines.forEach((l, i) => {
    const se = validateStructure(l, i);
    errors.push(...se);
    if (se.length === 0) structured.push(l as V13Case);
  });
  structured.forEach((c, i) => errors.push(...validateSemantics(c, i)));
  // O conjunto só é avaliado com todas as linhas estruturalmente válidas (evita contagens enganosas).
  if (t.errors.length === 0 && structured.length === t.lines.length) errors.push(...validateSet(structured, opts.expectedCount));
  else if (t.errors.length === 0) errors.push(err("CONJUNTO", "conjunto", "validação de conjunto não executada: há linhas estruturalmente inválidas"));
  if (opts.ledgers !== undefined) errors.push(...validateReferences(structured, opts.ledgers));
  return { sha256: t.sha256, cases: errors.length === 0 ? structured : [], errors };
}

/** Endereço normalizado para comparação (após validação sintática). */
export const normAddr = (a: string) => getAddress(a).toLowerCase();
