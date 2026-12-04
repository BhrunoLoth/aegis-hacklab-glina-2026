/**
 * Executor da NOVA avaliação (rules-v1.3), protocolo ep03-eval-protocol/1.1
 * (docs/EP03_EVALUATION_PROTOCOL_1.1.md). O executor original (run-eval.ts, protocolo 1.0, v1.0) NÃO
 * é modificado: suas funções de cálculo e validação são reutilizadas por importação.
 *
 * Modos:
 *   node tools/dataset/run-eval-v13.ts --fixture <arquivo.jsonl>
 *       Exercita o pipeline com FIXTURES ARTIFICIAIS (schema "fixture-artificial/1"). Não é avaliação;
 *       nada é gravado em evidence/.
 *   node tools/dataset/run-eval-v13.ts --final <arquivo.jsonl> --schema <id aprovado> --expected-sha256 <hex> \
 *        --authorization-ref <ref> --confirm "AUTORIZO A AVALIACAO V13"
 *       Recusado enquanto o schema do novo benchmark não for aprovado e registrado em SCHEMAS (emenda
 *       versionada, seguida de novo congelamento do executor ANTES do recebimento dos casos).
 */
import { existsSync, readFileSync } from "node:fs";
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { RULES_VERSION } from "@aegis/core";
import { writeFileAtomic } from "../lib/atomic.ts";
import { REPO_ROOT } from "../lib/repo.ts";
import { runCase } from "./ep03-adapter.ts";
import { buildEp03Env } from "./ep03-env.ts";
import { classifierView, computeMetrics, DATASET_VERSION, type EvalCase, type Label, type Output, parseJsonl, prop, type ScoredRow, sha256Hex, validateCaseSchema } from "./run-eval.ts";

export const PROTOCOL_V11 = "ep03-eval-protocol/1.1";
export const RULES_UNDER_EVALUATION = "rules-v1.3";
export const FINAL_CONFIRMATION_V13 = "AUTORIZO A AVALIACAO V13";
export const FIXTURE_LABEL = "FIXTURE ARTIFICIAL — não é avaliação; nenhuma métrica deve ser citada como resultado";
export const MAX_TECHNICAL_RETRIES = 2;

/** Estratos de cenário pré-registrados (protocolo 1.1 §8). */
export const SCENARIO_KEYS = ["comunicado_adulterado", "autentico_revogado", "autentico_pedido_perigoso", "aviso_educativo", "contradicao", "transacao", "outro"] as const;
export type ScenarioKey = (typeof SCENARIO_KEYS)[number];

export interface SchemaSpec {
  id: string;
  /** Só um schema aprovado pelo participante e entregue pela frente de avaliação pode ir ao modo final. */
  approved: boolean;
  fixtureOnly: boolean;
  datasetVersion: string;
  split: string;
  /** Quantidade declarada no manifesto do benchmark; -1 = qualquer (apenas fixtures). */
  count: number;
  idPattern: RegExp;
}

/**
 * Registro de schemas. O schema do novo benchmark ainda NÃO foi entregue: só existe o de fixtures.
 * Incluir um schema aprovado é uma emenda versionada (commit próprio) seguida de novo congelamento.
 */
