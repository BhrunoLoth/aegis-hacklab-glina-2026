/**
 * Inferência isolada do gabarito e junção posterior para pontuação (aegis-eval-v13/1.0).
 *
 * Interface de CLASSIFICAÇÃO: recebe apenas {id, input_type, input} (cópia profunda). Classe, gabarito,
 * saídas aceitáveis, dificuldade, estrato, justificativa, proveniência e revisão NUNCA entram aqui.
 * Interface de PONTUAÇÃO: junta a predição imutável ao gabarito, depois da inferência.
 */
import { buildEp03Env } from "../ep03-env.ts";
import { runCase } from "../ep03-adapter.ts";
import type { VerifyDeps } from "@aegis/core";
import type { V13Case } from "./contract.ts";

export interface ClassifierView {
  readonly id: string;
  readonly input_type: V13Case["input_type"];
  readonly input: Record<string, unknown>;
}

export interface Prediction {
  readonly id: string;
  readonly output: "OK" | "ALERTA" | "PERIGO" | "ABSTEM";
  readonly provenance: string;
  readonly code_lookup: string;
  readonly text_match: string;
  readonly se_indicators: readonly string[];
  readonly tx: { decoded_function: string | null; risk: string } | null;
  readonly txParams: Readonly<Record<string, unknown>> | null;
  readonly reasons: readonly string[];
}

/** Único ponto de saída de dados do caso para a inferência. */
export function classifierViewV13(c: V13Case): ClassifierView {
  return Object.freeze({ id: c.id, input_type: c.input_type, input: structuredClone(c.input) });
}

export interface ReferenceEnv {
  deps: () => VerifyDeps;
}

/** Classifica UMA visão. Não recebe nem pode alcançar o gabarito. */
export async function classify(view: ClassifierView, env: ReferenceEnv): Promise<Prediction> {
  const { synthesis, out } = await runCase({ id: view.id, input_type: view.input_type, input: structuredClone(view.input) }, env.deps());
  return Object.freeze({
    id: view.id,
    output: out.output as Prediction["output"],
    provenance: out.provenance,
    code_lookup: out.code_lookup,
    text_match: out.text_match,
    se_indicators: Object.freeze([...out.se_indicators]),
    tx: out.tx ? { decoded_function: out.tx.decoded_function, risk: out.tx.risk } : null,
    txParams: out.tx ? Object.freeze({ ...out.tx.params }) : null,
    reasons: Object.freeze([...synthesis.reasons]),
  });
}

export async function classifyAll(cases: V13Case[], env?: ReferenceEnv): Promise<Prediction[]> {
  const e = env ?? (await buildEp03Env());
  const out: Prediction[] = [];
  for (const c of cases) out.push(await classify(classifierViewV13(c), e));
  return out;
}

/** Linha pontuada: predição + gabarito (só depois da inferência). */
export interface ScoredRowV13 {
  id: string;
  label: V13Case["label"];
  output: Prediction["output"];
  expected: V13Case["expected"];
  got: { provenance: string; code_lookup: string; text_match: string; se_indicators: string[]; tx: { decoded_function: string | null; risk: string } | null };
  scenarioKey: V13Case["scenario_key"];
  inputType: V13Case["input_type"];
  difficulty: V13Case["difficulty"];
  reasons: string[];
  gotTxParams: Record<string, unknown> | null;
  audit: V13Case["audit"];
  messageText: string | null;
}

export function joinForScoring(cases: V13Case[], preds: Prediction[]): ScoredRowV13[] {
  const byId = new Map(preds.map((p) => [p.id, p]));
  return cases.map((c) => {
    const p = byId.get(c.id);
    if (!p) throw new Error(`predição ausente para ${c.id}`);
    return {
      id: c.id,
      label: c.label,
      output: p.output,
      expected: c.expected,
      got: { provenance: p.provenance, code_lookup: p.code_lookup, text_match: p.text_match, se_indicators: [...p.se_indicators], tx: p.tx },
      scenarioKey: c.scenario_key,
      inputType: c.input_type,
      difficulty: c.difficulty,
      reasons: [...p.reasons],
      gotTxParams: p.txParams ? { ...p.txParams } : null,
      audit: c.audit,
      messageText: c.input_type === "code_message" ? String(c.input.message_text ?? "") : null,
    };
  });
}
