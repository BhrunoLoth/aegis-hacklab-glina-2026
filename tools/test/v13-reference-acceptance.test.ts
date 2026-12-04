/** Aceite do registro de referência v13: exemplo estrutural, negativos e um registro sintético de capacidade completa (descartável). */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { getAddress, keccak256, stringToHex } from "viem";
import { REPO_ROOT } from "../lib/repo.ts";
import { type CapacityDeclaration, checkReferenceFixture } from "../dataset/v13/reference-acceptance.ts";

const EX = join(REPO_ROOT, "docs", "v13-handoff", "EXAMPLE_REFERENCE_FIXTURE.json");
const example = () => JSON.parse(readFileSync(EX, "utf8")) as Record<string, unknown> & { urls: Array<Record<string, unknown>>; communiques: Array<Record<string, unknown>>; wallets: Array<Record<string, unknown>> };
const enc = (o: unknown) => new TextEncoder().encode(`${JSON.stringify(o, null, 2)}\n`);
const structural = (errs: string[]) => errs.filter((e) => !/^capacidade:|^declaração/.test(e));

test("o exemplo estrutural do pacote é aceito pelo mapeamento congelado e pelo schema do núcleo (só falta capacidade)", async () => {
  const r = await checkReferenceFixture(readFileSync(EX));
  assert.deepEqual(structural(r.errors), []);
  assert.ok(r.errors.some((e) => /capacidade/.test(e)));
});

test("negativos: campo desconhecido, URL fora da forma canônica, texto não normalizado, entryId repetido, revogado sem motivo, código inválido", async () => {
  const cases: Array<[string, (f: ReturnType<typeof example>) => void, RegExp]> = [
    ["campo desconhecido", (f) => Object.assign(f.urls[0] as object, { extra: 1 }), /campo desconhecido/],
    ["URL não canônica", (f) => Object.assign(f.urls[0] as object, { url: "HTTPS://Portal.Exemplo-Ficticio.example" }), /forma canônica/],
    ["texto com CRLF", (f) => Object.assign(f.communiques[0] as object, { text: "linha 1\r\nlinha 2" }), /não normalizado|CR presente/],
    ["entryId repetido", (f) => Object.assign(f.wallets[0] as object, { entryId: "x-u1" }), /repetido/],
    ["revogado sem motivo", (f) => delete (f.urls[1] as Record<string, unknown>).revocationReason, /sem revocationReason/],
    ["código inválido", (f) => Object.assign(f.communiques[0] as object, { code: "XMP-OOOO-UUUU" }), /código/],
  ];
  for (const [name, mutate, re] of cases) {
    const f = example();
    mutate(f);
    const r = await checkReferenceFixture(enc(f));
    assert.ok(structural(r.errors).some((e) => re.test(e)), `${name}: ${structural(r.errors).join(" | ")}`);
  }
});

test("relação autêntico → revogado só conta se o texto citar o objeto revogado", async () => {
  const decl: CapacityDeclaration = { schema: "aegis-v13-reference-capacity/1.0", legit_notices: [], authentic_risk_notices: [], educational_notices: [], revocation_relations: [{ notice: "X-C1", revoked_object: "X-W2" }] };
  const r = await checkReferenceFixture(readFileSync(EX), decl);
  assert.ok(r.errors.some((e) => /não cita X-W2/.test(e)));
});