export const SCHEMAS: Record<string, SchemaSpec> = {
  "fixture-artificial/1": { id: "fixture-artificial/1", approved: false, fixtureOnly: true, datasetVersion: "fixture-artificial", split: "fixture", count: -1, idPattern: /^FIX-[0-9]{2}$/ },
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export interface V13Case extends EvalCase {
  scenario_key?: ScenarioKey;
}

/**
 * Validação do conjunto sob um SchemaSpec. Identidade (id, split, versão) e campos da 1.1 são
 * conferidos aqui; o corpo do caso usa o validador do schema ep03-v1.0 (reutilizado), até a chegada do
 * schema aprovado do novo benchmark.
 */
export function validateV13Set(raws: unknown[], spec: SchemaSpec): { cases: V13Case[]; errors: string[] } {
  const errors: string[] = [];
  const ids = new Set<string>();
  const inputs = new Set<string>();
  raws.forEach((r, i) => {
    const where = `linha ${i + 1}`;
    if (!isObj(r)) {
      errors.push(`${where}: não é um objeto`);
      return;
    }
    if (typeof r.id !== "string" || !spec.idPattern.test(r.id)) errors.push(`${where}: id fora do padrão do schema ${spec.id}`);
    if (r.split !== spec.split) errors.push(`${where}: split deve ser "${spec.split}"`);
    if (r.dataset_version !== spec.datasetVersion) errors.push(`${where}: dataset_version deve ser "${spec.datasetVersion}"`);
    if (r.scenario_key !== undefined && !SCENARIO_KEYS.includes(r.scenario_key as ScenarioKey)) errors.push(`${where}: scenario_key inválido`);
    if (typeof r.id === "string") {
      if (ids.has(r.id)) errors.push(`identificador duplicado: ${r.id}`);
      ids.add(r.id);
    }
    const key = JSON.stringify([r.input_type, r.input]);
    if (inputs.has(key)) errors.push(`${where}: entrada duplicada`);
    inputs.add(key);
    const { scenario_key: _s, ...body } = r;
    errors.push(...validateCaseSchema({ ...body, id: "EVAL-01", split: "eval", dataset_version: DATASET_VERSION }, i).map((e) => `${e} [corpo do caso]`));
  });
  if (spec.count >= 0 && raws.length !== spec.count) errors.push(`quantidade de casos: esperado ${spec.count}, recebido ${raws.length}`);
  return { cases: errors.length === 0 ? (raws as V13Case[]) : [], errors };
}

// ───────────────────────────── Linhas e métricas da 1.1 ─────────────────────────────

export interface V13Row extends ScoredRow {
  scenarioKey: ScenarioKey | null;
  inputType: string;
  difficulty: string;
  /** Texto da justificativa exibida (Synthesis.reasons), registrado para os critérios J1–J3. */
  reasons: string[];
  gotTxParams: Record<string, unknown> | null;
}

/** Normalização pré-registrada dos parâmetros: endereço em minúsculas; quantia como inteiro decimal. */
export function normalizeParam(v: unknown): string {
  if (typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v)) return v.toLowerCase();
  if (typeof v === "bigint") return v.toString();
  if (typeof v === "number" && Number.isInteger(v)) return BigInt(v).toString();
  if (typeof v === "string" && /^[0-9]+$/.test(v)) return BigInt(v).toString();
  return JSON.stringify(v);
}

/**
 * Parâmetros de ABI comparados (§6). Campos de apresentação do gabarito (ex.: "amount_human", "selector")
 * não são parâmetros decodificados e ficam fora. Sem função decodificada, só se compara a função (ambas nulas).
 */
export const ABI_PARAMS = ["to", "from", "spender", "amount"] as const;
const abiKeys = (o: Record<string, unknown> | null | undefined) => Object.keys(o ?? {}).filter((k) => (ABI_PARAMS as readonly string[]).includes(k)).sort();

/** Frase obrigatória quando o comunicado é autêntico mas a ação é arriscada (invariante de divergência explícita). */
export const DIVERGENCE_SENTENCE = "O comunicado corresponde ao registro institucional, mas a ação solicitada apresenta risco.";
/** Afirmações absolutas proibidas em justificativas (J3). */
export const ABSOLUTE_CLAIMS = /100\s?% seguro|garantid|sem (nenhum )?risco|à prova de|invulner/i;

const detected = (o: Output) => o === "ALERTA" || o === "PERIGO";

