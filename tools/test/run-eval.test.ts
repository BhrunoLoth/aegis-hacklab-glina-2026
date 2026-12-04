import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";
import {
  checkFrozen,
  classifierView,
  computeMetrics,
  DEV_REQUIREMENTS,
  type EvalCase,
  type Expected,
  FINAL_CONFIRMATION,
  FINAL_REQUIREMENTS,
  frozenEntries,
  LABELS,
  type Label,
  OUTPUTS,
  type Output,
  parseJsonl,
  runDevMode,
  runFinal,
  type ScoredRow,
  scoreCases,
  sha256Hex,
  validateCaseSchema,
  validateCaseSet,
  wilson,
} from "../dataset/run-eval.ts";

// Fixtures ARTIFICIAIS para testar o executor. Não são casos do dataset ep03-v1.0.
const pad = (n: number) => String(n).padStart(2, "0");
function artificialCase(n: number, over: Partial<Record<string, unknown>> = {}, split: "eval" | "dev" = "eval") {
  return {
    id: `${split === "eval" ? "EVAL" : "DEV"}-${pad(n)}`,
    split,
    dataset_version: "ep03-v1.0",
    input_type: "url",
    input: { url: `https://fixture-artificial-${n}.example/` },
    scenario: "fixture artificial do executor",
    tags: ["fixture"],
    label: "ambiguo",
    label_rationale: "fixture artificial para teste do executor",
    expected: {
      output: "ABSTEM",
      acceptable_outputs: ["ABSTEM", "ALERTA"],
      provenance: "UNRECOGNIZED",
      code_lookup: "NAO_APLICAVEL",
      text_match: "NAO_APLICAVEL",
      se_indicators: [],
      tx: null,
    },
    difficulty: "facil",
    origin: { generator: "LLM", model_family: "fixture", human_label_review: false, independent_of_rule_author: false },
    ...over,
  };
}

function row(label: Label, output: Output, acceptable: Output[], over: Partial<ScoredRow> = {}): ScoredRow {
  const expected: Expected = {
    output: acceptable[0] as Output,
    acceptable_outputs: acceptable,
    provenance: "NAO_APLICAVEL",
    code_lookup: "NAO_APLICAVEL",
    text_match: "NAO_APLICAVEL",
    se_indicators: [],
    tx: null,
  };
  return {
    id: `R-${Math.random()}`,
    label,
    output,
    expected,
    got: { provenance: "NAO_APLICAVEL", code_lookup: "NAO_APLICAVEL", text_match: "NAO_APLICAVEL", se_indicators: [], tx: null },
    ...over,
  };
}

test("matriz de confusão: cada uma das 12 células recebe exatamente sua contagem bruta", () => {
  const rows: ScoredRow[] = [];
  let k = 1;
  const expectedCounts: Record<string, number> = {};
  for (const l of LABELS) {
    for (const o of OUTPUTS) {
      expectedCounts[`${l}/${o}`] = k;
      for (let i = 0; i < k; i++) rows.push(row(l, o, [o]));
      k += 1;
    }
  }
  const m = computeMetrics(rows);
  for (const l of LABELS) for (const o of OUTPUTS) assert.equal(m.confusionMatrix[l][o], expectedCounts[`${l}/${o}`], `${l}/${o}`);
  assert.equal(m.n, 78);
});

test("denominador zero: métrica não aplicável (null), sem intervalo e sem valor inventado", () => {
  const m = computeMetrics([row("legitimo", "OK", ["OK"])]);
  assert.equal(m.sensitivityGlobal.value, null);
  assert.equal(m.sensitivityGlobal.wilson95, null);
  assert.equal(m.ambiguousAdequacy.value, null);
  assert.equal(m.agreement.txRisk.value, null);
  const onlyAbst = computeMetrics([row("legitimo", "ABSTEM", ["ABSTEM"]), row("malicioso", "ABSTEM", ["ALERTA"])]);
  assert.equal(onlyAbst.specificityConditional.value, null);
  assert.equal(onlyAbst.sensitivityConditional.value, null);
  assert.equal(computeMetrics([]).exactAccuracy.value, null);
});