test("um registro sintético descartável com a capacidade mínima completa é ACEITO (o formato comporta as cotas)", async () => {
  const A = (s: string) => getAddress(`0x${keccak256(stringToHex(`capacidade-${s}`)).slice(26)}`);
  const exp = "2030-03-01T00:00:00Z";
  const urls = [
    ...Array.from({ length: 10 }, (_, i) => ({ entryId: `u${i}`, url: `https://portal.capacidade.example/area-${i}`, status: "ACTIVE", validUntil: exp })),
    ...Array.from({ length: 2 }, (_, i) => ({ entryId: `ur${i}`, url: `https://portal.capacidade.example/antiga-${i}`, status: "REVOKED", revocationReason: "Revogada (fixture de capacidade)." })),
  ];
  const wallets = [
    ...Array.from({ length: 8 }, (_, i) => ({ entryId: `w${i}`, address: A(`w${i}`), chainId: 11155111, role: `carteira ${i}`, status: "ACTIVE" })),
    ...Array.from({ length: 3 }, (_, i) => ({ entryId: `wr${i}`, address: A(`wr${i}`), chainId: 11155111, role: `carteira antiga ${i}`, status: "REVOKED", revocationReason: "Desativada (fixture)." })),
    { entryId: "wo0", address: A("wo0"), chainId: 1, role: "carteira em outra rede", status: "ACTIVE" },
  ];
  const tokens = Array.from({ length: 3 }, (_, i) => ({ entryId: `t${i}`, address: A(`t${i}`), chainId: 11155111, symbol: `TK${i}`, name: `Token ${i}`, decimals: 6 }));
  const spenders = Array.from({ length: 2 }, (_, i) => ({ entryId: `s${i}`, address: A(`s${i}`), chainId: 11155111, role: `spender ${i}`, status: "ACTIVE", allowanceCeiling: { t0: "1000000" } }));
  const code = (i: number) => `CAP-${"23456789ABCDEFGHJKMNPQRSTVWXYZ"[i % 30]}${"23456789"[i % 8]}AA-BB${"23456789ABCDEFGHJKMNPQRSTVWXYZ"[(i * 7) % 30]}${"23456789"[(i * 3) % 8]}`;
  const communiques = [
    ...Array.from({ length: 24 }, (_, i) => ({ entryId: `c${i}`, code: code(i), status: "ACTIVE", validUntil: exp, channel: i % 2 ? "sms" : "email", text: i < 5 ? `Comunicado de capacidade nº ${i}: a carteira ${A(`wr${i % 3}`).toLowerCase()} e a página https://portal.capacidade.example/antiga-${i % 2} deixaram de valer.` : `Comunicado de capacidade nº ${i}, texto distinto.` })),
    ...Array.from({ length: 3 }, (_, i) => ({ entryId: `cr${i}`, code: code(40 + i), status: "REVOKED", validUntil: exp, channel: "email", text: `Comunicado revogado de capacidade nº ${i}.`, revocationReason: "Revogado (fixture)." })),
    ...Array.from({ length: 2 }, (_, i) => ({ entryId: `cv${i}`, code: code(50 + i), status: "ACTIVE", validUntil: "2030-01-05T00:00:00Z", channel: "email", text: `Comunicado vencido de capacidade nº ${i}.` })),
  ];
  const fixture = { fixture_version: "capacidade-descartavel", issuer: { issuerId: "empresa-capacidade", displayName: "Empresa de capacidade (fictícia)" }, registryVersion: 1, issuedAt: "2030-01-01T00:00:00Z", expiresAt: exp, evaluation_clock: "2030-01-15T12:00:00Z", urls, wallets, spenders, tokens, communiques };
  const decl: CapacityDeclaration = {
    schema: "aegis-v13-reference-capacity/1.0",
    legit_notices: Array.from({ length: 12 }, (_, i) => `c${i + 5}`),
    authentic_risk_notices: ["c17", "c18", "c19", "c20", "c21", "c22", "c23", "c0"],
    educational_notices: ["c5", "c6", "c7", "c8"],
    revocation_relations: Array.from({ length: 5 }, (_, i) => ({ notice: `c${i}`, revoked_object: `wr${i % 3}` })),
  };
  const r = await checkReferenceFixture(enc(fixture), decl);
  assert.deepEqual(r.errors, []);
  assert.ok(r.manifestBytes < 64 * 1024);
});

// ---------------- Aceite técnico do ambiente de referência v1.1 (04/12/2026) ----------------

test("registro de referência aprovado tecnicamente: hash dos bytes auditados e do manifesto mapeado fixados; modo final continua bloqueado", async () => {
  const { APPROVED_REFERENCE_REGISTRIES } = await import("../dataset/v13/env.ts");
  const { OFFICIAL_PRECONDITIONS } = await import("../dataset/v13/final.ts");
  assert.equal(APPROVED_REFERENCE_REGISTRIES.length, 1);
  assert.equal(APPROVED_REFERENCE_REGISTRIES[0]?.sha256, "eabc12d7049a7ef1d3c9e3d4304a58bc0baf3b602cb85f12062431d8d471b1a8");
  assert.equal(APPROVED_REFERENCE_REGISTRIES[0]?.mappedManifestSha256, "51ec72c51e21ff3e3a0c8e61ff7666cdc51c92975a1bc141c18b282166b84a82");
  assert.ok(OFFICIAL_PRECONDITIONS.some((p) => p.id === "revisao-humana-independente" && !p.satisfied), "aceite técnico não substitui revisão humana");
});
