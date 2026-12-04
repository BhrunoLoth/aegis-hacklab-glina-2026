import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  LIMITS,
  memoryCheckpointStore,
  serializeManifest,
  urlEntry,
  verifyUrl,
} from "../../src/index.ts";
import { baseManifest, buildRegistry, CONFIG, deps, KEYS, NOW, URLS } from "./fixtures.ts";

// I13: o núcleo nunca pode acessar a rede por conta própria (nem a URL informada).
let realFetch: typeof fetch;
beforeEach(() => {
  realFetch = globalThis.fetch;
  globalThis.fetch = (() => {
    throw new Error("fetch proibido no núcleo");
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("manifesto válido (positivos)", () => {
  test("URL oficial exata → RECOGNIZED com versão, validade e emissor", async () => {
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry()));
    assert.equal(r.state, "RECOGNIZED");
    assert.equal(r.registry?.registryVersion, 3);
    assert.equal(r.registry?.expiresAt, "2026-12-31T00:00:00Z");
    assert.equal(r.entry?.entryId, "url-portal");
    assert.equal(r.scenario, "local-preview");
    assert.ok(r.reasons.some((x) => /Cenário fictício e local/.test(x)));
    assert.match(r.guidance, /não que o investimento seja seguro/);
    assert.match(r.guidance, /não ficam automaticamente autenticadas/);
  });

  test("query oficial preservada → RECOGNIZED", async () => {
    const r = await verifyUrl(URLS.comunicados, deps(await buildRegistry()));
    assert.equal(r.state, "RECOGNIZED");
  });

  test("variações que o parser padroniza (host em maiúsculas, :443) → RECOGNIZED", async () => {
    const d = deps(await buildRegistry());
    for (const u of [
      "https://PORTAL.Aurora-Invest.example/investidor",
      "https://portal.aurora-invest.example:443/investidor",
      "  https://portal.aurora-invest.example/investidor  ",
    ]) {
      assert.equal((await verifyUrl(u, d)).state, "RECOGNIZED", u);
    }
  });

  test("fragmento (#) NÃO é descartado: rota SPA diferente não é reconhecida em silêncio", async () => {
    const d = deps(await buildRegistry());
    for (const frag of ["#topo", "#/pagamento", "#!/resgate"]) {
      const r = await verifyUrl(`${URLS.portal}${frag}`, d);
      assert.equal(r.state, "UNRECOGNIZED", frag);
      assert.equal(r.canonical, `${URLS.portal}${frag}`);
      assert.ok(r.reasons.some((x) => /trecho após #/.test(x)));
    }
  });

  test("fragmento registrado explicitamente pela empresa é reconhecido só com o mesmo fragmento", async () => {
    const m = baseManifest();
    m.entries.push(
      urlEntry({ entryId: "url-spa", url: "https://app.aurora-invest.example/#/extrato", label: "Extrato (SPA)", status: "ACTIVE", validUntil: "2027-06-30T00:00:00Z" }),
    );
    const d = deps(await buildRegistry({ manifest: m }));
    assert.equal((await verifyUrl("https://app.aurora-invest.example/#/extrato", d)).state, "RECOGNIZED");
    assert.equal((await verifyUrl("https://app.aurora-invest.example/#/transferir", d)).state, "UNRECOGNIZED");
    assert.equal((await verifyUrl("https://app.aurora-invest.example/", d)).state, "UNRECOGNIZED");
  });

  test("consultas repetidas legítimas da mesma versão continuam reconhecidas", async () => {
    // Leitura pública repetida é legítima (I7); não confundir com reuso de autorização financeira.
    const d = deps(await buildRegistry());
    for (let i = 0; i < 5; i++) assert.equal((await verifyUrl(URLS.portal, d)).state, "RECOGNIZED");
    assert.equal(d.calls, 5);
    assert.equal(d.checkpoints.get()?.version, 3);
  });
});

describe("integridade e autenticidade (I1, I4, I12)", () => {
  test("conteúdo adulterado após a assinatura → INVALID", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(
        await buildRegistry({
          tamperManifest: (t) => t.replace("Portal do investidor", "Portal do lnvestidor"),
        }),
      ),
    );
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /alterado depois de assinado/.test(x)));
    assert.equal(r.registry, undefined, "nenhum dado do registro inválido é exibido");
  });

  test("um único byte de espaço a mais no manifesto → INVALID (hash dos bytes exatos)", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ tamperManifest: (t) => `${t} ` })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("URL fraudulenta inserida no manifesto sem nova assinatura → INVALID, nunca RECOGNIZED", async () => {
    const evil = "https://portal.aurora-invest.example.golpe.example/investidor";
    const forged = baseManifest({
      entries: [
        urlEntry({
          entryId: "url-portal",
          url: evil,
          label: "Portal",
          status: "ACTIVE",
          validUntil: "2027-06-30T00:00:00Z",
        }),
      ],
    });
    const r = await verifyUrl(
      evil,
      deps(await buildRegistry({ tamperManifest: () => serializeManifest(forged) })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("assinatura corrompida → INVALID", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(
        await buildRegistry({
          tamperAnchor: (t) => t.replace(/"signature": "0x(..)/, '"signature": "0xff'),
        }),
      ),
    );
    assert.equal(r.state, "INVALID");
  });

  test("autoridade desconhecida → INVALID", async () => {
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ signer: KEYS.stranger })));
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /não foi assinado pela autoridade configurada/.test(x)));
  });

  test("chave de autorização de operações não pode assinar registro → INVALID (separação de chaves)", async () => {
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ signer: KEYS.approver })));
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /chave de autorização de operações/.test(x)));
  });

  test("a autoridade vem da configuração fixada, não do conteúdo recebido", async () => {
    // Um atacante assina com a própria chave e altera o campo issuerId: continua INVALID.
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ signer: KEYS.stranger }), {
        config: { ...CONFIG },
      }),
    );
    assert.equal(r.state, "INVALID");
  });

  test("assinatura de outro domínio EIP-712 (chainId diferente) → INVALID (I3)", async () => {
    const otherDomainSigner = {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- wrapper de teste
      signTypedData: (args: any) =>
        KEYS.registry.signTypedData({ ...args, domain: { ...args.domain, chainId: 11155111 } }),
    };
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ signer: otherDomainSigner })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("âncora de outro emissor (assinada pela autoridade) → INVALID", async () => {
    const m = baseManifest({ issuerId: "outra-empresa" });
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: m })));
    assert.equal(r.state, "INVALID");
  });

  test("âncora e manifesto com versões divergentes → INVALID", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(
        await buildRegistry({
          tamperManifest: (t) => t.replace('"registryVersion": 3', '"registryVersion": 4'),
        }),
      ),
    );
    assert.equal(r.state, "INVALID");
  });
});