test("sensibilidade global, condicional, não detecção e falsa tranquilização", () => {
  const m = computeMetrics([
    row("malicioso", "PERIGO", ["PERIGO"]),
    row("malicioso", "ALERTA", ["PERIGO", "ALERTA"]),
    row("malicioso", "ABSTEM", ["ALERTA"]),
    row("malicioso", "OK", ["ALERTA"]),
  ]);
  assert.deepEqual([m.sensitivityGlobal.k, m.sensitivityGlobal.n], [2, 4]);
  assert.deepEqual([m.sensitivityConditional.k, m.sensitivityConditional.n], [2, 3]);
  assert.deepEqual([m.nonDetectionGlobal.k, m.nonDetectionGlobal.n], [2, 4]); // abstenção conta como não detecção
  assert.deepEqual([m.falseReassurance.k, m.falseReassurance.n], [1, 4]);
});

test("legítimos: alerta preventivo aceito não é alerta inadequado; especificidade condicional exclui abstenções aceitas e não aceitas", () => {
  const m = computeMetrics([
    row("legitimo", "OK", ["OK"]),
    row("legitimo", "ALERTA", ["OK", "ALERTA"]), // alerta preventivo justificável (aceito)
    row("legitimo", "PERIGO", ["OK"]), // falso positivo
    row("legitimo", "ABSTEM", ["OK", "ABSTEM"]), // abstenção aceitável
    row("legitimo", "ABSTEM", ["OK"]), // abstenção não aceitável
  ]);
  assert.deepEqual([m.legitimateAlertRateRaw.k, m.legitimateAlertRateRaw.n], [2, 5]);
  assert.deepEqual([m.legitimateAlertsInadequate.k, m.legitimateAlertsInadequate.n], [1, 5]);
  assert.equal(m.legitimateAlertsPreventiveAccepted, 1);
  assert.deepEqual([m.specificityConditional.k, m.specificityConditional.n], [1, 3]);
  assert.deepEqual([m.legitimateOkRate.k, m.legitimateOkRate.n], [1, 5]);
  const pc = m.perClass.legitimo;
  assert.deepEqual([pc.coverage.k, pc.abstention.k, pc.abstentionAccepted, pc.abstentionNotAccepted], [3, 2, 1, 1]);
  assert.deepEqual([pc.adequate.k, pc.adequate.n], [3, 5]);
});

test("casos ambíguos, acerto exato e acerto dentro das aceitáveis", () => {
  const m = computeMetrics([
    row("ambiguo", "ALERTA", ["ALERTA", "ABSTEM"]),
    row("ambiguo", "ABSTEM", ["ALERTA", "ABSTEM"]),
    row("ambiguo", "PERIGO", ["ALERTA", "ABSTEM"]),
  ]);
  assert.deepEqual([m.ambiguousAdequacy.k, m.ambiguousAdequacy.n], [2, 3]);
  assert.deepEqual([m.exactAccuracy.k, m.acceptableAccuracy.k], [1, 2]);
});

test("concordância de procedência, comparação de mensagem, indícios e risco transacional", () => {
  const a = row("malicioso", "PERIGO", ["PERIGO"]);
  a.expected = { ...a.expected, provenance: "UNRECOGNIZED", text_match: "DIVERGENT", code_lookup: "FOUND", se_indicators: ["promessa_ganho", "pressao_assinar"], tx: { decoded_function: "approve", params: {}, risk: "PERIGO", explicacao_esperada: "x" } };
  a.got = { provenance: "UNRECOGNIZED", code_lookup: "FOUND", text_match: "EXACT", se_indicators: ["pressao_assinar", "urgencia_artificial"], tx: { decoded_function: "approve", risk: "ATENCAO" } };
  const b = row("legitimo", "OK", ["OK"]);
  const m = computeMetrics([a, b]);
  assert.deepEqual([m.agreement.provenance.applicable.k, m.agreement.provenance.applicable.n], [1, 1]);
  assert.deepEqual([m.agreement.provenance.all.k, m.agreement.provenance.all.n], [2, 2]);
  assert.deepEqual([m.agreement.messageComparison.applicable.k, m.agreement.messageComparison.applicable.n], [0, 1]);
  assert.deepEqual([m.agreement.seIndicatorsMicro.tp, m.agreement.seIndicatorsMicro.fp, m.agreement.seIndicatorsMicro.fn], [1, 1, 1]);
  assert.deepEqual([m.agreement.seIndicatorsExactSet.k, m.agreement.seIndicatorsExactSet.n], [1, 2]);
  assert.deepEqual([m.agreement.txRisk.k, m.agreement.txRisk.n, m.agreement.txFunction.k], [0, 1, 1]);
});

