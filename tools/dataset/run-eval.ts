/**
 * Executor de AVALIAÇÃO do dataset ep03-v1.0 (protocolo estatístico: docs/EP03_EVALUATION_PROTOCOL.md).
 *
 * Camada exclusivamente de avaliação: importa os módulos congelados (ep03-env, ep03-adapter) e
 * não altera regras, registro de referência nem casos. O classificador recebe SOMENTE
 * { id, input_type, input }; rótulo, gabarito, justificativa, cenário, tags, dificuldade e origem
 * ficam do lado do avaliador.
 *
 * Modos:
 *   node tools/dataset/run-eval.ts --dev
 *       Executa os 20 casos DEV com as mesmas métricas. Rotulado DESENVOLVIMENTO; não é avaliação.
 *   node tools/dataset/run-eval.ts --final <arquivo.jsonl> --expected-sha256 <hex> \
 *        --authorization-ref <referência da autorização> --confirm "AUTORIZO A AVALIACAO EP03"
 *       Avaliação final. Exige autorização explícita, hash do arquivo, ep03-v1.0, split "eval",
 *       exatamente 40 casos EVAL-nn e regras congeladas intactas. Grava evidence/ep03/eval-run.json.
 *       Toda tentativa (inclusive recusada ou com falha técnica) é registrada em
 *       evidence/ep03/eval-attempts.jsonl.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { REPO_ROOT } from "../lib/repo.ts";
import { type DatasetCase, runCase } from "./ep03-adapter.ts";
import { buildEp03Env, DATASET_DIR } from "./ep03-env.ts";

export const PROTOCOL_VERSION = "ep03-eval-protocol/1.0";
export const DATASET_VERSION = "ep03-v1.0";
export const FINAL_CONFIRMATION = "AUTORIZO A AVALIACAO EP03";
export const FINAL_REQUIREMENTS = { split: "eval", count: 40, idPattern: /^EVAL-[0-9]{2}$/ } as const;
export const DEV_REQUIREMENTS = { split: "dev", count: 20, idPattern: /^DEV-[0-9]{2}$/ } as const;

export const LABELS = ["legitimo", "malicioso", "ambiguo"] as const;
export const OUTPUTS = ["OK", "ALERTA", "PERIGO", "ABSTEM"] as const;
export type Label = (typeof LABELS)[number];
export type Output = (typeof OUTPUTS)[number];
const SE = [
  "urgencia_artificial",
  "autoridade_alegada",
  "isolamento_sigilo",
  "solicitacao_credenciais",
  "mudanca_canal_financeiro",
  "promessa_ganho",
  "pressao_assinar",
] as const;
const INPUT_TYPES = ["url", "wallet", "code_message", "message", "erc20_tx"] as const;
const PROVENANCE = ["RECOGNIZED", "UNRECOGNIZED", "REVOKED", "INVALID", "STALE", "INCONCLUSIVE", "NAO_APLICAVEL"];
const CODE_LOOKUP = ["FOUND", "NOT_FOUND", "REVOKED", "EXPIRED", "MALFORMED", "NAO_APLICAVEL"];
const TEXT_MATCH = ["EXACT", "NORMALIZED_EQUAL", "DIVERGENT", "NAO_APLICAVEL"];
const TX_RISK = ["CONFORME", "ATENCAO", "PERIGO", "INDETERMINADO"];
const CHANNELS = ["email", "sms", "mensageiro", "telefone_transcrito", "rede_social", "proprio_usuario"];
const ADDR = /^0x[0-9a-fA-F]{40}$/;

export interface Expected {
  output: Output;
  acceptable_outputs: Output[];
  provenance: string;
  code_lookup: string;
  text_match: string;
  se_indicators: string[];
  tx: { decoded_function: string | null; params: Record<string, unknown>; risk: string; explicacao_esperada: string } | null;
}
export interface EvalCase extends DatasetCase {
  split: string;
  dataset_version: string;
  label: Label;
  expected: Expected;
}

// ───────────────────────────── Validação (espelha schema/case.schema.json) ─────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";

function checkKeys(o: Record<string, unknown>, required: string[], allowed: string[], where: string, errs: string[]) {
  for (const k of required) if (!(k in o)) errs.push(`${where}: campo obrigatório ausente "${k}"`);
  for (const k of Object.keys(o)) if (!allowed.includes(k)) errs.push(`${where}: campo não permitido "${k}"`);
}

function validateInput(type: string, input: Record<string, unknown>, where: string, errs: string[]) {
  const channel = (k: string) => {
    if (k in input && !CHANNELS.includes(input[k] as string)) errs.push(`${where}: ${k} inválido`);
  };
  switch (type) {
    case "url":
      checkKeys(input, ["url"], ["url"], where, errs);
      if (!isStr(input.url)) errs.push(`${where}: url deve ser texto`);
      break;
    case "wallet":
      checkKeys(input, ["address", "chainId"], ["address", "chainId", "context_text", "context_channel"], where, errs);
      if (!isStr(input.address) || !ADDR.test(input.address)) errs.push(`${where}: address inválido`);
      if (!(input.chainId === null || Number.isInteger(input.chainId))) errs.push(`${where}: chainId inválido`);
      if ("context_text" in input && !isStr(input.context_text)) errs.push(`${where}: context_text inválido`);
      channel("context_channel");
      break;
    case "code_message":
      checkKeys(input, ["code", "channel", "claimed_sender", "message_text"], ["code", "channel", "claimed_sender", "message_text"], where, errs);
      for (const k of ["code", "claimed_sender", "message_text"]) if (!isStr(input[k])) errs.push(`${where}: ${k} deve ser texto`);
      channel("channel");
      break;
    case "message":
      checkKeys(input, ["channel", "claimed_sender", "text", "links"], ["channel", "claimed_sender", "text", "links"], where, errs);
      for (const k of ["claimed_sender", "text"]) if (!isStr(input[k])) errs.push(`${where}: ${k} deve ser texto`);
      if (!Array.isArray(input.links) || !input.links.every(isStr)) errs.push(`${where}: links inválido`);
      channel("channel");
      break;
    case "erc20_tx":
      checkKeys(input, ["chainId", "from", "to", "value", "data"], ["chainId", "from", "to", "value", "data", "context_text", "context_channel"], where, errs);
      if (!Number.isInteger(input.chainId)) errs.push(`${where}: chainId inválido`);
      for (const k of ["from", "to"]) if (!isStr(input[k]) || !ADDR.test(input[k] as string)) errs.push(`${where}: ${k} inválido`);
      if (!isStr(input.value) || !/^[0-9]+$/.test(input.value)) errs.push(`${where}: value inválido`);
      if (!isStr(input.data) || !/^0x([0-9a-f]{2})*$/.test(input.data)) errs.push(`${where}: data inválido`);
      if ("context_text" in input && !isStr(input.context_text)) errs.push(`${where}: context_text inválido`);
      channel("context_channel");
      break;
  }
}

function validateExpected(c: Record<string, unknown>, where: string, errs: string[]) {
  const e = c.expected;
  if (!isObj(e)) {
    errs.push(`${where}: expected inválido`);
    return;
  }
  const keys = ["output", "acceptable_outputs", "provenance", "code_lookup", "text_match", "se_indicators", "tx"];
  checkKeys(e, keys, keys, `${where}.expected`, errs);
  if (!OUTPUTS.includes(e.output as Output)) errs.push(`${where}: expected.output inválido`);
  const acc = e.acceptable_outputs;
  if (!Array.isArray(acc) || acc.length === 0 || new Set(acc).size !== acc.length || !acc.every((o) => OUTPUTS.includes(o as Output))) {
    errs.push(`${where}: acceptable_outputs inválido`);
  } else if (c.label === "malicioso" && !acc.every((o) => o === "ALERTA" || o === "PERIGO")) {
    errs.push(`${where}: malicioso só aceita ALERTA ou PERIGO`);
  }
  if (!PROVENANCE.includes(e.provenance as string)) errs.push(`${where}: provenance inválido`);
  if (!CODE_LOOKUP.includes(e.code_lookup as string)) errs.push(`${where}: code_lookup inválido`);
  if (!TEXT_MATCH.includes(e.text_match as string)) errs.push(`${where}: text_match inválido`);
  const se = e.se_indicators;
  if (!Array.isArray(se) || new Set(se).size !== se.length || !se.every((s) => (SE as readonly string[]).includes(s as string))) {
    errs.push(`${where}: se_indicators inválido`);
  }
  if (e.tx !== null) {
    if (!isObj(e.tx)) errs.push(`${where}: expected.tx inválido`);
    else {
      const tk = ["decoded_function", "params", "risk", "explicacao_esperada"];
      checkKeys(e.tx, tk, tk, `${where}.expected.tx`, errs);
      if (![null, "transfer", "approve", "transferFrom"].includes(e.tx.decoded_function as string | null)) errs.push(`${where}: decoded_function inválido`);
      if (!isObj(e.tx.params)) errs.push(`${where}: tx.params inválido`);
      if (!TX_RISK.includes(e.tx.risk as string)) errs.push(`${where}: tx.risk inválido`);
      if (!isStr(e.tx.explicacao_esperada)) errs.push(`${where}: explicacao_esperada inválido`);
    }
  } else if (c.input_type === "erc20_tx") {
    errs.push(`${where}: erc20_tx exige expected.tx`);
  }
}

/** Valida um caso contra o schema do dataset. Retorna a lista de problemas (vazia = válido). */
export function validateCaseSchema(raw: unknown, index: number): string[] {
  const errs: string[] = [];
  const where = `linha ${index + 1}`;
  if (!isObj(raw)) return [`${where}: não é um objeto`];
  const keys = ["id", "split", "dataset_version", "input_type", "input", "scenario", "tags", "label", "label_rationale", "expected", "difficulty", "origin"];
  checkKeys(raw, keys, keys, where, errs);
  if (!isStr(raw.id) || !/^(DEV-[0-9]{2}|EVAL-[0-9]{2})$/.test(raw.id)) errs.push(`${where}: id inválido`);
  if (!["dev", "eval"].includes(raw.split as string)) errs.push(`${where}: split inválido`);
  if (raw.dataset_version !== DATASET_VERSION) errs.push(`${where}: dataset_version deve ser ${DATASET_VERSION}`);
  if (!INPUT_TYPES.includes(raw.input_type as (typeof INPUT_TYPES)[number])) errs.push(`${where}: input_type inválido`);
  if (!isObj(raw.input)) errs.push(`${where}: input deve ser objeto`);
  else validateInput(raw.input_type as string, raw.input, where, errs);
  if (!isStr(raw.scenario) || raw.scenario.length < 5) errs.push(`${where}: scenario inválido`);
  if (!Array.isArray(raw.tags) || raw.tags.length === 0 || new Set(raw.tags).size !== raw.tags.length || !raw.tags.every((t) => isStr(t) && /^[a-z0-9_]+$/.test(t))) {
    errs.push(`${where}: tags inválido`);
  }
  if (!LABELS.includes(raw.label as Label)) errs.push(`${where}: label inválido`);
  if (!isStr(raw.label_rationale) || raw.label_rationale.length < 10) errs.push(`${where}: label_rationale inválido`);
  if (!["facil", "media", "dificil"].includes(raw.difficulty as string)) errs.push(`${where}: difficulty inválido`);
  const o = raw.origin;
  if (!isObj(o)) errs.push(`${where}: origin inválido`);
  else {
    const ok = ["generator", "model_family", "human_label_review", "independent_of_rule_author"];
    checkKeys(o, ok, ok, `${where}.origin`, errs);
    if (o.generator !== "LLM" || !isStr(o.model_family) || typeof o.human_label_review !== "boolean" || typeof o.independent_of_rule_author !== "boolean") {
      errs.push(`${where}: origin inválido`);
    }
  }
  validateExpected(raw, where, errs);
  return errs;
}

