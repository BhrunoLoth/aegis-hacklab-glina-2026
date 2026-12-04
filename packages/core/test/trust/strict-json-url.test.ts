import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { normalizeUrl, parseStrictJson } from "../../src/index.ts";

describe("parser JSON estrito", () => {
  test("equivale a JSON.parse em documentos válidos", () => {
    for (const s of [
      '{"a":1,"b":[true,false,null],"c":{"d":"x\\u00e9\\n"},"e":-1.5e3}',
      "[]",
      '"texto"',
      '  {\n\t"k" : [ 1 , 2 ]\r\n}  ',
    ]) {
      assert.deepEqual(parseStrictJson(s), JSON.parse(s));
    }
  });

  test("rejeita chave duplicada, inclusive escrita com escape equivalente", () => {
    assert.throws(() => parseStrictJson('{"a":1,"a":2}'), /chave duplicada "a"/);
    assert.throws(() => parseStrictJson('{"a":1,"\\u0061":2}'), /chave duplicada "a"/);
    assert.throws(() => parseStrictJson('{"x":{"a":1,"a":1}}'), /chave duplicada/);
  });

  test("rejeita chaves de poluição de protótipo", () => {
    assert.throws(() => parseStrictJson('{"__proto__":{"admin":true}}'), /chave proibida/);
    assert.throws(() => parseStrictJson('{"constructor":1}'), /chave proibida/);
  });

  test("rejeita sintaxe inválida, conteúdo extra, BOM e controles", () => {
    for (const s of [
      '{"a":1,}',
      "[1,]",
      '{"a":1} x',
      "﻿{}",
      '{"a":"\u0001"}',
      "{'a':1}",
      "NaN",
      "01",
      '{"a":1',
      "",
    ]) {
      assert.throws(() => parseStrictJson(s), Error, JSON.stringify(s));
    }
  });

  test("limites de profundidade e de tamanho de string", () => {
    assert.throws(
      () => parseStrictJson("[".repeat(20) + "]".repeat(20), { maxDepth: 8 }),
      /profundidade/,
    );
    assert.doesNotThrow(() => parseStrictJson("[".repeat(8) + "]".repeat(8), { maxDepth: 8 }));
    assert.throws(
      () => parseStrictJson(JSON.stringify("x".repeat(11)), { maxStringLength: 10 }),
      /limite/,
    );
  });
});

describe("normalização de URL", () => {
  test("forma canônica preserva caminho, query e fragmento e remove a porta padrão", () => {
    const r = normalizeUrl("https://Portal.Aurora-Invest.example:443/a/b?x=1&y=2#f");
    assert.deepEqual(r, {
      ok: true,
      canonical: "https://portal.aurora-invest.example/a/b?x=1&y=2#f",
      host: "portal.aurora-invest.example",
      hasFragment: true,
    });
  });

  test("caminho vazio vira /", () => {
    const r = normalizeUrl("https://aurora-invest.example");
    assert.ok(r.ok && r.canonical === "https://aurora-invest.example/");
  });

  test("IDN é convertido em punycode (homógrafos ficam visíveis como xn--)", () => {
    const r = normalizeUrl("https://аurora-invest.example/");
    assert.ok(r.ok && r.host.startsWith("xn--"));
  });

  test("rejeições conservadoras", () => {
    const expect: Array<[string, string]> = [
      ["", "VAZIA"],
      ["ftp://a.example/", "NAO_HTTPS"],
      ["https://a.example:8080/", "PORTA_NAO_PADRAO"],
      ["https://u@a.example/", "CREDENCIAIS_EMBUTIDAS"],
      ["https://a.example./", "HOST_AMBIGUO"],
      ["a.example", "SEM_ESQUEMA"],
      ["https://a .example/", "CARACTERES_INVALIDOS"],
      ["https://[::1", "MALFORMADA"],
    ];
    for (const [input, reason] of expect) {
      const r = normalizeUrl(input);
      assert.ok(!r.ok && r.reason === reason, `${input} → ${JSON.stringify(r)}`);
    }
  });
});