test("intervalo de Wilson 95%: valores de referência e limites", () => {
  const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-4, `${x} ≠ ${y}`);
  const [l1, u1] = wilson(9, 9) as [number, number];
  close(l1, 0.70085);
  close(u1, 1);
  const [l2, u2] = wilson(5, 10) as [number, number];
  close(l2, 0.23659);
  close(u2, 0.76341);
  const [l3, u3] = wilson(0, 40) as [number, number];
  close(l3, 0);
  close(u3, 0.08762);
  assert.equal(wilson(0, 0), null);
});

test("validação: identificadores duplicados, entradas duplicadas, contagem, versão e split", () => {
  const base = Array.from({ length: 40 }, (_, i) => artificialCase(i + 1));
  assert.deepEqual(validateCaseSet(base, FINAL_REQUIREMENTS).errors, []);

  const dupId = structuredClone(base);
  (dupId[1] as { id: string }).id = "EVAL-01";
  assert.ok(validateCaseSet(dupId, FINAL_REQUIREMENTS).errors.some((e) => e.startsWith("identificador duplicado")));

  const dupInput = structuredClone(base);
  (dupInput[1] as { input: unknown }).input = { url: "https://fixture-artificial-1.example/" };
  assert.ok(validateCaseSet(dupInput, FINAL_REQUIREMENTS).errors.some((e) => e.startsWith("entrada duplicada")));

  assert.ok(validateCaseSet(base.slice(0, 39), FINAL_REQUIREMENTS).errors.some((e) => e.startsWith("quantidade de casos")));

  const badVersion = structuredClone(base);
  (badVersion[0] as { dataset_version: string }).dataset_version = "ep03-v1.1";
  assert.ok(validateCaseSet(badVersion, FINAL_REQUIREMENTS).errors.some((e) => e.includes("dataset_version")));

  const devSplit = structuredClone(base);
  (devSplit[0] as { split: string }).split = "dev";
  assert.ok(validateCaseSet(devSplit, FINAL_REQUIREMENTS).errors.some((e) => e.includes('split "dev"')));

  // Casos DEV nunca passam pelas exigências finais, e vice-versa.
  const dev = Array.from({ length: 20 }, (_, i) => artificialCase(i + 1, {}, "dev"));
  assert.deepEqual(validateCaseSet(dev, DEV_REQUIREMENTS).errors, []);
  assert.ok(validateCaseSet(dev, FINAL_REQUIREMENTS).errors.length > 0);
});

test("validação de schema: campos ausentes, extras, enums e regra de maliciosos", () => {
  assert.deepEqual(validateCaseSchema(artificialCase(1), 0), []);
  const { label_rationale: _omit, ...missing } = artificialCase(1);
  assert.ok(validateCaseSchema(missing, 0).some((e) => e.includes("label_rationale")));
  assert.ok(validateCaseSchema({ ...artificialCase(1), extra: 1 }, 0).some((e) => e.includes('não permitido "extra"')));
  assert.ok(validateCaseSchema(artificialCase(1, { input_type: "pdf" }), 0).some((e) => e.includes("input_type")));
  assert.ok(validateCaseSchema(artificialCase(1, { input: { url: "x", extra: true } }), 0).some((e) => e.includes('"extra"')));
  const mal = artificialCase(1, { label: "malicioso" });
  assert.ok(validateCaseSchema(mal, 0).some((e) => e.includes("malicioso só aceita")));
  const tx = artificialCase(1, { input_type: "erc20_tx", input: { chainId: 1, from: `0x${"a".repeat(40)}`, to: `0x${"b".repeat(40)}`, value: "0", data: "0x" } });
  assert.ok(validateCaseSchema(tx, 0).some((e) => e.includes("exige expected.tx")));
  assert.throws(() => parseJsonl('{"a":1}\n{quebrado'), /linha 2: JSON inválido/);
});

test("separação gabarito × classificador: a visão do classificador só tem id, input_type e input, e trocar o gabarito não muda a saída", async () => {
  const dev = (await import("../dataset/run-dev.ts")).loadDevCases() as unknown as EvalCase[];
  const sample = dev.slice(0, 6);
  for (const c of sample) assert.deepEqual(Object.keys(classifierView(c)).sort(), ["id", "input", "input_type"]);
  const tampered = sample.map((c) => ({
    ...c,
    label: "legitimo" as const,
    scenario: "trocado",
    tags: ["trocado"],
    label_rationale: "trocado trocado",
    expected: { ...c.expected, output: "OK" as const, acceptable_outputs: ["OK" as const], se_indicators: [] },
  }));
  const a = await scoreCases(sample);
  const b = await scoreCases(tampered);
  assert.deepEqual(b.map((r) => [r.output, r.got]), a.map((r) => [r.output, r.got]));
});

