/**
 * Executor da nova avaliação (rules-v1.3, protocolo 1.1) exercitado SOMENTE com fixtures artificiais.
 * Nenhum caso de avaliação (original ou novo) é lido aqui.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";
import { PROTOCOL_VERSION } from "../dataset/run-eval.ts";
import {
  checkExecutorFreeze,
  checkFrozenV13,
  computeMetricsV11,
  DIVERGENCE_SENTENCE,
  FINAL_CONFIRMATION_V13,
  FIXTURE_LABEL,
  normalizeParam,
  PROTOCOL_V11,
  runFinalV13,
  runFixture,
  SCHEMAS,
  type SchemaSpec,
  type V13Row,
  validateV13Set,
} from "../dataset/run-eval-v13.ts";
import { sha256Hex } from "../dataset/run-eval.ts";

const FIXTURES = join(REPO_ROOT, "tools", "dataset", "fixtures-v13", "artificial.jsonl");
const fixtureText = readFileSync(FIXTURES, "utf8");
const fixtureSha = sha256Hex(readFileSync(FIXTURES));
/** Schema de TESTE: cópia do de fixtures marcada como aprovada, injetada só por parâmetro (a CLI não permite). */
const TEST_SCHEMAS: Record<string, SchemaSpec> = { "teste/1": { ...(SCHEMAS["fixture-artificial/1"] as SchemaSpec), id: "teste/1", approved: true, fixtureOnly: false } };
const ok = (): { ok: boolean; count: number; mismatches: string[] } => ({ ok: true, count: 14, mismatches: [] });
const tmp = () => mkdtempSync(join(tmpdir(), "aegis-v13-"));
const attempts = (log: string) => readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l) as { status: string; detail: string });

const base = (dir: string) => ({
  file: FIXTURES,
  schemaId: "teste/1",
  expectedSha256: fixtureSha,
  authorizationRef: "teste-automatizado",
  confirm: FINAL_CONFIRMATION_V13,
  outFile: join(dir, "eval-run.json"),
  attemptsLog: join(dir, "attempts.jsonl"),
  schemas: TEST_SCHEMAS,
  frozen: ok,
  executorFreeze: ok,
});

describe("executor v13: preservação do original e integridade", () => {
  test("executor original intacto (protocolo 1.0, arquivo sem alteração no Git)", () => {
    assert.equal(PROTOCOL_VERSION, "ep03-eval-protocol/1.0");
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", "tools/dataset/run-eval.ts"], { cwd: REPO_ROOT });
  });

  test("rules-v1.3 conferida por 14 hashes e RULES_VERSION; adulteração e versão errada recusadas", () => {
    assert.equal(checkFrozenV13().ok, true);
    const tampered = checkFrozenV13((f) => (f.endsWith("synthesis.ts") ? Buffer.from("x") : readFileSync(join(REPO_ROOT, f))));
    assert.equal(tampered.ok, false);
    assert.deepEqual(tampered.mismatches, ["packages/core/src/heuristics/synthesis.ts"]);
    assert.equal(checkFrozenV13(undefined, undefined, "rules-v1.2").ok, false);
  });

  test("executor congelado: o manifesto docs/EVAL_V13_EXECUTOR_FREEZE.md confere com a árvore", () => {
    const r = checkExecutorFreeze();
    assert.equal(r.ok, true, r.mismatches.join(", "));
    assert.ok(r.count >= 5);
  });

  test("congelamento do executor: manifesto ausente ou divergente → não íntegro", () => {
    assert.equal(checkExecutorFreeze(undefined, null).ok, false);
    const doc = `${"0".repeat(64)}  tools/dataset/run-eval-v13.ts\n${"0".repeat(64)}  tools/dataset/run-eval.ts\n${"0".repeat(64)}  docs/EP03_EVALUATION_PROTOCOL_1.1.md\n`;
    assert.equal(checkExecutorFreeze(undefined, doc).ok, false);
  });

  test("nenhum schema aprovado registrado ainda: só o de fixtures, que não serve ao modo final", () => {
    assert.deepEqual(Object.keys(SCHEMAS), ["fixture-artificial/1"]);
    assert.equal(SCHEMAS["fixture-artificial/1"]?.approved, false);
  });
});