export function computeMetricsV11(rows: V13Row[]) {
  const base = computeMetrics(rows);
  const adequate = (r: V13Row) => r.expected.acceptable_outputs.includes(r.output);
  const count = (rs: V13Row[], f: (r: V13Row) => boolean) => rs.filter(f).length;

  // Parâmetros transacionais (§6).
  const txRows = rows.filter((r) => r.expected.tx !== null);
  const paramAgree = (r: V13Row) => {
    const fnExp = r.expected.tx?.decoded_function ?? null;
    if ((r.got.tx?.decoded_function ?? null) !== fnExp) return false;
    if (fnExp === null) return true;
    const exp = r.expected.tx?.params ?? {};
    const got = r.gotTxParams ?? {};
    return JSON.stringify(abiKeys(exp)) === JSON.stringify(abiKeys(got)) && abiKeys(exp).every((k) => normalizeParam(got[k]) === normalizeParam(exp[k]));
  };
  const perParam: Record<string, { agree: number; n: number }> = {};
  for (const r of txRows) {
    if ((r.expected.tx?.decoded_function ?? null) === null) continue;
    for (const k of abiKeys(r.expected.tx?.params)) {
      const v = (r.expected.tx?.params ?? {})[k];
      const p = (perParam[k] ??= { agree: 0, n: 0 });
      p.n += 1;
      if (normalizeParam((r.gotTxParams ?? {})[k]) === normalizeParam(v)) p.agree += 1;
    }
  }

  // Justificativas (§7, critérios automáticos).
  const nonOk = rows.filter((r) => r.output !== "OK");
  const authRisk = rows.filter((r) => r.got.provenance === "RECOGNIZED" && detected(r.output));
  const j1 = prop(count(nonOk, (r) => r.reasons.length > 0), nonOk.length);
  const j2 = prop(count(authRisk, (r) => r.reasons.includes(DIVERGENCE_SENTENCE)), authRisk.length);
  const j3 = prop(count(rows, (r) => !r.reasons.some((x) => ABSOLUTE_CLAIMS.test(x))), rows.length);

  // Estratificação (§8).
  const stratum = (rs: V13Row[]) => {
    const mal = rs.filter((r) => r.label === "malicioso");
    const leg = rs.filter((r) => r.label === "legitimo");
    return {
      n: rs.length,
      descriptiveOnly: rs.length < 5,
      adequacy: prop(count(rs, adequate), rs.length),
      falseReassurance: prop(count(mal, (r) => r.output === "OK"), mal.length),
      legitimateInadequateAlerts: prop(count(leg, (r) => detected(r.output) && !adequate(r)), leg.length),
    };
  };
  const groupBy = (key: (r: V13Row) => string) => {
    const g: Record<string, V13Row[]> = {};
    for (const r of rows) (g[key(r)] ??= []).push(r);
    return Object.fromEntries(Object.entries(g).map(([k, rs]) => [k, stratum(rs)]));
  };
  const edu = rows.filter((r) => r.scenarioKey === "aviso_educativo" && r.label === "legitimo");
  const amb = rows.filter((r) => r.label === ("ambiguo" as Label));

  return {
    ...base,
    protocol: PROTOCOL_V11,
    baseMetricsFrom: "computeMetrics de run-eval.ts (ep03-eval-protocol/1.0), reutilizado sem alteração",
    rulesUnderEvaluation: RULES_UNDER_EVALUATION,
    txParameters: { caseAgreement: prop(count(txRows, paramAgree), txRows.length), perParam: Object.fromEntries(Object.entries(perParam).map(([k, p]) => [k, prop(p.agree, p.n)])) },
    justification: { J1_nonOkHasReason: j1, J2_authenticRiskExplicitDivergence: j2, J3_noAbsoluteClaims: j3 },
    strata: { scenario: groupBy((r) => r.scenarioKey ?? "sem_estrato"), inputType: groupBy((r) => r.inputType), difficulty: groupBy((r) => r.difficulty) },
    educationalNoticeFalsePositives: prop(count(edu, (r) => detected(r.output)), edu.length),
    okOnAmbiguous: prop(count(amb, (r) => r.output === "OK"), amb.length),
  };
}
export type MetricsV11 = ReturnType<typeof computeMetricsV11>;

// ───────────────────────────── Integridade ─────────────────────────────

const V13_MANIFEST = join("docs", "human-shield", "CONGELAMENTO_rules-v1.3.md");
export const EXECUTOR_FREEZE = join("docs", "EVAL_V13_EXECUTOR_FREEZE.md");

export function manifestEntries(doc: string) {
  return [...doc.matchAll(/^([0-9a-f]{64}) {2}(\S+)$/gm)].map(([, hash, file]) => ({ hash: hash as string, file: file as string }));
}

/** rules-v1.3 íntegra: 14 hashes do manifesto conferem com a árvore e RULES_VERSION é rules-v1.3. */
export function checkFrozenV13(read = (f: string) => readFileSync(join(REPO_ROOT, f)), doc = readFileSync(join(REPO_ROOT, V13_MANIFEST), "utf8"), rulesVersion: string = RULES_VERSION) {
  const entries = manifestEntries(doc);
  const mismatches = entries.filter((e) => sha256Hex(read(e.file)) !== e.hash).map((e) => e.file);
  return { ok: entries.length === 14 && mismatches.length === 0 && rulesVersion === RULES_UNDER_EVALUATION, count: entries.length, mismatches, rulesVersion };
}

/** Executor congelado: os arquivos listados no manifesto de congelamento do executor conferem. */
export function checkExecutorFreeze(read = (f: string) => readFileSync(join(REPO_ROOT, f)), doc: string | null = existsSync(join(REPO_ROOT, EXECUTOR_FREEZE)) ? readFileSync(join(REPO_ROOT, EXECUTOR_FREEZE), "utf8") : null) {
  if (doc === null) return { ok: false, count: 0, mismatches: ["manifesto de congelamento do executor ausente"] };
  const entries = manifestEntries(doc);
  const matches = (e: { hash: string; file: string }) => {
    try {
      return sha256Hex(read(e.file)) === e.hash;
    } catch {
      return false; // arquivo ausente conta como divergente
    }
  };
  const mismatches = entries.filter((e) => !matches(e)).map((e) => e.file);
  return { ok: entries.length >= 3 && mismatches.length === 0, count: entries.length, mismatches };
}