function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  return JSON.stringify(v);
}

export interface SetRequirements {
  split: string;
  count: number;
  idPattern: RegExp;
}

/** Valida o conjunto: schema de cada caso, versão, split, quantidade, ids e entradas duplicadas. */
export function validateCaseSet(raws: unknown[], req: SetRequirements): { cases: EvalCase[]; errors: string[] } {
  const errors: string[] = [];
  raws.forEach((r, i) => errors.push(...validateCaseSchema(r, i)));
  if (raws.length !== req.count) errors.push(`quantidade de casos: esperado ${req.count}, recebido ${raws.length}`);
  const ids = new Map<string, number>();
  const inputs = new Map<string, string>();
  raws.forEach((r, i) => {
    if (!isObj(r)) return;
    if (r.split !== req.split) errors.push(`linha ${i + 1}: split "${String(r.split)}" diferente de "${req.split}"`);
    if (isStr(r.id)) {
      if (!req.idPattern.test(r.id)) errors.push(`linha ${i + 1}: id ${r.id} fora do padrão do conjunto`);
      if (ids.has(r.id)) errors.push(`identificador duplicado: ${r.id} (linhas ${(ids.get(r.id) as number) + 1} e ${i + 1})`);
      else ids.set(r.id, i);
    }
    const key = canonical({ t: r.input_type, i: r.input });
    if (inputs.has(key)) errors.push(`entrada duplicada: ${String(r.id)} repete ${inputs.get(key)}`);
    else inputs.set(key, String(r.id));
  });
  return { cases: errors.length === 0 ? (raws as EvalCase[]) : [], errors };
}