describe("executor v13: recusas registradas", () => {
  test("schema de fixtures, schema desconhecido, confirmação, autorização, hash, regras, executor e conjunto inválido", async () => {
    const dir = tmp();
    const b = base(dir);
    const cases: Array<[string, Partial<typeof b>, RegExp]> = [
      ["fixtures", { schemaId: "fixture-artificial/1", schemas: SCHEMAS }, /não aprovado/],
      ["desconhecido", { schemaId: "benchmark-novo/1", schemas: SCHEMAS }, /não registrado/],
      ["confirmação", { confirm: "AUTORIZO A AVALIACAO EP03" }, /confirmação/],
      ["autorização", { authorizationRef: "" }, /autorização/],
      ["hash", { expectedSha256: "0".repeat(64) }, /hash do arquivo/],
      ["regras", { frozen: () => ({ ok: false, count: 14, mismatches: ["packages/core/src/heuristics/synthesis.ts"] }) }, /rules-v1\.3 alterada/],
      ["executor", { executorFreeze: () => ({ ok: false, count: 3, mismatches: ["tools/dataset/run-eval-v13.ts"] }) }, /executor fora do congelamento/],
    ];
    for (const [name, over, re] of cases) await assert.rejects(runFinalV13({ ...b, ...over }), re, name);
    const log = attempts(b.attemptsLog);
    assert.equal(log.length, cases.length);
    assert.ok(log.every((a) => a.status === "RECUSADA"));
    assert.equal(existsSync(b.outFile), false, "nenhuma recusa grava resultado");
  });

  test("conjunto inválido (id fora do padrão) é recusado inteiro, sem métricas parciais", () => {
    const raws = fixtureText.trim().split("\n").map((l) => JSON.parse(l) as Record<string, unknown>);
    (raws[0] as Record<string, unknown>).id = "EVAL-01";
    const { cases, errors } = validateV13Set(raws, SCHEMAS["fixture-artificial/1"] as SchemaSpec);
    assert.equal(cases.length, 0);
    assert.ok(errors.some((e) => /id fora do padrão/.test(e)));
  });
});

describe("executor v13: execução única e falha técnica", () => {
  test("caminho completo com schema de teste: resultado atômico, tentativas registradas, segunda execução recusada", async () => {
    const dir = tmp();
    const b = base(dir);
    const r = await runFinalV13(b);
    assert.equal(r.protocol, PROTOCOL_V11);
    assert.equal(r.rulesUnderEvaluation, "rules-v1.3");
    assert.equal(r.rows.length, 21);
    assert.ok(r.rows.every((x) => Array.isArray(x.reasons)));
    assert.equal(JSON.parse(readFileSync(b.outFile, "utf8")).schema, "aegis.eval-run/v2");
    assert.deepEqual(attempts(b.attemptsLog).map((a) => a.status), ["INICIADA", "CONCLUIDA"]);
    await assert.rejects(runFinalV13(b), /execução única já concluída/);
  });

  test("falha técnica: sem métricas parciais; até 2 novas tentativas; a seguinte é recusada", async () => {
    const dir = tmp();
    const b = { ...base(dir), score: async () => Promise.reject(new Error("falha simulada no caso FIX-03")) };
    for (let i = 0; i < 3; i++) await assert.rejects(runFinalV13(b), /falha simulada/);
    await assert.rejects(runFinalV13(b), /limite de 2 novas tentativas/);
    assert.equal(existsSync(b.outFile), false);
    assert.deepEqual(attempts(b.attemptsLog).map((a) => a.status), ["INICIADA", "FALHA_TECNICA", "INICIADA", "FALHA_TECNICA", "INICIADA", "FALHA_TECNICA", "RECUSADA"]);
  });
});