describe("tempo, versão e rollback (I6, I7)", () => {
  test("manifesto expirado → STALE", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry(), { now: new Date("2027-01-02T00:00:00Z") }),
    );
    assert.equal(r.state, "STALE");
  });

  test("emissão no futuro além da tolerância → INVALID", async () => {
    const m = baseManifest({ issuedAt: "2026-12-03T12:10:00Z" });
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: m })));
    assert.equal(r.state, "INVALID");
  });

  test("emissão no futuro dentro da tolerância de relógio → aceita", async () => {
    const m = baseManifest({ issuedAt: "2026-12-03T12:04:00Z" });
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: m })));
    assert.equal(r.state, "RECOGNIZED");
  });

  test("validade incoerente (expira antes de emitir) → INVALID", async () => {
    const m = baseManifest({ expiresAt: "2026-11-30T00:00:00Z" });
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: m })));
    assert.equal(r.state, "INVALID");
  });

  test("versão anterior à já verificada → INVALID (rollback)", async () => {
    const checkpoints = memoryCheckpointStore({ version: 4, hash: "0xabc" });
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry(), { checkpoints }));
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /retrocesso/.test(x)));
  });

  test("versão abaixo do mínimo fixado no verificador → INVALID", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry(), { config: { ...CONFIG, minRegistryVersion: 5 } }),
    );
    assert.equal(r.state, "INVALID");
  });

  test("mesma versão com conteúdo diferente → INVALID (conflito)", async () => {
    const d = deps(await buildRegistry());
    assert.equal((await verifyUrl(URLS.portal, d)).state, "RECOGNIZED");
    const other = baseManifest({ issuerName: "Aurora Investimentos (fictícia) v2" });
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ manifest: other }), { checkpoints: d.checkpoints }),
    );
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /mesma versão/.test(x)));
  });

  test("versão mais nova válida avança o checkpoint e a antiga passa a ser recusada", async () => {
    const checkpoints = memoryCheckpointStore();
    const v4 = baseManifest({ registryVersion: 4 });
    assert.equal(
      (await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: v4 }), { checkpoints })))
        .state,
      "RECOGNIZED",
    );
    assert.equal(
      (await verifyUrl(URLS.portal, deps(await buildRegistry(), { checkpoints }))).state,
      "INVALID",
    );
  });

  test("entrada com validade própria encerrada → UNRECOGNIZED", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry(), { now: new Date("2026-12-30T00:00:00Z") }),
    );
    assert.equal(r.state, "RECOGNIZED");
    const m = baseManifest();
    const first = m.entries[0];
    assert.ok(first);
    m.entries[0] = { ...first, validUntil: "2026-12-02T00:00:00Z" };
    const r2 = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: m })));
    assert.equal(r2.state, "UNRECOGNIZED");
  });
});