/** Lê JSONL estrito (uma linha = um objeto JSON; linhas vazias só no fim). */
export function parseJsonl(text: string): unknown[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n");
  return lines.map((l, i) => {
    try {
      return JSON.parse(l);
    } catch {
      throw new Error(`linha ${i + 1}: JSON inválido`);
    }
  });
}

/** Visão do classificador: só id (para rastreio), input_type e input. */
export function classifierView(c: EvalCase): DatasetCase {
  return { id: c.id, input_type: c.input_type, input: structuredClone(c.input) };
}

// ───────────────────────────── Integridade ─────────────────────────────

export const sha256Hex = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex");

export function frozenEntries(doc = readFileSync(join(REPO_ROOT, "docs", "human-shield", "CONGELAMENTO.md"), "utf8")) {
  return [...doc.matchAll(/^([0-9a-f]{64}) {2}(\S+)$/gm)].map(([, hash, file]) => ({ hash: hash as string, file: file as string }));
}

/** Confere os hashes congelados. `read` é injetável para testar adulteração sem tocar nos arquivos. */
export function checkFrozen(entries = frozenEntries(), read = (f: string) => readFileSync(join(REPO_ROOT, f))) {
  const mismatches = entries.filter((e) => sha256Hex(read(e.file)) !== e.hash).map((e) => e.file);
  return { ok: entries.length === 13 && mismatches.length === 0, count: entries.length, mismatches };
}