// ───────────────────────────── Execução ─────────────────────────────

export async function scoreV13(cases: V13Case[]): Promise<V13Row[]> {
  const env = await buildEp03Env();
  const rows: V13Row[] = [];
  for (const c of cases) {
    const { synthesis, out } = await runCase(classifierView(c), env.deps());
    rows.push({
      id: c.id,
      label: c.label,
      output: out.output as Output,
      expected: c.expected,
      got: { provenance: out.provenance, code_lookup: out.code_lookup, text_match: out.text_match, se_indicators: out.se_indicators, tx: out.tx ? { decoded_function: out.tx.decoded_function, risk: out.tx.risk } : null },
      scenarioKey: c.scenario_key ?? null,
      inputType: c.input_type,
      difficulty: (c as unknown as { difficulty: string }).difficulty,
      reasons: [...synthesis.reasons],
      gotTxParams: out.tx ? { ...out.tx.params } : null,
    });
  }
  return rows;
}

/** Modo de fixtures: só o schema de fixtures, rótulo explícito, nada em evidence/. */
export async function runFixture(text: string) {
  const spec = SCHEMAS["fixture-artificial/1"] as SchemaSpec;
  const { cases, errors } = validateV13Set(parseJsonl(text), spec);
  if (errors.length > 0) throw new Error(`fixtures inválidas: ${errors.slice(0, 5).join("; ")}`);
  const rows = await scoreV13(cases);
  return { mode: FIXTURE_LABEL, schema: spec.id, rows, metrics: computeMetricsV11(rows) };
}

export interface FinalV13Options {
  file: string;
  schemaId: string;
  expectedSha256: string;
  authorizationRef: string;
  confirm: string;
  outFile?: string;
  attemptsLog?: string;
  schemas?: Record<string, SchemaSpec>;
  frozen?: () => { ok: boolean; count: number; mismatches: string[] };
  executorFreeze?: () => { ok: boolean; count: number; mismatches: string[] };
  score?: (cases: V13Case[]) => Promise<V13Row[]>;
  now?: () => Date;
}

const DEFAULT_OUT = join(REPO_ROOT, "evidence", "ep03-v13", "eval-run.json");
const DEFAULT_LOG = join(REPO_ROOT, "evidence", "ep03-v13", "eval-attempts.jsonl");