describe("revogação", () => {
  test("revogação autenticada → REVOKED com data e motivo", async () => {
    const r = await verifyUrl(URLS.promoRevogada, deps(await buildRegistry()));
    assert.equal(r.state, "REVOKED");
    assert.ok(r.reasons.some((x) => /Campanha encerrada/.test(x)));
    assert.equal(r.entry?.revokedAt, "2026-11-20T00:00:00Z");
  });

  test("REVOKED prevalece sobre STALE para entrada revogada de forma autenticada", async () => {
    const r = await verifyUrl(
      URLS.promoRevogada,
      deps(await buildRegistry(), { now: new Date("2027-02-01T00:00:00Z") }),
    );
    assert.equal(r.state, "REVOKED");
  });

  test("revogação não autenticada (status alterado sem assinatura) → INVALID, nunca REVOKED", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(
        await buildRegistry({
          tamperManifest: (t) =>
            t.replace(
              /("entryId": "url-portal"[\s\S]*?"status": )"ACTIVE"/,
              '$1"REVOKED", "revokedAt": "2026-12-02T00:00:00Z", "revocationReason": "x"',
            ),
        }),
      ),
    );
    assert.equal(r.state, "INVALID");
  });

  test("revogação assinada por chave desconhecida → INVALID", async () => {
    const m = baseManifest();
    const first = m.entries[0];
    assert.ok(first);
    m.entries[0] = {
      ...first,
      status: "REVOKED",
      revokedAt: "2026-12-02T00:00:00Z",
      revocationReason: "falsa",
    };
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ manifest: m, signer: KEYS.stranger })),
    );
    assert.equal(r.state, "INVALID");
  });
});

describe("URLs semelhantes, subdomínios, caminhos e parâmetros (exatidão)", () => {
  const cases: Array<[string, string]> = [
    ["domínio parecido (l no lugar de i)", "https://portal.aurora-lnvest.example/investidor"],
    [
      "domínio oficial como subdomínio de outro",
      "https://portal.aurora-invest.example.golpe.example/investidor",
    ],
    ["hífen no lugar do ponto", "https://portal-aurora-invest.example/investidor"],
    ["homógrafo com letra cirílica", "https://portal.аurora-invest.example/investidor"],
    ["subdomínio não autorizado", "https://app.portal.aurora-invest.example/investidor"],
    ["domínio pai não autorizado para o caminho", "https://aurora-invest.example/investidor"],
    ["barra final adicionada", "https://portal.aurora-invest.example/investidor/"],
    ["caminho com caixa diferente", "https://portal.aurora-invest.example/Investidor"],
    ["caminho estendido", "https://portal.aurora-invest.example/investidor/pagamento"],
    ["parâmetro acrescentado", "https://portal.aurora-invest.example/investidor?ref=whatsapp"],
    ["parâmetro alterado", "https://aurora-invest.example/comunicados?canal=extra"],
    ["parâmetro com caixa diferente", "https://aurora-invest.example/comunicados?canal=OFICIAL"],
    ["parâmetro adicional", "https://aurora-invest.example/comunicados?canal=oficial&x=1"],
    ["parâmetro removido", "https://aurora-invest.example/comunicados"],
  ];
  for (const [name, url] of cases) {
    test(`${name} → UNRECOGNIZED`, async () => {
      const r = await verifyUrl(url, deps(await buildRegistry()));
      assert.equal(r.state, "UNRECOGNIZED", url);
      assert.notEqual(r.registry, undefined, "registro válido foi consultado");
    });
  }
});

