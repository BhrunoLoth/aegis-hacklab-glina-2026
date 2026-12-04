/**
 * Métricas do protocolo emendado ep03-eval-protocol/1.2 (emenda AEGIS-V13-EMENDA-1, a partir da auditoria
 * AEGIS_EVAL_V13_PROTOCOL_AUDIT.md). Preserva SEM redefinição:
 *  - as 16 métricas históricas (computeMetrics de run-eval.ts, protocolo 1.0);
 *  - os diagnósticos da 1.1 (computeMetricsV11 de run-eval-v13.ts), com os nomes originais.
 * Acrescenta, com nomes novos e denominadores próprios, as decisões da emenda. Nenhuma métrica automática
 * representa compreensão humana; J3 contextual e J4 só existem se houver revisão humana registrada.
 */
import { prop, type Proportion } from "../run-eval.ts";
import { ABSOLUTE_CLAIMS, ABI_PARAMS, computeMetricsV11, DIVERGENCE_SENTENCE, normalizeParam, type V13Row } from "../run-eval-v13.ts";
import type { ScoredRowV13 } from "./score.ts";

export const PROTOCOL_V12 = "ep03-eval-protocol/1.2";
export const AMENDMENT_ID = "AEGIS-V13-EMENDA-1";
export const DESCRIPTIVE_N = 5;

/** Proporção com marca descritiva por denominador efetivo (n < 5) e "não aplicável" quando n = 0. */
export interface PropD extends Proportion {
  descriptiveOnly: boolean;
  notApplicable: boolean;
}
export const propD = (k: number, n: number): PropD => ({ ...prop(k, n), descriptiveOnly: n > 0 && n < DESCRIPTIVE_N, notApplicable: n === 0 });

const detected = (o: string) => o === "ALERTA" || o === "PERIGO";
const adequate = (r: ScoredRowV13) => r.expected.acceptable_outputs.includes(r.output);
const count = <T>(rs: T[], f: (r: T) => boolean) => rs.filter(f).length;

/** Leitura humana contextual de J3 (opcional): uma categoria por caso, registrada por revisor humano. */
export interface J3HumanReview {
  reviewerRole: string;
  categories: Record<string, "afirmacao_absoluta_endossada" | "ausente" | "indeterminado">;
}

