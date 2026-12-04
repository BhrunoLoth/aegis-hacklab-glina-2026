/**
 * Contrato aegis-eval-v13/1.0: testes positivos e negativos SÓ com fixtures artificiais descartáveis.
 * Nenhum caso reservado é lido ou criado.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { REPO_ROOT } from "../lib/repo.ts";
import {
  type ContractError,
  decodeErc20,
  parseTransport,
  sha256Hex,
  UINT256_MAX,
  V13_SCHEMA_SHA256,
  validateAuthorization,
  validateManifest,
  validateSemantics,
  validateStructure,
  validateV13Bytes,
  type V13Case,
} from "../dataset/v13/contract.ts";
import { buildArtificialSet, ledgersFor, toJsonl } from "./fixtures/v13-artificial.ts";

const base = buildArtificialSet();
const clone = (): V13Case[] => structuredClone(base);
const enc = (s: string) => new TextEncoder().encode(s);
const layers = (es: ContractError[]) => new Set(es.map((e) => e.layer));
const msgs = (es: ContractError[]) => es.map((e) => `${e.layer}: ${e.message}`).join(" | ");
const firstOf = (kind: V13Case["input_type"], f: (c: V13Case) => boolean = () => true) => {
  const i = base.findIndex((c) => c.input_type === kind && f(c));
  return { i, c: structuredClone(base[i] as V13Case) };
};

describe("v13: controle positivo e hash do schema recebido", () => {
  test("o conjunto artificial de 120 linhas passa em todas as camadas (inclui ledgers)", () => {
    const r = validateV13Bytes(toJsonl(base), { ledgers: ledgersFor(base) });
    assert.deepEqual(r.errors, []);
    assert.equal(r.cases.length, 120);
  });
  test("o schema integrado é exatamente o recebido no pacote (sha256 conferido no manifesto modelo)", () => {
    const tpl = JSON.parse(readFileSync(join(REPO_ROOT, "docs", "v13", "AEGIS_EVAL_V13_MANIFEST_TEMPLATE.json"), "utf8"));
    assert.equal(tpl.schema.sha256, V13_SCHEMA_SHA256);
    assert.equal(sha256Hex(readFileSync(join(REPO_ROOT, "docs", "v13", "AEGIS_EVAL_V13_SCHEMA.json"))), V13_SCHEMA_SHA256);
  });
});

describe("v13: transporte e JSON estrito", () => {
  const good = new TextDecoder().decode(toJsonl(base));
  test("BOM, CRLF, LF final ausente, linha vazia interna e UTF-8 inválido são recusados", () => {
    assert.ok(parseTransport(enc(String.fromCharCode(0xfeff) + good)).errors.some((e) => /BOM/.test(e.message)));
    assert.ok(parseTransport(enc(good.replace(/\n/g, "\r\n"))).errors.some((e) => /CR/.test(e.message)));
    assert.ok(parseTransport(enc(good.slice(0, -1))).errors.some((e) => /LF final/.test(e.message)));
    const lines = good.split("\n");
    assert.ok(parseTransport(enc(`${lines[0]}\n\n${lines.slice(1).join("\n")}`)).errors.some((e) => /linha vazia/.test(e.message)));
    assert.ok(parseTransport(new Uint8Array([0x7b, 0xff, 0x7d, 0x0a])).errors.some((e) => /UTF-8/.test(e.message)));
  });
  test("chave JSON duplicada e NaN são recusados pelo parser estrito (sem correção automática)", () => {
    const line = JSON.stringify(base[0]);
    const dup = line.replace('"split":"eval"', '"split":"eval","split":"eval"');
    assert.ok(parseTransport(enc(`${dup}\n`)).errors.some((e) => e.layer === "JSON" && /duplicada/i.test(e.message)));
    assert.ok(parseTransport(enc('{"a":NaN}\n')).errors.some((e) => e.layer === "JSON"));
  });
});

describe("v13: estrutura (espelho do schema)", () => {
  test("aceita os cinco tipos e as quatro formas de função (inclui nula)", () => {
    for (const k of ["url", "wallet", "code_message", "message", "erc20_tx"] as const) assert.deepEqual(validateStructure(firstOf(k).c, 0), [], k);
    for (const fn of ["transfer", "approve", "transferFrom", null]) assert.deepEqual(validateStructure(firstOf("erc20_tx", (c) => c.expected.tx?.decoded_function === fn).c, 0), [], String(fn));
  });
  test("recusa campo extra, enum fora da lista, chave obrigatória ausente, params incompletos ou inesperados, tx fora de transação e saída preferida fora das aceitáveis", () => {
    const cases: Array<[string, (c: V13Case) => void, V13Case["input_type"]]> = [
      ["campo extra no topo", (c) => Object.assign(c, { extra: 1 }), "url"],
      ["campo extra no input", (c) => Object.assign(c.input, { foo: "x" }), "url"],
      ["enum de canal", (c) => Object.assign(c.input, { channel: "pombo" }), "code_message"],
      ["code_message sem message_text", (c) => delete (c.input as Record<string, unknown>).message_text, "code_message"],
      ["params incompletos", (c) => delete (c.expected.tx?.params as Record<string, unknown>).amount, "erc20_tx"],
      ["params inesperados", (c) => Object.assign(c.expected.tx?.params ?? {}, { extra: "1" }), "erc20_tx"],
      ["tx em não transação", (c) => Object.assign(c.expected, { tx: { decoded_function: null, params: {}, risk: "INDETERMINADO", explicacao_esperada: "x" } }), "url"],
      ["saída preferida fora das aceitáveis", (c) => Object.assign(c.expected, { output: "PERIGO" }), "url"],
      ["id fora do padrão", (c) => Object.assign(c, { id: "V13-121" }), "url"],
      ["human_label_review falso", (c) => Object.assign(c.origin, { human_label_review: false }), "url"],
    ];
    for (const [name, mutate, kind] of cases) {
      const { c } = firstOf(kind, (x) => x.label !== "malicioso" || name !== "saída preferida fora das aceitáveis");
      if (name === "saída preferida fora das aceitáveis") c.expected.acceptable_outputs = ["OK"];
      mutate(c);
      assert.ok(validateStructure(c, 0).length > 0, name);
    }
    const { c: mal } = firstOf("url", (x) => x.label === "malicioso");
    mal.expected.acceptable_outputs = ["OK", "PERIGO"];
    assert.ok(validateStructure(mal, 0).some((e) => /malicioso/.test(e.message)));
  });
});

describe("v13: ressalvas da auditoria independente (passam no schema, falham na semântica)", () => {
  test("comunicado autêntico com message_text só de espaço", () => {
    const { c } = firstOf("code_message", (x) => x.audit.document_truth === "texto_autentico");
    c.input.message_text = " ";
    assert.deepEqual(validateStructure(c, 0), [], "o schema estrutural aceita");
    assert.ok(validateSemantics(c, 0).some((e) => /vazio após remover espaços/.test(e.message)));
  });
  test("amount ABI acima de 2^256−1", () => {
    const { c } = firstOf("erc20_tx", (x) => x.expected.tx?.decoded_function === "approve");
    (c.expected.tx as NonNullable<V13Case["expected"]["tx"]>).params.amount = (UINT256_MAX + 1n).toString();
    assert.deepEqual(validateStructure(c, 0), [], "o schema estrutural aceita");
    assert.ok(validateSemantics(c, 0).some((e) => /acima de 2\^256/.test(e.message)));
  });
  test("value do envelope: acima de 2^256−1, mais de 78 dígitos ou não canônico", () => {
    for (const [v, re] of [[(UINT256_MAX + 1n).toString(), /acima de 2\^256/], ["9".repeat(79), /78 dígitos/], ["007", /não canônico/]] as const) {
      const { c } = firstOf("erc20_tx");
      c.input.value = v;
      assert.deepEqual(validateStructure(c, 0), [], `estrutura aceita ${v.slice(0, 8)}`);
      assert.ok(validateSemantics(c, 0).some((e) => re.test(e.message)), v.slice(0, 8));
    }
  });
});

describe("v13: coerência do gabarito e regras semânticas", () => {
  test("gabarito ABI comparado com decodificação independente dos dados", () => {
    const { c } = firstOf("erc20_tx", (x) => x.expected.tx?.decoded_function === "transfer");
    assert.equal(decodeErc20(String(c.input.data))?.fn, "transfer");
    (c.expected.tx as NonNullable<V13Case["expected"]["tx"]>).params.amount = "1";
    assert.ok(validateSemantics(c, 0).some((e) => /difere da decodificação/.test(e.message)));
    const { c: c2 } = firstOf("erc20_tx", (x) => x.expected.tx?.decoded_function === "transfer");
    Object.assign(c2.expected.tx ?? {}, { decoded_function: null, params: {} });
    assert.ok(validateSemantics(c2, 0).some((e) => /decodificam/.test(e.message)));
  });
  test("cenário × verdade documental, ambíguo com as quatro saídas, autoria e família que codifica classe", () => {
    const { c: a } = firstOf("code_message", (x) => x.scenario_key === "autentico_pedido_perigoso");
    a.audit.document_truth = "texto_divergente";
    a.expected.text_match = "DIVERGENT";
    assert.ok(validateSemantics(a, 0).some((e) => /exige texto_autentico/.test(e.message)));
    const { c: b } = firstOf("url", (x) => x.label === "ambiguo");
    b.expected.acceptable_outputs = ["OK", "ALERTA", "PERIGO", "ABSTEM"];
    assert.ok(validateSemantics(b, 0).some((e) => /quatro saídas/.test(e.message)));
    const { c: h } = firstOf("url");
    h.origin.generator = "HUMANO";
    assert.ok(validateSemantics(h, 0).some((e) => /nao_aplicavel/.test(e.message)));
    const { c: f } = firstOf("url");
    f.audit.family_id = "F-malicioso-01";
    assert.ok(validateSemantics(f, 0).some((e) => /codifica a classe/.test(e.message)));
  });
});

describe("v13: conjunto e cotas", () => {
  test("IDs extremos válidos; duplicata de ID, entrada repetida com ordem de propriedades distinta e linha a menos são recusadas", () => {
    assert.ok(base.some((c) => c.id === "V13-001") && base.some((c) => c.id === "V13-120"));
    const d = clone();
    (d[1] as V13Case).id = (d[0] as V13Case).id;
    assert.ok(validateV13Bytes(toJsonl(d)).errors.some((e) => /identificador duplicado/.test(e.message)));
    const r = clone();
    const u = r.findIndex((c) => c.input_type === "url");
    const w = r.findIndex((c, i) => c.input_type === "url" && i !== u);
    (r[w] as V13Case).input = structuredClone((r[u] as V13Case).input);
    const wl = r.findIndex((c) => c.input_type === "wallet");
    const wl2 = r.findIndex((c, i) => c.input_type === "wallet" && i !== wl);
    const src = (r[wl] as V13Case).input;
    (r[wl2] as V13Case).input = { chainId: src.chainId, address: src.address }; // ordem de chaves trocada
    const es = validateV13Bytes(toJsonl(r)).errors;
    assert.ok(es.filter((e) => /entrada duplicada/.test(e.message)).length >= 2, msgs(es));
    assert.ok(validateV13Bytes(toJsonl(clone().slice(0, 119))).errors.some((e) => /quantidade/.test(e.message)));
  });
  test("classe ou cota inválida rejeita o conjunto inteiro", () => {
    const q = clone();
    const i = q.findIndex((c) => c.label === "ambiguo" && c.input_type === "url");
    Object.assign(q[i] as V13Case, { label: "legitimo", expected: { ...(q[i] as V13Case).expected, output: "OK", acceptable_outputs: ["OK"] } });
    const r = validateV13Bytes(toJsonl(q));
    assert.equal(r.cases.length, 0);
    assert.ok(r.errors.some((e) => e.layer === "CONJUNTO" && /legitimo×url/.test(e.message)));
  });
  test("referências de auditoria precisam resolver nos ledgers privados", () => {
    const l = ledgersFor(base);
    const partial = { ...l, review: new Set([...l.review].slice(1)) };
    assert.ok(validateV13Bytes(toJsonl(base), { ledgers: partial }).errors.some((e) => e.layer === "REFERENCIAS"));
    assert.ok(layers(validateV13Bytes(toJsonl(base), { ledgers: null }).errors).has("REFERENCIAS"));
  });
});

describe("v13: manifesto e autorização destacada", () => {
  const bytes = toJsonl(base);
  const exp = { datasetSha256: sha256Hex(bytes), lineCount: 120, byteCount: bytes.length, rulesCommit: "0f77322066167a1eb6cf329fbd9dade9e35cd93b", executorTag: "eval-v13-executor-frozen-v2" };
  test("o modelo MODELO_NAO_SELADO do pacote bloqueia o modo final", () => {
    const tpl = JSON.parse(readFileSync(join(REPO_ROOT, "docs", "v13", "AEGIS_EVAL_V13_MANIFEST_TEMPLATE.json"), "utf8"));
    const es = validateManifest(tpl, exp);
    assert.ok(es.some((e) => /MODELO_NAO_SELADO/.test(e.message)));
    assert.ok(es.length >= 8, msgs(es));
  });
  test("manifesto artificial completo passa; hash do conjunto ou da autorização divergente recusa", () => {
    const m = artificialManifest(exp.datasetSha256, bytes.length);
    assert.deepEqual(validateManifest(m, exp), []);
    assert.ok(validateManifest({ ...m, sealed_dataset: { ...m.sealed_dataset, sha256_exact_bytes: "0".repeat(64) } }, exp).length > 0);
    const msha = sha256Hex(JSON.stringify(m));
    const auth = { campaign_id: m.campaign_id, participant_ref: "decisao-artificial-de-teste", authorized_at_utc: "2026-12-04T10:00:00Z", authorized_dataset_sha256: exp.datasetSha256, manifest_sha256: msha, decision_ref: "teste" };
    assert.deepEqual(validateAuthorization(auth, m.campaign_id, exp.datasetSha256, msha), []);
    assert.ok(validateAuthorization({ ...auth, authorized_dataset_sha256: "1".repeat(64) }, m.campaign_id, exp.datasetSha256, msha).length > 0);
    assert.ok(validateAuthorization(null, m.campaign_id, exp.datasetSha256, msha).length > 0);
  });
});

export function artificialManifest(datasetSha: string, byteCount: number) {
  const h = "a".repeat(64);
  return {
    template_version: "aegis-eval-v13-manifest/1.0",
    status: "CONJUNTO_SELADO",
    benchmark_id: "aegis-eval-v13/1.0",
    campaign_id: "fixture-campanha-artificial",
    scope: "fixture artificial",
    rules: { version: "rules-v1.3", commit: "0f77322066167a1eb6cf329fbd9dade9e35cd93b", freeze_manifest_sha256: h, file_count: 14 },
    protocol: { base: "ep03-eval-protocol/1.1", amendment_id: "AEGIS-V13-EMENDA-1", amendment_sha256: h, base_md_sha256: h },
    executor: { previous_tag: "eval-v13-executor-frozen", candidate_commit: "b".repeat(40), new_tag: "eval-v13-executor-frozen-v2", dependency_manifest_sha256: h, runtime_version: "node 24.16.0", fixtures_acceptance_ref: "fx" },
    schema: { id: "urn:aegis:eval:v13:case:1.0", dataset_version: "aegis-eval-v13/1.0", sha256: V13_SCHEMA_SHA256, id_pattern: "x", format: "JSONL" },
    plan: { n: 120, labels: { legitimo: 40, malicioso: 50, ambiguo: 30 }, matrix_ref: "x", method_sha256: h, labeling_sha256: h, generator_prompt_sha256: h, frozen_at_utc: "2026-12-04T00:00:00Z", approval_ref: "fx" },
    reference_environment: { public_spec_sha256: h, registry_sha256: h, reference_time_utc: "2026-12-03T12:00:00Z", network_policy: "sem rede" },
    sealed_dataset: { filename: "fx.jsonl", sha256_exact_bytes: datasetSha, byte_count: byteCount, line_count: 120, observed_quota_report_sha256: h, novelty_review_ref: "fx", private_review_ledger_sha256: h, provenance_ledger_sha256: h, signed_receipt_ref: "fx", sealed_at_utc: "2026-12-04T00:00:00Z" },
    roles: { custodian: "c", authors: ["a"], reviewers: ["r1", "r2"], adjudicator: "j", operator: "o", rule_author_overlap: false, prior_exposure_disclosure: "fx", model_families_versions: [], independence_assessment: "não estabelecida (fixture)" },
    authorization: { participant_ref: null, authorized_at_utc: null, authorized_dataset_sha256: null },
    execution_receipt_separate: true,
  };
}