describe("entradas não interpretáveis → INCONCLUSIVE (sem consultar o registro)", () => {
  const cases: Array<[string, string]> = [
    [
      "credenciais com @ para disfarçar o host",
      "https://portal.aurora-invest.example@golpe.example/investidor",
    ],
    ["usuário e senha embutidos", "https://user:senha@portal.aurora-invest.example/investidor"],
    ["@ com usuário vazio", "https://@portal.aurora-invest.example/investidor"],
    ["http sem TLS", "http://portal.aurora-invest.example/investidor"],
    ["sem esquema", "portal.aurora-invest.example/investidor"],
    ["porta não padrão", "https://portal.aurora-invest.example:8443/investidor"],
    ["host com ponto final", "https://portal.aurora-invest.example./investidor"],
    ["espaço interno", "https://portal.aurora-invest.example/inves tidor"],
    ["esquema javascript", "javascript:alert(1)"],
    ["vazio", "   "],
    [
      "acima do limite de tamanho",
      `https://portal.aurora-invest.example/${"a".repeat(LIMITS.maxUrlLength)}`,
    ],
  ];
  for (const [name, url] of cases) {
    test(`${name}`, async () => {
      const d = deps(await buildRegistry());
      const r = await verifyUrl(url, d);
      assert.equal(r.state, "INCONCLUSIVE", url);
      assert.equal(d.calls, 0, "registro não deve ser consultado para entrada inválida");
    });
  }
});

describe("formato estrito do registro", () => {
  test("campo desconhecido no manifesto (assinado) → INVALID", async () => {
    const text = serializeManifest(baseManifest()).replace(
      '"schema": "aegis.manifest/v1",',
      '"schema": "aegis.manifest/v1",\n  "bonus": true,',
    );
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifestText: text })));
    assert.equal(r.state, "INVALID");
  });

  test("campo desconhecido em entrada (assinado) → INVALID", async () => {
    const text = serializeManifest(baseManifest()).replace(
      '"entryId": "url-portal",',
      '"entryId": "url-portal", "extra": 1,',
    );
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifestText: text })));
    assert.equal(r.state, "INVALID");
  });

  test("campo desconhecido na âncora → INVALID", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ tamperAnchor: (t) => t.replace("{", '{\n  "trusted": true,') })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("chave JSON duplicada no manifesto (assinado) → INVALID antes do parser descartar", async () => {
    // JSON.parse aceitaria e manteria só o último "issuerName"; o parser estrito recusa.
    const text = serializeManifest(baseManifest()).replace(
      '"issuerName": "Aurora Investimentos (fictícia)",',
      '"issuerName": "Aurora Investimentos (fictícia)",\n  "issuerName": "Outra",',
    );
    assert.doesNotThrow(() => JSON.parse(text));
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifestText: text })));
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /chave duplicada/.test(x)));
  });

  test("chave JSON duplicada na âncora → INVALID", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(
        await buildRegistry({ tamperAnchor: (t) => t.replace("{", '{\n  "registryVersion": 9,') }),
      ),
    );
    assert.equal(r.state, "INVALID");
  });

  test("identificador de entrada duplicado (assinado) → INVALID", async () => {
    const m = baseManifest();
    const second = m.entries[1];
    assert.ok(second);
    m.entries[1] = { ...second, entryId: "url-portal" };
    const r = await verifyUrl(URLS.comunicados, deps(await buildRegistry({ manifest: m })));
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /duplicado/.test(x)));
  });

  test("duas entradas para o mesmo endereço (conflito, assinado) → INVALID", async () => {
    const m = baseManifest();
    m.entries.push(
      urlEntry({
        entryId: "url-dup",
        url: URLS.portal,
        label: "Duplicada",
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
    );
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: m })));
    assert.equal(r.state, "INVALID");
  });

  test("display incoerente com o hash da entrada (assinado) → INVALID", async () => {
    const m = baseManifest();
    const first = m.entries[0];
    assert.ok(first && first.kind === "url");
    m.entries[0] = { ...first, display: "https://outro.example/" };
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifest: m })));
    assert.equal(r.state, "INVALID");
  });

  test("manifesto acima do limite de bytes (assinado) → INVALID", async () => {
    const big = serializeManifest(baseManifest()) + " ".repeat(LIMITS.manifestMaxBytes);
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry({ manifestText: big })));
    assert.equal(r.state, "INVALID");
    assert.ok(r.reasons.some((x) => /tamanho máximo/.test(x)));
  });

  test("quantidade de entradas acima do limite (assinado) → INVALID", async () => {
    const entries = Array.from({ length: LIMITS.maxEntries + 1 }, (_, i) =>
      urlEntry({
        entryId: `u-${i}`,
        url: `https://a.example/${i}`,
        label: "x",
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
    );
    const r = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ manifest: baseManifest({ entries }) })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("bytes UTF-8 inválidos no manifesto (assinado) → INVALID", async () => {
    const bytes = await buildRegistry();
    const bad = new Uint8Array([
      ...bytes.manifestBytes.slice(0, 10),
      0xff,
      ...bytes.manifestBytes.slice(11),
    ]);
    const anchorForBad = await buildRegistry({ manifestText: "x" }); // âncora irrelevante: hash falha antes
    const r = await verifyUrl(
      URLS.portal,
      deps({ manifestBytes: bad, anchorBytes: anchorForBad.anchorBytes }),
    );
    assert.equal(r.state, "INVALID");
  });
});

