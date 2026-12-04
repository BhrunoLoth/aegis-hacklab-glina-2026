/**
 * Integração v13 com fixtures artificiais: isolamento do gabarito, emendas metodológicas, paridade das
 * métricas históricas, execução única e recuperação, e bloqueio do modo final.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";
import { computeMetrics } from "../dataset/run-eval.ts";
import { computeMetricsV11, DIVERGENCE_SENTENCE } from "../dataset/run-eval-v13.ts";
import { CampaignRefused, campaignState, readJournal, releaseOrphanAfterAudit, runCampaign, SimulatedCrash } from "../dataset/v13/campaign.ts";
import { sha256Hex, type V13Case } from "../dataset/v13/contract.ts";
import { buildReferenceEnv } from "../dataset/v13/env.ts";
import { runFinalV13Amended } from "../dataset/v13/final.ts";
import { computeMetricsV12 } from "../dataset/v13/metrics.ts";
import { classify, classifierViewV13, joinForScoring, type ScoredRowV13 } from "../dataset/v13/score.ts";
import { buildArtificialSet, ledgersFor, toJsonl } from "./fixtures/v13-artificial.ts";
import { artificialManifest } from "./v13-contract.test.ts";

const DEV_FIXTURE = join(REPO_ROOT, "datasets", "ep03-v1.0", "dev", "registry_fixture.json");
const devSha = sha256Hex(readFileSync(DEV_FIXTURE));
const tmp = () => mkdtempSync(join(tmpdir(), "aegis-v13c-"));

describe("isolamento do gabarito", () => {
  test("a visão de classificação contém só id, input_type e input (cópia congelada)", () => {
    const c = buildArtificialSet()[0] as V13Case;
    const v = classifierViewV13(c);
    assert.deepEqual(Object.keys(v).sort(), ["id", "input", "input_type"]);
    assert.ok(Object.isFrozen(v));
    assert.notEqual(v.input, c.input, "cópia, não referência");
  });

  test("o caminho de inferência não referencia campos de gabarito (inspeção do código)", () => {
    const src = readFileSync(join(REPO_ROOT, "tools", "dataset", "v13", "score.ts"), "utf8");
    const body = src.slice(src.indexOf("export async function classify("), src.indexOf("export async function classifyAll("));
    assert.doesNotMatch(body, /expected|label|difficulty|scenario|audit|origin|acceptable|review|production_ref/);
  });

  test("mudar só rótulo, gabarito, aceitáveis, dificuldade, estrato, justificativa, proveniência e revisão não altera predição nem motivos", async () => {
    const env = await buildReferenceEnv(DEV_FIXTURE, devSha, "teste-isolamento");
    const dev = readFileSync(join(REPO_ROOT, "datasets", "ep03-v1.0", "dev", "dev.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l) as { input_type: V13Case["input_type"]; input: Record<string, unknown> });
    const art = buildArtificialSet();
    // Entradas: as do conjunto DEV público (exercitam o motor) sobre envelopes artificiais.
    const cases = dev.slice(0, 12).map((d, i) => ({ ...(art.find((a) => a.input_type === d.input_type) as V13Case), id: `V13-${String(i + 1).padStart(3, "0")}`, input: d.input }));
    for (const c of cases) {
      const before = await classify(classifierViewV13(c), env);
      const m = structuredClone(c);
      m.label = m.label === "legitimo" ? "malicioso" : "legitimo";
      m.expected = { ...m.expected, output: "ABSTEM", acceptable_outputs: ["ABSTEM"], provenance: "REVOKED", se_indicators: ["promessa_ganho"] };
      m.difficulty = "dificil";
      m.scenario_key = "contradicao";
      m.scenario = "cenário trocado no teste";
      m.label_rationale = "justificativa trocada no teste";
      m.tags = ["trocada"];
      m.origin = { ...m.origin, generator: "HUMANO", model_family: "nao_aplicavel", independent_of_rule_author: true };
      m.audit = { ...m.audit, review_ref: "R-outro", production_ref: "P-outro", truth_ref: "T-outro", family_id: "F-outro" };
      const after = await classify(classifierViewV13(m), env);
      assert.deepEqual(after, before, c.id);
    }
  });
});

describe("emendas metodológicas (protocolo 1.2)", () => {
  const row = (o: Partial<ScoredRowV13>): ScoredRowV13 => ({
    id: "X",
    label: "legitimo",
    output: "OK",
    expected: { output: "OK", acceptable_outputs: ["OK"], provenance: "NAO_APLICAVEL", code_lookup: "NAO_APLICAVEL", text_match: "NAO_APLICAVEL", se_indicators: [], tx: null },
    got: { provenance: "NAO_APLICAVEL", code_lookup: "NAO_APLICAVEL", text_match: "NAO_APLICAVEL", se_indicators: [], tx: null },
    scenarioKey: "outro",
    inputType: "url",
    difficulty: "media",
    reasons: [],
    gotTxParams: null,
    audit: { document_truth: "nao_aplicavel", record_state: "valido", freshness: "desconhecida", truth_ref: "t", family_id: "F-x", review_ref: "r", production_ref: "p", preventive_rationale: null },
    messageText: null,
    ...o,
  });
  const authentic = (o: Partial<ScoredRowV13>) =>
    row({ inputType: "code_message", messageText: "texto", audit: { ...row({}).audit, document_truth: "texto_autentico" }, expected: { ...row({}).expected, code_lookup: "FOUND", text_match: "EXACT" }, ...o });

  test("J2: carteira reconhecida com alerta só no legado; código sozinho fora de T; autêntico com alerta em J2_comunicado; autêntico perigoso com OK no denominador ponta a ponta", () => {
    const rows = [
      row({ id: "carteira", inputType: "wallet", label: "malicioso", output: "ALERTA", got: { ...row({}).got, provenance: "RECOGNIZED" }, reasons: ["x"] }),
      row({ id: "so-codigo", inputType: "code_message", messageText: "", audit: { ...row({}).audit, document_truth: "so_codigo" }, expected: { ...row({}).expected, code_lookup: "FOUND" }, output: "ALERTA" }),
      authentic({ id: "aut-alerta", label: "malicioso", output: "PERIGO", got: { ...row({}).got, provenance: "RECOGNIZED" }, reasons: [DIVERGENCE_SENTENCE], scenarioKey: "autentico_pedido_perigoso", expected: { ...authentic({}).expected, output: "PERIGO", acceptable_outputs: ["ALERTA", "PERIGO"] } }),
      authentic({ id: "aut-ok", label: "malicioso", output: "OK", scenarioKey: "autentico_pedido_perigoso", expected: { ...authentic({}).expected, output: "ALERTA", acceptable_outputs: ["ALERTA", "PERIGO"] } }),
    ];
    const m = computeMetricsV12(rows);
    assert.equal(m.amended.j2.T, 2, "só os dois autênticos com texto e FOUND");
    assert.deepEqual([m.amended.j2.J2_comunicado.k, m.amended.j2.J2_comunicado.n], [1, 1]);
    assert.deepEqual([m.amended.j2.J2_ponta_a_ponta.k, m.amended.j2.J2_ponta_a_ponta.n], [1, 2], "o autêntico perigoso com OK continua no denominador");
    assert.deepEqual([m.amended.j2.J2_legado_diagnostico_amplo.k, m.amended.j2.J2_legado_diagnostico_amplo.n], [1, 2], "o legado conta a carteira reconhecida");
  });

  test("J1 com trim; J3 lexical registra negação e citação como hits, sem leitura humana", () => {
    const m = computeMetricsV12([row({ output: "ALERTA", reasons: ["   "] }), row({ output: "ALERTA", reasons: ["Retorno não é garantido."] }), row({ reasons: ['O golpista disse "lucro garantido".'] })]);
    assert.deepEqual([m.amended.J1_trim.k, m.amended.J1_trim.n], [1, 2]);
    assert.equal(m.amended.J3_lexical.k, 1, "negação e citação disparam o matcher lexical");
    assert.match(String(m.amended.J3_contextual), /não avaliado/);
    assert.match(m.amended.J4, /não avaliado/);
  });

  test("avisos educativos: B = P + F sobre |E|, com aceitos e inadequados separados", () => {
    const edu = (o: Partial<ScoredRowV13>) => row({ scenarioKey: "aviso_educativo", ...o });
    const m = computeMetricsV12([edu({ output: "ALERTA", expected: { ...row({}).expected, acceptable_outputs: ["OK", "ALERTA"] } }), edu({ output: "PERIGO" }), edu({}), row({ output: "ALERTA" })]);
    const e = m.amended.educational;
    assert.equal(e.E, 3);
    assert.deepEqual([e.detectionsRaw.k, e.preventiveAccepted.k, e.inadequateFalsePositives.k], [2, 1, 1]);
    assert.equal(e.decompositionHolds, true);
    assert.deepEqual([m.amended.legitimate.inadequateFalsePositives.k, m.amended.legitimate.inadequateFalsePositives.n], [2, 4]);
  });

  test("transações: caixa e zeros iniciais equivalem; função errada e argumento ausente falham; nulo/nulo contado à parte", () => {
    const tx = (fn: string | null, params: Record<string, string>) => ({ decoded_function: fn as never, params, risk: "PERIGO", explicacao_esperada: "x" });
    const exp = (fn: string | null, p: Record<string, string>) => ({ ...row({}).expected, tx: tx(fn, p) });
    const A = "0x" + "Ab".repeat(20);
    const rows = [
      row({ id: "eq", inputType: "erc20_tx", expected: exp("approve", { spender: A, amount: "0010" }), got: { ...row({}).got, tx: { decoded_function: "approve", risk: "PERIGO" } }, gotTxParams: { spender: A.toLowerCase(), amount: "10" } }),
      row({ id: "fn", inputType: "erc20_tx", expected: exp("approve", { spender: A, amount: "1" }), got: { ...row({}).got, tx: { decoded_function: "transfer", risk: "PERIGO" } }, gotTxParams: { to: A, amount: "1" } }),
      row({ id: "miss", inputType: "erc20_tx", expected: exp("transfer", { to: A, amount: "1" }), got: { ...row({}).got, tx: { decoded_function: "transfer", risk: "PERIGO" } }, gotTxParams: { to: A } }),
      row({ id: "null", inputType: "erc20_tx", expected: exp(null, {}), got: { ...row({}).got, tx: { decoded_function: null, risk: "INDETERMINADO" } }, gotTxParams: {} }),
    ];
    const t = computeMetricsV12(rows).amended.tx;
    assert.deepEqual([t.knownFunctionAgreement.k, t.knownFunctionAgreement.n], [1, 3]);
    assert.equal(t.nullNullCount, 1);
    assert.equal(t.missingParams, 2, "spender ausente na função errada + amount ausente");
    assert.equal(t.unexpectedParams, 1, "o 'to' de transfer não era esperado em approve");
    assert.deepEqual([t.perParamExpectedDenominator.amount?.k, t.perParamExpectedDenominator.amount?.n], [2, 3], "ausente conta como erro no denominador da chave esperada");
  });

  test("n = 0 é não aplicável; denominador efetivo < 5 é descritivo; partição P1/P2/ABSTEM soma os maliciosos", () => {
    const m = computeMetricsV12([row({ label: "malicioso", output: "OK" }), row({ label: "malicioso", output: "ABSTEM" }), row({ label: "malicioso", output: "PERIGO" })]);
    assert.equal(m.amended.educational.detectionsRaw.notApplicable, true);
    assert.equal(m.amended.educational.detectionsRaw.value, null);
    assert.equal(m.primary.P1_falseReassurance.descriptiveOnly, true);
    assert.equal(m.primary.maliciousPartitionHolds, true);
  });

  test("paridade: as 16 métricas históricas e os diagnósticos da 1.1 são idênticos aos executores anteriores", () => {
    const set = buildArtificialSet();
    const outs = ["OK", "ALERTA", "PERIGO", "ABSTEM"] as const;
    const preds = set.map((c, i) => ({ id: c.id, output: outs[i % 4] as (typeof outs)[number], provenance: "INCONCLUSIVE", code_lookup: "NAO_APLICAVEL", text_match: "NAO_APLICAVEL", se_indicators: [], tx: null, txParams: null, reasons: i % 3 ? ["motivo"] : [] }));
    const rows = joinForScoring(set, preds);
    const m = computeMetricsV12(rows);
    const legacy10 = computeMetrics(rows as never);
    const legacy11 = computeMetricsV11(rows as never);
    for (const k of Object.keys(legacy10).filter((x) => x !== "protocol")) assert.deepEqual((m as Record<string, unknown>)[k], (legacy10 as Record<string, unknown>)[k], k);
    for (const k of ["txParameters", "justification", "strata", "educationalNoticeFalsePositives", "okOnAmbiguous"]) assert.deepEqual((m as Record<string, unknown>)[k], (legacy11 as Record<string, unknown>)[k], k);
  });
});

describe("execução única e recuperação", () => {
  const bytes = toJsonl(buildArtificialSet());
  const sha = sha256Hex(bytes);
  const ctx = (root: string, id = "camp-teste") => ({ root, campaignId: id, executorSha256: "e".repeat(64), protocol: "ep03-eval-protocol/1.2", schema: "urn:aegis:eval:v13:case:1.0", authorizationRef: "teste-artificial" });
  const args = (o: object = {}) => ({ bytes, authorizedSha256: sha, precheck: () => [], process: async () => ({ ok: true }), serialize: (r: unknown, a: string) => JSON.stringify({ r, a }), ...o });

  test("conclusão com recibo; repetição, hash trocado (reserialização) e mesmo conjunto noutra campanha são recusados", async () => {
    const root = tmp();
    const r = await runCampaign(ctx(root), args());
    assert.equal(r.receipt.dataset_sha256, sha);
    await assert.rejects(runCampaign(ctx(root), args()), /já concluída/);
    const reser = new TextEncoder().encode(new TextDecoder().decode(bytes).replace(/"split":"eval"/, '"split" : "eval"'));
    await assert.rejects(runCampaign(ctx(root), args({ bytes: reser, authorizedSha256: sha256Hex(reser) })), /já concluída|outro conjunto/);
    await assert.rejects(runCampaign(ctx(root), args({ bytes: reser })), /difere do autorizado/);
    await assert.rejects(runCampaign(ctx(root, "camp-outra"), args()), /já concluído na campanha camp-teste/);
    assert.ok(readJournal(ctx(root)).filter((e) => e.status === "RECUSADA").length >= 3, "toda recusa registrada");
  });

  test("concorrência: duas execuções simultâneas → uma recusada pela trava exclusiva", async () => {
    const root = tmp();
    let release: () => void = () => {};
    const slow = new Promise<{ ok: boolean }>((res) => (release = () => res({ ok: true })));
    const first = runCampaign(ctx(root), args({ process: () => slow }));
    await assert.rejects(runCampaign(ctx(root), args()), /trava da campanha/);
    release();
    await first;
  });

  test("concorrência entre processos: dois processos Node disputam a trava; exatamente um conclui", async () => {
    const root = tmp();
    const bytesFile = join(root, "fx.jsonl");
    writeFileSync(bytesFile, bytes);
    const script = join(root, "worker.mjs");
    writeFileSync(
      script,
      `const { runCampaign } = await import(${JSON.stringify(`file:///${join(REPO_ROOT, "tools", "dataset", "v13", "campaign.ts").replaceAll("\\", "/")}`)});
       const fs = await import("node:fs");
       const b = fs.readFileSync(process.argv[2]);
       try { await runCampaign({ root: process.argv[3], campaignId: "proc", executorSha256: "e".repeat(64), protocol: "p", schema: "s", authorizationRef: "t" },
         { bytes: b, authorizedSha256: process.argv[4], precheck: () => [], process: () => new Promise((r) => setTimeout(() => r(1), 400)), serialize: () => "{}" });
         console.log("CONCLUIU"); } catch (e) { console.log("RECUSOU " + e.message); }`,
    );
    const run = () =>
      new Promise<string>((res) => {
        const p = spawn(process.execPath, [script, bytesFile, root, sha]);
        let out = "";
        p.stdout.on("data", (d) => (out += d));
        p.on("close", () => res(out.trim()));
      });
    const outs = await Promise.all([run(), run()]);
    assert.equal(outs.filter((o) => o === "CONCLUIU").length, 1, outs.join(" / "));
  });

  test("falha técnica: lote inteiro invalidado; no máximo três inícios", async () => {
    const root = tmp();
    const fail = args({ process: async () => Promise.reject(new Error("falha artificial")) });
    for (let i = 0; i < 3; i++) await assert.rejects(runCampaign(ctx(root), fail), /falha artificial/);
    await assert.rejects(runCampaign(ctx(root), args()), /limite de 3 inícios/);
    assert.equal(campaignState(ctx(root)).starts, 3);
  });

  test("queda após INICIADA ou após as métricas: estado órfão bloqueia até auditoria; a auditoria consome a tentativa", async () => {
    for (const fault of ["apos_inicio", "apos_metricas"] as const) {
      const root = tmp();
      await assert.rejects(runCampaign(ctx(root), args({ fault })), SimulatedCrash);
      await assert.rejects(runCampaign(ctx(root), args()), /trava da campanha ativa ou órfã/);
      releaseOrphanAfterAudit(ctx(root), "auditoria-artificial-001");
      const ok = await runCampaign(ctx(root), args());
      assert.equal(ok.receipt.dataset_sha256, sha, fault);
      assert.equal(campaignState(ctx(root)).starts, 2);
    }
  });

  test("queda após a saída sem recibo: sem prova inequívoca, bloqueia; queda após o recibo: reconcilia sem reclassificar e recusa repetição", async () => {
    const r1 = tmp();
    await assert.rejects(runCampaign(ctx(r1), args({ fault: "apos_saida" })), SimulatedCrash);
    await assert.rejects(runCampaign(ctx(r1), args()), /órfã/);
    const r2 = tmp();
    let calls = 0;
    await assert.rejects(runCampaign(ctx(r2), args({ fault: "apos_recibo", process: async () => (calls++, { ok: true }) })), SimulatedCrash);
    await assert.rejects(runCampaign(ctx(r2), args({ process: async () => (calls++, { ok: true }) })), /reconciliada/);
    assert.equal(calls, 1, "nenhuma nova classificação");
    assert.ok(readJournal(ctx(r2)).some((e) => e.status === "RECONCILIADA"));
    await assert.rejects(runCampaign(ctx(r2), args()), /já concluída/);
  });
});

describe("modo final bloqueado", () => {
  test("pré-condições metodológicas reais pendentes recusam ANTES de abrir a campanha (nenhuma tentativa consumida)", async () => {
    const root = tmp();
    await assert.rejects(
      runFinalV13Amended({ datasetPath: "x", manifestPath: "x", authorizationPath: "x", ledgersPath: "x", referenceFixturePath: DEV_FIXTURE, confirm: "AUTORIZO A AVALIACAO V13", campaignRoot: root }),
      /pré-condições metodológicas pendentes: revisão humana independente/,
    );
    assert.deepEqual(readdirSync(root), [], "nada gravado na raiz de campanhas");
  });

  test("sem confirmação literal, recusado", async () => {
    await assert.rejects(runFinalV13Amended({ datasetPath: "x", manifestPath: "x", authorizationPath: "x", ledgersPath: "x", referenceFixturePath: DEV_FIXTURE, confirm: "SIM" }), /confirmação literal/);
  });

  test("com manifesto selado e autorização artificiais, o registro de referência NÃO aprovado bloqueia (e a recusa vai ao journal)", async () => {
    const root = tmp();
    const set = buildArtificialSet();
    const bytes = toJsonl(set);
    const ds = join(root, "fx.jsonl");
    writeFileSync(ds, bytes);
    const m = artificialManifest(sha256Hex(bytes), bytes.length);
    m.reference_environment.registry_sha256 = devSha;
    const mp = join(root, "manifest.json");
    writeFileSync(mp, JSON.stringify(m));
    const ap = join(root, "auth.json");
    writeFileSync(ap, JSON.stringify({ campaign_id: m.campaign_id, participant_ref: "decisao-artificial", authorized_at_utc: "2026-12-04T10:00:00Z", authorized_dataset_sha256: sha256Hex(bytes), manifest_sha256: sha256Hex(readFileSync(mp)), decision_ref: "fx-decisao" }));
    const lp = join(root, "ledgers.json");
    const l = ledgersFor(set);
    writeFileSync(lp, JSON.stringify({ production: [...l.production], review: [...l.review], truth: [...l.truth] }));
    const common = { datasetPath: ds, manifestPath: mp, authorizationPath: ap, ledgersPath: lp, referenceFixturePath: DEV_FIXTURE, confirm: "AUTORIZO A AVALIACAO V13", campaignRoot: root, frozen: () => ({ ok: true, mismatches: [] }), executorFreeze: () => ({ ok: true, mismatches: [] }), executorTag: "eval-v13-executor-frozen-v2", preconditions: [] };
    await assert.rejects(runFinalV13Amended(common), (e: unknown) => e instanceof CampaignRefused && /não aprovado/.test((e as Error).message));
    assert.ok(readJournal({ root, campaignId: m.campaign_id, executorSha256: "", protocol: "", schema: "", authorizationRef: null }).some((e) => e.status === "RECUSADA"));
    // Caminho completo com aprovação INJETADA só no teste: classifica as 120 fixtures e sela a saída.
    const r = await runFinalV13Amended({ ...common, campaignRoot: tmp(), approvedRegistry: () => true });
    assert.equal(r.receipt.dataset_sha256, sha256Hex(bytes));
  });
});