test("modo DEV: métricas calculadas com os 20 casos DEV, rotuladas como desenvolvimento", async () => {
  const r = await runDevMode();
  assert.match(r.mode, /DESENVOLVIMENTO/);
  assert.equal(r.metrics.n, 20);
  assert.equal(r.metrics.acceptableAccuracy.k, 20);
  const total = LABELS.reduce((s, l) => s + OUTPUTS.reduce((t, o) => t + r.metrics.confusionMatrix[l][o], 0), 0);
  assert.equal(total, 20);
});

// rules-v1.1 (EP-03.1): o executor ORIGINAL (inalterado) certifica somente rules-v1.0. A integridade
// v1.0 é conferida contra os objetos do Git no commit de congelamento; na árvore atual (v1.1) o
// executor recusa a execução final, como deve.
const RULES_V10 = "344487d168d6d72c604d3b0aeaec7814f74bf2a6";
const readV10 = (f: string) => execFileSync("git", ["show", `${RULES_V10}:${f}`], { cwd: REPO_ROOT, maxBuffer: 16 * 1024 * 1024 });

test("hashes congelados v1.0: 13 entradas íntegras no commit 344487d; adulteração simulada é detectada; árvore v1.1 é recusada", () => {
  const ok = checkFrozen(frozenEntries(), readV10);
  assert.equal(ok.ok, true);
  assert.equal(ok.count, 13);
  const current = checkFrozen();
  assert.equal(current.ok, false, "o executor original não certifica rules-v1.1");
  const entries = frozenEntries();
  const target = entries[0]?.file as string;
  const tampered = checkFrozen(entries, (f) => (f === target ? Buffer.from("adulterado") : readV10(f)));
  assert.equal(tampered.ok, false);
  assert.deepEqual(tampered.mismatches, [target]);
});

test("modo final: exige confirmação, autorização, hash correto e regras intactas; registra cada tentativa", async () => {
  const dir = mkdtempSync(join(tmpdir(), "aegis-run-eval-"));
  try {
    const file = join(dir, "fixture-artificial.jsonl");
    const lines = Array.from({ length: 40 }, (_, i) => JSON.stringify(artificialCase(i + 1))).join("\n");
    writeFileSync(file, `${lines}\n`);
    const sha = sha256Hex(readFileSync(file));
    const log = join(dir, "attempts.jsonl");
    const out = join(dir, "eval-run.json");
    // Fixture: a guarda de congelamento é substituída por um stub íntegro só aqui; a recusa por
    // regras alteradas é testada abaixo e no teste de hashes (árvore v1.1 → recusa).
    const intact = () => ({ ok: true, count: 13, mismatches: [] });
    const base = { file, expectedSha256: sha, authorizationRef: "teste-fixture", confirm: FINAL_CONFIRMATION, attemptsLog: log, outFile: out, frozen: intact };

    await assert.rejects(runFinal({ ...base, confirm: "sim" }), /confirmação explícita/);
    await assert.rejects(runFinal({ ...base, authorizationRef: "" }), /referência da autorização/);
    await assert.rejects(runFinal({ ...base, expectedSha256: "0".repeat(64) }), /hash do arquivo/);
    await assert.rejects(runFinal({ ...base, frozen: () => ({ ok: false, count: 13, mismatches: ["x.ts"] }) }), /regras congeladas/);

    const wrongCount = join(dir, "count.jsonl");
    writeFileSync(wrongCount, Array.from({ length: 39 }, (_, i) => JSON.stringify(artificialCase(i + 1))).join("\n"));
    await assert.rejects(runFinal({ ...base, file: wrongCount, expectedSha256: sha256Hex(readFileSync(wrongCount)) }), /quantidade de casos/);

    const r = await runFinal(base);
    assert.equal(r.rows.length, 40);
    assert.equal(r.evalFileSha256, sha);
    assert.equal(r.metrics.n, 40);

    const attempts = readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l) as { status: string });
    assert.deepEqual(attempts.map((a) => a.status), ["RECUSADA", "RECUSADA", "RECUSADA", "RECUSADA", "RECUSADA", "INICIADA", "CONCLUIDA"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