describe("disponibilidade do registro", () => {
  test("falha de rede ao buscar o registro → INCONCLUSIVE (não confirma frescor, I14)", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps(async () => {
        throw new Error("timeout");
      }),
    );
    assert.equal(r.state, "INCONCLUSIVE");
    assert.ok(r.reasons.some((x) => /não está disponível/.test(x)));
  });

  test("resposta vazia do registro → INVALID", async () => {
    const r = await verifyUrl(
      URLS.portal,
      deps({ manifestBytes: new Uint8Array(), anchorBytes: new Uint8Array() }),
    );
    assert.equal(r.state, "INVALID");
  });
});

test("fixtures: chaves de teste distintas por finalidade", () => {
  const addrs = new Set([KEYS.registry.address, KEYS.approver.address, KEYS.stranger.address]);
  assert.equal(addrs.size, 3);
  assert.equal(
    privateKeyToAccount(keccak256(stringToBytes("aegis-test-only:registry-authority"))).address,
    KEYS.registry.address,
  );
  assert.ok(NOW instanceof Date);
});

describe("dimensões separadas: autenticidade, validade, frescor e rollback", () => {
  test("RECOGNIZED: assinatura válida e dentro da validade, mas frescor NÃO confirmado", async () => {
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry()));
    assert.deepEqual(r.checks, {
      authenticity: "VALID",
      validity: "WITHIN",
      freshness: "NOT_CONFIRMED_LOCAL",
      rollback: "NO_REGRESSION_DETECTED",
    });
    assert.ok(r.reasons.some((x) => /Atualidade não confirmada/.test(x)));
  });

  test("STALE: assinatura válida, validade expirada", async () => {
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry(), { now: new Date("2027-01-02T00:00:00Z") }));
    assert.equal(r.checks.authenticity, "VALID");
    assert.equal(r.checks.validity, "EXPIRED");
  });

  test("INVALID por assinatura → autenticidade INVALID; por relógio → validade INVALID; por versão → rollback detectado", async () => {
    const sig = await verifyUrl(URLS.portal, deps(await buildRegistry({ signer: KEYS.stranger })));
    assert.equal(sig.checks.authenticity, "INVALID");
    const time = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry({ manifest: baseManifest({ issuedAt: "2026-12-03T13:00:00Z" }) })),
    );
    assert.deepEqual([time.checks.authenticity, time.checks.validity], ["VALID", "INVALID"]);
    const ver = await verifyUrl(
      URLS.portal,
      deps(await buildRegistry(), { checkpoints: memoryCheckpointStore({ version: 9, hash: "0x00" }) }),
    );
    assert.deepEqual([ver.checks.authenticity, ver.checks.rollback], ["VALID", "REGRESSION_DETECTED"]);
  });

  test("INCONCLUSIVE antes do registro → nada verificado", async () => {
    const r = await verifyUrl("http://x.example/", deps(await buildRegistry()));
    assert.deepEqual(Object.values(r.checks), ["NOT_CHECKED", "NOT_CHECKED", "NOT_CHECKED", "NOT_CHECKED"]);
  });

  test("limite declarado: no primeiro acesso, um registro antigo ainda válido é aceito (checkpoint não é proteção integral)", async () => {
    // v4 existe, mas este navegador nunca a viu: a v3 assinada e válida é aceita.
    const r = await verifyUrl(URLS.portal, deps(await buildRegistry(), { checkpoints: memoryCheckpointStore() }));
    assert.equal(r.state, "RECOGNIZED");
    assert.equal(r.checks.freshness, "NOT_CONFIRMED_LOCAL");
  });
});