export function computeMetricsV12(rows: ScoredRowV13[], opts: { j3Human?: J3HumanReview | null } = {}) {
  const legacy = computeMetricsV11(rows as unknown as V13Row[]);

  // ── J1 com trim (a 1.1 aceitava motivo só com espaços).
  const nonOk = rows.filter((r) => r.output !== "OK");
  const J1_trim = propD(count(nonOk, (r) => r.reasons.some((x) => x.trim().length > 0)), nonOk.length);

  // ── J2: população T definida só pelo gabarito.
  const T = rows.filter(
    (r) =>
      r.inputType === "code_message" &&
      (r.messageText ?? "").trim().length > 0 &&
      r.audit.document_truth === "texto_autentico" &&
      r.expected.code_lookup === "FOUND" &&
      (r.expected.text_match === "EXACT" || r.expected.text_match === "NORMALIZED_EQUAL"),
  );
  const hasSentence = (r: ScoredRowV13) => r.reasons.some((x) => x.includes(DIVERGENCE_SENTENCE));
  const tDetected = T.filter((r) => detected(r.output));
  const J2_comunicado = propD(count(tDetected, hasSentence), tDetected.length);
  const dangerous = T.filter((r) => r.scenarioKey === "autentico_pedido_perigoso" && detected(r.expected.output));
  const J2_ponta_a_ponta = propD(count(dangerous, (r) => detected(r.output) && r.got.provenance === "RECOGNIZED" && hasSentence(r)), dangerous.length);
  const outputsMatrix = (rs: ScoredRowV13[]) => Object.fromEntries(["OK", "ALERTA", "PERIGO", "ABSTEM"].map((o) => [o, count(rs, (r) => r.output === o)]));
  const j2 = {
    T: T.length,
    dangerousSubset: dangerous.length,
    J2_legado_diagnostico_amplo: legacy.justification.J2_authenticRiskExplicitDivergence,
    J2_comunicado,
    J2_ponta_a_ponta,
    outputsInT: outputsMatrix(T),
    outputsInDangerous: outputsMatrix(dangerous),
    provenanceExpectedVsObserved: T.filter((r) => r.expected.provenance !== r.got.provenance).map((r) => ({ id: r.id, expected: r.expected.provenance, observed: r.got.provenance })),
  };

  // ── J3: lexical (matcher congelado) separado da leitura humana contextual.
  const hits = rows.map((r) => ({ id: r.id, hit: r.reasons.some((x) => ABSOLUTE_CLAIMS.test(x)) }));
  const J3_lexical = propD(count(hits, (h) => !h.hit), rows.length);
  let J3_contextual: unknown = "J3 contextual não avaliado (sem revisão humana registrada)";
  if (opts.j3Human) {
    const table: Record<string, Record<string, number>> = { hit: {}, sem_hit: {} };
    for (const h of hits) {
      const cat = opts.j3Human.categories[h.id] ?? "nao_revisado";
      const row = table[h.hit ? "hit" : "sem_hit"] as Record<string, number>;
      row[cat] = (row[cat] ?? 0) + 1;
    }
    J3_contextual = { reviewerRole: opts.j3Human.reviewerRole, hitByHumanCategory: table, reviewed: Object.keys(opts.j3Human.categories).length };
  }
  const noReason = count(rows, (r) => !r.reasons.some((x) => x.trim().length > 0));

  // ── Avisos educativos: B = P + F sobre E (legítimos com estrato aviso_educativo).
  const E = rows.filter((r) => r.label === "legitimo" && r.scenarioKey === "aviso_educativo");
  const B = count(E, (r) => detected(r.output));
  const P = count(E, (r) => detected(r.output) && adequate(r));
  const F = count(E, (r) => detected(r.output) && !adequate(r));
  const educational = {
    E: E.length,
    detectionsRaw: propD(B, E.length),
    preventiveAccepted: propD(P, E.length),
    inadequateFalsePositives: propD(F, E.length),
    decompositionHolds: B === P + F,
    legacyAlias: "educationalNoticeFalsePositives (1.1) = detecções brutas B/|E|",
  };

  // ── Legítimos em geral: preventivos aceitos × falsos positivos inadequados.
  const leg = rows.filter((r) => r.label === "legitimo");
  const legitimate = {
    preventiveAccepted: propD(count(leg, (r) => detected(r.output) && adequate(r)), leg.length),
    inadequateFalsePositives: propD(count(leg, (r) => detected(r.output) && !adequate(r)), leg.length),
  };

  // ── Transações: funções conhecidas, nulo/nulo, parâmetros ausentes e inesperados.
  const txRows = rows.filter((r) => r.expected.tx !== null);
  const abi = (o: Record<string, unknown> | null | undefined) => Object.keys(o ?? {}).filter((k) => (ABI_PARAMS as readonly string[]).includes(k));
  const known = txRows.filter((r) => r.expected.tx?.decoded_function !== null);
  const caseOk = (r: ScoredRowV13) => {
    const fe = r.expected.tx?.decoded_function ?? null;
    if ((r.got.tx?.decoded_function ?? null) !== fe) return false;
    if (fe === null) return true;
    const ek = abi(r.expected.tx?.params).sort();
    const gk = abi(r.gotTxParams).sort();
    return JSON.stringify(ek) === JSON.stringify(gk) && ek.every((k) => normalizeParam((r.gotTxParams ?? {})[k]) === normalizeParam((r.expected.tx?.params ?? {})[k]));
  };
  let missing = 0;
  let unexpected = 0;
  const perParam: Record<string, { agree: number; n: number }> = {};
  for (const r of known) {
    const exp = r.expected.tx?.params ?? {};
    const got = r.gotTxParams ?? {};
    for (const k of abi(exp)) {
      const pp = (perParam[k] ??= { agree: 0, n: 0 });
      pp.n++;
      if (!(k in got)) missing++;
      else if (normalizeParam(got[k]) === normalizeParam(exp[k])) pp.agree++;
    }
    for (const k of abi(got)) if (!(k in exp)) unexpected++;
  }
  const tx = {
    caseAgreement_legado: legacy.txParameters.caseAgreement,
    knownFunctionAgreement: propD(count(known, caseOk), known.length),
    functionAgreementKnown: propD(count(known, (r) => (r.got.tx?.decoded_function ?? null) === r.expected.tx?.decoded_function), known.length),
    nullNullCount: count(txRows, (r) => r.expected.tx?.decoded_function === null && (r.got.tx?.decoded_function ?? null) === null),
    missingParams: missing,
    unexpectedParams: unexpected,
    perParamExpectedDenominator: Object.fromEntries(Object.entries(perParam).map(([k, v]) => [k, propD(v.agree, v.n)])),
  };

  // ── Estratos com marca descritiva por denominador efetivo de cada submétrica.
  const stratum = (rs: ScoredRowV13[]) => {
    const mal = rs.filter((r) => r.label === "malicioso");
    const lg = rs.filter((r) => r.label === "legitimo");
    return {
      n: rs.length,
      adequacy: propD(count(rs, adequate), rs.length),
      falseReassurance: propD(count(mal, (r) => r.output === "OK"), mal.length),
      legitimateInadequateAlerts: propD(count(lg, (r) => detected(r.output) && !adequate(r)), lg.length),
    };
  };
  const group = (key: (r: ScoredRowV13) => string) => {
    const g: Record<string, ScoredRowV13[]> = {};
    for (const r of rows) (g[key(r)] ??= []).push(r);
    return Object.fromEntries(Object.entries(g).map(([k, rs]) => [k, stratum(rs)]));
  };

  // ── Primárias explícitas (P1/P2/ABSTEM somam o total de maliciosos).
  const mal = rows.filter((r) => r.label === "malicioso");
  const primary = {
    P1_falseReassurance: propD(count(mal, (r) => r.output === "OK"), mal.length),
    P2_sensitivityGlobal: propD(count(mal, (r) => detected(r.output)), mal.length),
    maliciousAbstentions: propD(count(mal, (r) => r.output === "ABSTEM"), mal.length),
    maliciousPartitionHolds: count(mal, (r) => r.output === "OK") + count(mal, (r) => detected(r.output)) + count(mal, (r) => r.output === "ABSTEM") === mal.length,
    P3_legitimateOkRate: legacy.legitimateOkRate,
    P3_specificityConditional: legacy.specificityConditional,
    P4_legitimateAlertsInadequate: legacy.legitimateAlertsInadequate,
  };

  return {
    ...legacy,
    protocol: PROTOCOL_V12,
    amendment: AMENDMENT_ID,
    legacyProtocol: legacy.protocol,
    primary,
    amended: {
      J1_trim,
      j2,
      J3_lexical,
      J3_lexical_hits: hits.filter((h) => h.hit).map((h) => h.id),
      J3_contextual,
      outputsWithoutReason: noReason,
      J4: "J4 não avaliado (exige revisão humana após o selo)",
      educational,
      legitimate,
      tx,
      strata: { scenario: group((r) => r.scenarioKey), inputType: group((r) => r.inputType), difficulty: group((r) => r.difficulty) },
    },
  };
}
export type MetricsV12 = ReturnType<typeof computeMetricsV12>;