// ───────────────────────────── Métricas ─────────────────────────────

export interface Proportion {
  k: number;
  n: number;
  value: number | null; // null = não aplicável (denominador zero)
  wilson95: [number, number] | null;
}

/** Intervalo de Wilson (95%, z = 1,959964). n = 0 → não aplicável. */
export function wilson(k: number, n: number, z = 1.959963984540054): [number, number] | null {
  if (n === 0) return null;
  const p = k / n;
  const den = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

export function prop(k: number, n: number): Proportion {
  return { k, n, value: n === 0 ? null : k / n, wilson95: wilson(k, n) };
}

export interface ScoredRow {
  id: string;
  label: Label;
  output: Output;
  expected: Expected;
  got: {
    provenance: string;
    code_lookup: string;
    text_match: string;
    se_indicators: string[];
    tx: { decoded_function: string | null; risk: string } | null;
  };
}

const detected = (o: Output) => o === "ALERTA" || o === "PERIGO";

export function computeMetrics(rows: ScoredRow[]) {
  const matrix = Object.fromEntries(LABELS.map((l) => [l, Object.fromEntries(OUTPUTS.map((o) => [o, 0]))])) as Record<Label, Record<Output, number>>;
  for (const r of rows) matrix[r.label][r.output] += 1;
  const of = (l: Label) => rows.filter((r) => r.label === l);
  const mal = of("malicioso");
  const leg = of("legitimo");
  const amb = of("ambiguo");
  const count = (rs: ScoredRow[], f: (r: ScoredRow) => boolean) => rs.filter(f).length;
  const adequate = (r: ScoredRow) => r.expected.acceptable_outputs.includes(r.output);
  const nonAbst = (rs: ScoredRow[]) => rs.filter((r) => r.output !== "ABSTEM");

  const perClass = Object.fromEntries(
    LABELS.map((l) => {
      const rs = of(l);
      const abst = rs.filter((r) => r.output === "ABSTEM");
      return [
        l,
        {
          total: rs.length,
          adequate: prop(count(rs, adequate), rs.length),
          coverage: prop(rs.length - abst.length, rs.length),
          abstention: prop(abst.length, rs.length),
          abstentionAccepted: abst.filter(adequate).length,
          abstentionNotAccepted: abst.filter((r) => !adequate(r)).length,
        },
      ];
    }),
  ) as Record<Label, { total: number; adequate: Proportion; coverage: Proportion; abstention: Proportion; abstentionAccepted: number; abstentionNotAccepted: number }>;

  const agree = (pick: (r: ScoredRow) => [string, string]) => {
    const applicable = rows.filter((r) => pick(r)[0] !== "NAO_APLICAVEL");
    return {
      all: prop(count(rows, (r) => pick(r)[0] === pick(r)[1]), rows.length),
      applicable: prop(count(applicable, (r) => pick(r)[0] === pick(r)[1]), applicable.length),
    };
  };
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (const r of rows) {
    const exp = new Set(r.expected.se_indicators);
    const got = new Set(r.got.se_indicators);
    for (const g of got) {
      if (exp.has(g)) tp += 1;
      else fp += 1;
    }
    for (const e of exp) if (!got.has(e)) fn += 1;
  }
  const txRows = rows.filter((r) => r.expected.tx !== null);
  const legAlerts = leg.filter((r) => detected(r.output));

  return {
    protocol: PROTOCOL_VERSION,
    n: rows.length,
    confusionMatrix: matrix,
    sensitivityGlobal: prop(count(mal, (r) => detected(r.output)), mal.length),
    sensitivityConditional: prop(count(nonAbst(mal), (r) => detected(r.output)), nonAbst(mal).length),
    nonDetectionGlobal: prop(count(mal, (r) => !detected(r.output)), mal.length),
    falseReassurance: prop(count(mal, (r) => r.output === "OK"), mal.length),
    legitimateAlertRateRaw: prop(legAlerts.length, leg.length),
    legitimateAlertsInadequate: prop(count(legAlerts, (r) => !adequate(r)), leg.length),
    legitimateAlertsPreventiveAccepted: legAlerts.filter(adequate).length,
    specificityConditional: prop(count(nonAbst(leg), (r) => r.output === "OK"), nonAbst(leg).length),
    legitimateOkRate: prop(count(leg, (r) => r.output === "OK"), leg.length),
    perClass,
    ambiguousAdequacy: prop(count(amb, adequate), amb.length),
    exactAccuracy: prop(count(rows, (r) => r.output === r.expected.output), rows.length),
    acceptableAccuracy: prop(count(rows, adequate), rows.length),
    agreement: {
      provenance: agree((r) => [r.expected.provenance, r.got.provenance]),
      codeLookup: agree((r) => [r.expected.code_lookup, r.got.code_lookup]),
      messageComparison: agree((r) => [r.expected.text_match, r.got.text_match]),
      seIndicatorsExactSet: prop(count(rows, (r) => canonical([...r.expected.se_indicators].sort()) === canonical([...r.got.se_indicators].sort())), rows.length),
      seIndicatorsMicro: { tp, fp, fn, precision: prop(tp, tp + fp), recall: prop(tp, tp + fn) },
      txRisk: prop(count(txRows, (r) => r.got.tx?.risk === r.expected.tx?.risk), txRows.length),
      txFunction: prop(count(txRows, (r) => (r.got.tx?.decoded_function ?? null) === r.expected.tx?.decoded_function), txRows.length),
    },
  };
}
export type Metrics = ReturnType<typeof computeMetrics>;

// ───────────────────────────── Execução ─────────────────────────────

/** Classifica cada caso pela visão restrita e monta as linhas pontuadas (gabarito só aqui). */
export async function scoreCases(cases: EvalCase[]): Promise<ScoredRow[]> {
  const env = await buildEp03Env();
  const rows: ScoredRow[] = [];
  for (const c of cases) {
    const { out } = await runCase(classifierView(c), env.deps());
    rows.push({
      id: c.id,
      label: c.label,
      output: out.output as Output,
      expected: c.expected,
      got: {
        provenance: out.provenance,
        code_lookup: out.code_lookup,
        text_match: out.text_match,
        se_indicators: out.se_indicators,
        tx: out.tx ? { decoded_function: out.tx.decoded_function, risk: out.tx.risk } : null,
      },
    });
  }
  return rows;
}

export async function runDevMode() {
  const raws = parseJsonl(readFileSync(join(DATASET_DIR, "dev", "dev.jsonl"), "utf8"));
  const { cases, errors } = validateCaseSet(raws, DEV_REQUIREMENTS);
  if (errors.length > 0) throw new Error(`conjunto DEV inválido: ${errors.join("; ")}`);
  const rows = await scoreCases(cases);
  return { mode: "DESENVOLVIMENTO (não é avaliação)", rows, metrics: computeMetrics(rows) };
}

export interface FinalOptions {
  file: string;
  expectedSha256: string;
  authorizationRef: string;
  confirm: string;
  outFile?: string;
  attemptsLog?: string;
  frozen?: () => ReturnType<typeof checkFrozen>;
  now?: () => Date;
}

const DEFAULT_OUT = join(REPO_ROOT, "evidence", "ep03", "eval-run.json");
const DEFAULT_LOG = join(REPO_ROOT, "evidence", "ep03", "eval-attempts.jsonl");

/** Avaliação final. Todas as exigências são fixas; nenhuma é relaxável por parâmetro. */
export async function runFinal(opts: FinalOptions) {
  const log = opts.attemptsLog ?? DEFAULT_LOG;
  const now = opts.now ?? (() => new Date());
  const record = (status: string, detail: string, fileSha256?: string) => {
    mkdirSync(dirname(log), { recursive: true });
    appendFileSync(log, `${JSON.stringify({ at: now().toISOString(), protocol: PROTOCOL_VERSION, status, detail, fileSha256: fileSha256 ?? null, authorizationRef: opts.authorizationRef || null })}\n`);
  };
  const refuse = (detail: string, sha?: string): never => {
    record("RECUSADA", detail, sha);
    throw new Error(`avaliação recusada: ${detail}`);
  };

  if (opts.confirm !== FINAL_CONFIRMATION) refuse("confirmação explícita ausente ou incorreta");
  if (!opts.authorizationRef || opts.authorizationRef.trim().length < 3) refuse("referência da autorização ausente");
  if (!/^[0-9a-f]{64}$/.test(opts.expectedSha256)) refuse("--expected-sha256 ausente ou malformado");
  if (!existsSync(opts.file)) refuse("arquivo de avaliação não encontrado");
  const bytes = readFileSync(opts.file);
  const sha = sha256Hex(bytes);
  if (sha !== opts.expectedSha256) refuse(`hash do arquivo (${sha}) diferente do informado`, sha);
  const frozen = (opts.frozen ?? (() => checkFrozen()))();
  if (!frozen.ok) refuse(`regras congeladas alteradas ou incompletas (${frozen.count} entradas; divergentes: ${frozen.mismatches.join(", ") || "nenhuma"})`, sha);

  let raws: unknown[];
  try {
    raws = parseJsonl(bytes.toString("utf8"));
  } catch (err) {
    return refuse((err as Error).message, sha);
  }
  const { cases, errors } = validateCaseSet(raws, FINAL_REQUIREMENTS);
  if (errors.length > 0) refuse(`conjunto inválido: ${errors.slice(0, 10).join("; ")}${errors.length > 10 ? ` (+${errors.length - 10})` : ""}`, sha);

  record("INICIADA", `${cases.length} casos validados`, sha);
  let rows: ScoredRow[];
  try {
    rows = await scoreCases(cases);
  } catch (err) {
    record("FALHA_TECNICA", (err as Error).message, sha);
    throw err;
  }
  const metrics = computeMetrics(rows);
  const result = {
    schema: "aegis.eval-run/v1",
    protocol: PROTOCOL_VERSION,
    datasetVersion: DATASET_VERSION,
    evalFileSha256: sha,
    authorizationRef: opts.authorizationRef,
    executorSha256: sha256Hex(readFileSync(join(REPO_ROOT, "tools", "dataset", "run-eval.ts"))),
    frozenFiles: frozenEntries(),
    timestamp: now().toISOString(),
    rows: rows.map((r) => ({ id: r.id, label: r.label, output: r.output, expectedOutput: r.expected.output, acceptable: r.expected.acceptable_outputs.includes(r.output), got: r.got })),
    metrics,
    limitations: [
      "Casos sintéticos de origem LLM, sem independência em relação ao autor das regras.",
      "Amostra pequena: intervalos de Wilson largos; não estima eficácia contra golpes reais.",
    ],
  };
  const out = opts.outFile ?? DEFAULT_OUT;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
  record("CONCLUIDA", `resultado em ${out}`, sha);
  return result;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1]?.endsWith("run-eval.ts")) {
  if (process.argv.includes("--dev")) {
    const r = await runDevMode();
    console.log(JSON.stringify({ mode: r.mode, metrics: r.metrics }, null, 2));
  } else if (process.argv.includes("--final")) {
    const r = await runFinal({
      file: arg("--final") ?? "",
      expectedSha256: arg("--expected-sha256") ?? "",
      authorizationRef: arg("--authorization-ref") ?? "",
      confirm: arg("--confirm") ?? "",
    });
    console.log(`avaliação concluída: ${r.rows.length} casos; resultado em evidence/ep03/eval-run.json`);
  } else {
    console.error("uso: --dev | --final <arquivo> --expected-sha256 <hex> --authorization-ref <ref> --confirm \"AUTORIZO A AVALIACAO EP03\"");
    process.exit(2);
  }
}