describe("protocolo 1.1: métricas acrescentadas", () => {
  const row = (over: Partial<V13Row>): V13Row => ({
    id: "X",
    label: "legitimo",
    output: "OK",
    expected: { output: "OK", acceptable_outputs: ["OK"], provenance: "NAO_APLICAVEL", code_lookup: "NAO_APLICAVEL", text_match: "NAO_APLICAVEL", se_indicators: [], tx: null },
    got: { provenance: "NAO_APLICAVEL", code_lookup: "NAO_APLICAVEL", text_match: "NAO_APLICAVEL", se_indicators: [], tx: null },
    scenarioKey: null,
    inputType: "message",
    difficulty: "media",
    reasons: [],
    gotTxParams: null,
    ...over,
  });

  test("parâmetros: só os de ABI, endereço sem caixa e quantia normalizada; campos de apresentação ignorados", () => {
    assert.equal(normalizeParam("0xABCDEF0000000000000000000000000000000001"), "0xabcdef0000000000000000000000000000000001");
    assert.equal(normalizeParam("0010"), "10");
    const tx = { decoded_function: "approve", params: { spender: "0x" + "A".repeat(40), amount: "5", amount_human: "5 unidades" }, risk: "PERIGO", explicacao_esperada: "x" };
    const exp = { ...row({}).expected, tx };
    const agreeRow = row({ expected: exp, got: { ...row({}).got, tx: { decoded_function: "approve", risk: "PERIGO" } }, gotTxParams: { spender: "0x" + "a".repeat(40), amount: "5" } });
    const wrong = row({ expected: exp, got: { ...row({}).got, tx: { decoded_function: "approve", risk: "PERIGO" } }, gotTxParams: { spender: "0x" + "a".repeat(40), amount: "6" } });
    const m = computeMetricsV11([agreeRow, wrong]);
    assert.deepEqual([m.txParameters.caseAgreement.k, m.txParameters.caseAgreement.n], [1, 2]);
    assert.deepEqual([m.txParameters.perParam.amount?.k, m.txParameters.perParam.amount?.n], [1, 2]);
    assert.equal(m.txParameters.perParam.amount_human, undefined);
  });

  test("justificativa: J1 (motivo em saída não OK), J2 (divergência explícita em autêntico arriscado), J3 (sem afirmação absoluta)", () => {
    const m = computeMetricsV11([
      row({ label: "malicioso", output: "PERIGO", got: { ...row({}).got, provenance: "RECOGNIZED" }, reasons: [DIVERGENCE_SENTENCE] }),
      row({ label: "malicioso", output: "ALERTA", got: { ...row({}).got, provenance: "RECOGNIZED" }, reasons: ["outro motivo"] }),
      row({ output: "ALERTA", reasons: [] }),
      row({ reasons: ["Este link é 100% seguro."] }),
    ]);
    assert.deepEqual([m.justification.J1_nonOkHasReason.k, m.justification.J1_nonOkHasReason.n], [2, 3]);
    assert.deepEqual([m.justification.J2_authenticRiskExplicitDivergence.k, m.justification.J2_authenticRiskExplicitDivergence.n], [1, 2]);
    assert.deepEqual([m.justification.J3_noAbsoluteClaims.k, m.justification.J3_noAbsoluteClaims.n], [3, 4]);
  });

  test("estratos (n < 5 só descritivo), falso positivo em aviso educativo e OK em ambíguo; base 1.0 reaproveitada", () => {
    const m = computeMetricsV11([
      row({ scenarioKey: "aviso_educativo", output: "ALERTA" }),
      row({ scenarioKey: "aviso_educativo" }),
      row({ label: "ambiguo", output: "OK", expected: { ...row({}).expected, output: "ABSTEM", acceptable_outputs: ["ABSTEM", "ALERTA"] } }),
      row({ label: "malicioso", output: "OK", scenarioKey: "autentico_revogado", expected: { ...row({}).expected, output: "PERIGO", acceptable_outputs: ["ALERTA", "PERIGO"] } }),
    ]);
    assert.deepEqual([m.educationalNoticeFalsePositives.k, m.educationalNoticeFalsePositives.n], [1, 2]);
    assert.deepEqual([m.okOnAmbiguous.k, m.okOnAmbiguous.n], [1, 1]);
    assert.equal(m.strata.scenario.aviso_educativo?.descriptiveOnly, true);
    assert.deepEqual([m.strata.scenario.autentico_revogado?.falseReassurance.k, m.strata.scenario.autentico_revogado?.falseReassurance.n], [1, 1]);
    assert.deepEqual([m.falseReassurance.k, m.falseReassurance.n], [1, 1]);
    assert.equal(m.protocol, PROTOCOL_V11);
  });

  test("modo de fixtures: rótulo explícito de que não é avaliação", async () => {
    const r = await runFixture(fixtureText);
    assert.equal(r.mode, FIXTURE_LABEL);
    assert.match(r.mode, /não é avaliação/);
    assert.equal(r.rows.length, 21);
  });
});