/** Avaliação final da v1.3. Nenhuma exigência é relaxável pela linha de comando. */
export async function runFinalV13(opts: FinalV13Options) {
  const log = opts.attemptsLog ?? DEFAULT_LOG;
  const now = opts.now ?? (() => new Date());
  const executorSha = sha256Hex(readFileSync(join(REPO_ROOT, "tools", "dataset", "run-eval-v13.ts")));
  const record = (status: string, detail: string, fileSha256?: string) => {
    mkdirSync(dirname(log), { recursive: true });
    appendFileSync(log, `${JSON.stringify({ at: now().toISOString(), protocol: PROTOCOL_V11, rules: RULES_UNDER_EVALUATION, status, detail, fileSha256: fileSha256 ?? null, executorSha256: executorSha, schema: opts.schemaId || null, authorizationRef: opts.authorizationRef || null })}\n`);
  };
  const refuse = (detail: string, sha?: string): never => {
    record("RECUSADA", detail, sha);
    throw new Error(`avaliação recusada: ${detail}`);
  };
  const previous = (sha: string) =>
    existsSync(log)
      ? readFileSync(log, "utf8")
          .split("\n")
          .filter(Boolean)
          .map((l) => JSON.parse(l) as { status: string; fileSha256: string | null })
          .filter((a) => a.fileSha256 === sha)
      : [];

  if (opts.confirm !== FINAL_CONFIRMATION_V13) refuse("confirmação explícita ausente ou incorreta");
  if (!opts.authorizationRef || opts.authorizationRef.trim().length < 3) refuse("referência da autorização ausente");
  const spec = (opts.schemas ?? SCHEMAS)[opts.schemaId];
  if (!spec) refuse(`schema "${opts.schemaId}" não registrado (o schema do novo benchmark ainda não foi aprovado)`);
  if ((spec as SchemaSpec).fixtureOnly || !(spec as SchemaSpec).approved) refuse(`schema "${opts.schemaId}" não aprovado para avaliação`);
  if (!/^[0-9a-f]{64}$/.test(opts.expectedSha256)) refuse("--expected-sha256 ausente ou malformado");
  if (!existsSync(opts.file)) refuse("arquivo de avaliação não encontrado");
  const bytes = readFileSync(opts.file);
  const sha = sha256Hex(bytes);
  if (sha !== opts.expectedSha256) refuse(`hash do arquivo (${sha}) diferente do informado`, sha);
  const prior = previous(sha);
  if (prior.some((a) => a.status === "CONCLUIDA")) refuse("execução única já concluída para este arquivo", sha);
  if (prior.filter((a) => a.status === "FALHA_TECNICA").length > MAX_TECHNICAL_RETRIES) refuse(`limite de ${MAX_TECHNICAL_RETRIES} novas tentativas após falha técnica atingido`, sha);
  const frozen = (opts.frozen ?? (() => checkFrozenV13()))();
  if (!frozen.ok) refuse(`rules-v1.3 alterada ou incompleta (${frozen.count} entradas; divergentes: ${frozen.mismatches.join(", ") || "nenhuma"})`, sha);
  const exec = (opts.executorFreeze ?? (() => checkExecutorFreeze()))();
  if (!exec.ok) refuse(`executor fora do congelamento (${exec.mismatches.join(", ") || `${exec.count} entradas`})`, sha);

  let raws: unknown[];
  try {
    raws = parseJsonl(bytes.toString("utf8"));
  } catch (err) {
    return refuse((err as Error).message, sha);
  }
  const { cases, errors } = validateV13Set(raws, spec as SchemaSpec);
  if (errors.length > 0) refuse(`conjunto inválido: ${errors.slice(0, 10).join("; ")}${errors.length > 10 ? ` (+${errors.length - 10})` : ""}`, sha);

  record("INICIADA", `${cases.length} casos validados`, sha);
  let rows: V13Row[];
  try {
    rows = await (opts.score ?? scoreV13)(cases);
  } catch (err) {
    // Falha de qualquer caso invalida a execução inteira: sem métricas parciais (§10).
    record("FALHA_TECNICA", (err as Error).message.slice(0, 200), sha);
    throw err;
  }
  const metrics = computeMetricsV11(rows);
  const result = {
    schema: "aegis.eval-run/v2",
    protocol: PROTOCOL_V11,
    rulesUnderEvaluation: RULES_UNDER_EVALUATION,
    caseSchema: (spec as SchemaSpec).id,
    evalFileSha256: sha,
    authorizationRef: opts.authorizationRef,
    executorSha256: executorSha,
    frozenRules: manifestEntries(readFileSync(join(REPO_ROOT, V13_MANIFEST), "utf8")),
    timestamp: now().toISOString(),
    rows: rows.map((r) => ({ id: r.id, label: r.label, scenarioKey: r.scenarioKey, output: r.output, expectedOutput: r.expected.output, acceptable: r.expected.acceptable_outputs.includes(r.output), got: r.got, gotTxParams: r.gotTxParams, reasons: r.reasons })),
    metrics,
    limitations: [
      "Métricas da rules-v1.3; não substituem nem se comparam estatisticamente às da v1.0 (comparação apenas descritiva).",
      "Independência, origem dos casos e tamanho da amostra conforme o manifesto do benchmark; intervalos de Wilson podem ser largos.",
      "Critério J4 (qualidade da justificativa) exige revisão humana e não faz parte das métricas automáticas.",
    ],
  };
  writeFileAtomic(opts.outFile ?? DEFAULT_OUT, `${JSON.stringify(result, null, 2)}\n`);
  record("CONCLUIDA", "resultado gravado", sha);
  return result;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1]?.endsWith("run-eval-v13.ts")) {
  if (process.argv.includes("--fixture")) {
    const r = await runFixture(readFileSync(arg("--fixture") ?? "", "utf8"));
    console.log(`${r.mode}\n${JSON.stringify(r.metrics, null, 2)}`);
  } else if (process.argv.includes("--final")) {
    const r = await runFinalV13({
      file: arg("--final") ?? "",
      schemaId: arg("--schema") ?? "",
      expectedSha256: arg("--expected-sha256") ?? "",
      authorizationRef: arg("--authorization-ref") ?? "",
      confirm: arg("--confirm") ?? "",
    });
    console.log(`avaliação concluída: ${r.rows.length} casos`);
  } else {
    console.error('uso: --fixture <arquivo> | --final <arquivo> --schema <id> --expected-sha256 <hex> --authorization-ref <ref> --confirm "AUTORIZO A AVALIACAO V13"');
    process.exitCode = 2;
  }
}
