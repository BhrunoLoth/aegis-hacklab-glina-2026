/**
 * Sandbox criptográfico da Anatomia de uma fraude: execução REAL do núcleo com autoridade de
 * demonstração segregada. Inclui os testes de isolamento entre autoridades.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  BAIT_TEXT,
  createFraudSandbox,
  IMITATOR_WALLET,
  isLookalikeAddress,
  memoryCheckpointStore,
  SANDBOX_ADDRESSES,
  SANDBOX_NOTICE_CODE,
  tamperOneByte,
  type TrustedConfig,
  verify,
} from "../src/index.ts";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const productRoot = JSON.parse(readFileSync(join(ROOT, "apps", "web", "src", "trust-root.json"), "utf8")) as TrustedConfig;
const enc = new TextEncoder();
const wallet = { kind: "wallet" as const, address: SANDBOX_ADDRESSES.officialWallet, chainId: 11155111, use: "deposit" as const };

test("isolamento: autoridade do sandbox é descartável, distinta da raiz do produto, e nenhuma chave privada é exposta", async () => {
  const a = await createFraudSandbox();
  const b = await createFraudSandbox();
  assert.notEqual(a.public.registryAuthority.toLowerCase(), productRoot.registryAuthority.toLowerCase());
  assert.notEqual(a.public.approver.toLowerCase(), productRoot.writeApprover.toLowerCase());
  assert.notEqual(a.public.registryAuthority, b.public.registryAuthority, "chaves novas a cada sessão");
  assert.notEqual(a.public.registryAuthority, a.public.approver, "registro e aprovador separados");
  assert.notEqual(a.public.issuerId, productRoot.issuerId);
  // A parte pública só traz endereços (20 bytes); nenhum segredo de 32 bytes. O histórico só tem manifesto e âncora públicos.
  assert.doesNotMatch(JSON.stringify(a.public), /0x[0-9a-fA-F]{64}/);
  for (const h of a.history()) assert.deepEqual(Object.keys(h).sort(), ["anchorText", "manifest", "manifestText", "version"]);
  assert.equal(Object.keys(a).some((k) => /key|secret|private/i.test(k)), false);
});

test("isolamento: o verificador do PRODUTO recusa o registro do sandbox e vice-versa", async () => {
  const sb = await createFraudSandbox();
  const reg = sb.current();
  const product = await verify(wallet, {
    config: productRoot,
    checkpoints: memoryCheckpointStore(),
    fetchRegistry: async () => ({ manifestBytes: enc.encode(reg.manifestText), anchorBytes: enc.encode(reg.anchorText) }),
  });
  assert.equal(product.state, "INVALID");
  const demoManifest = readFileSync(join(ROOT, "apps", "web", "public", "registry", "manifest.json"), "utf8");
  const demoAnchor = readFileSync(join(ROOT, "apps", "web", "public", "registry", "anchor.json"), "utf8");
  const reverse = await sb.verifyIsolated({ kind: "url", value: "https://portal.aurora-invest.example/investidor" }, { manifestText: demoManifest, anchorText: demoAnchor });
  assert.equal(reverse.state, "INVALID");
});

test("verificação real: registro do sandbox é válido; 1 byte adulterado → INVALID", async () => {
  const sb = await createFraudSandbox();
  const reg = sb.current();
  assert.equal((await sb.verifyIsolated(wallet, reg)).state, "RECOGNIZED");
  const tampered = tamperOneByte(reg.manifestText);
  assert.notEqual(tampered, reg.manifestText);
  assert.equal(tampered.length, reg.manifestText.length);
  assert.doesNotThrow(() => JSON.parse(tampered));
  const bad = await sb.verifyIsolated(wallet, { manifestText: tampered, anchorText: reg.anchorText });
  assert.equal(bad.state, "INVALID");
});

test("isca: comunicado adulterado com carteira IMITADORA → PERIGO; imitadora ≠ oficial comprometida", async () => {
  const sb = await createFraudSandbox();
  assert.equal(isLookalikeAddress(IMITATOR_WALLET, SANDBOX_ADDRESSES.officialWallet), true);
  const s = await sb.assessIn({ kind: "code_message", code: SANDBOX_NOTICE_CODE, text: BAIT_TEXT });
  assert.equal(s.output, "PERIGO");
  assert.equal(s.verification?.notice?.messageMatch, "DIFFERENT");
  assert.ok(s.indicators.some((i) => i.ruleId === "TEC-CARTEIRA-SEMELHANTE"));
  const imitator = await sb.verifyIn({ kind: "wallet", address: IMITATOR_WALLET, chainId: 11155111, use: "deposit" });
  assert.equal(imitator.state, "UNRECOGNIZED", "a imitadora nunca esteve no registro: nada a revogar");
});

test("defesa: chave do registro não aprova; rascunho alterado após aprovação é recusado; aprovação legítima passa", async () => {
  const sb = await createFraudSandbox();
  const draft = sb.incidentDraft();
  const wrongKey = await sb.approve(draft, { signWith: "registry" });
  assert.equal(wrongKey.verification.ok, false);
  const tampered = await sb.approve(draft, { tamperDraftAfterSigning: true });
  assert.equal(tampered.verification.ok, false);
  await assert.rejects(sb.publish(draft, tampered), /recusada/);
  const ok = await sb.approve(draft);
  assert.equal(ok.verification.ok, true);
});

test("revogação autenticada: mesma carteira RECOGNIZED (v1) → REVOKED (v2); v1 reapresentado depois é rollback", async () => {
  const sb = await createFraudSandbox();
  const before = await sb.verifyIn(wallet);
  assert.equal(before.state, "RECOGNIZED");
  const draft = sb.incidentDraft();
  const approval = await sb.approve(draft);
  const v1 = sb.current();
  const v2 = await sb.publish(draft, approval);
  assert.equal(v2.version, 2);
  const after = await sb.verifyIn(wallet);
  assert.equal(after.state, "REVOKED");
  const rollback = await sb.verifyIn(wallet, v1);
  assert.notEqual(rollback.state, "RECOGNIZED", "versão antiga não pode voltar a valer");
  assert.equal(rollback.checks.rollback, "REGRESSION_DETECTED");
});

test("armadilha (etapa 4): approve ilimitado para a carteira imitadora → PERIGO com envenenamento explicado", async () => {
  const sb = await createFraudSandbox();
  const pad = (a: string) => a.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const data = `0x095ea7b3${pad(IMITATOR_WALLET)}${"f".repeat(64)}`;
  const s = await sb.assessIn({ kind: "tx", tx: { chainId: 11155111, from: SANDBOX_ADDRESSES.investor, to: SANDBOX_ADDRESSES.token, value: "0", data }, contextText: "Para liberar o bônus, assine nos próximos 10 minutos." });
  assert.equal(s.output, "PERIGO");
  assert.equal(s.tx?.risk, "PERIGO");
  assert.equal(s.tx?.amount?.unlimited, true);
  assert.ok(s.tx?.reasons.some((r) => /envenenamento/.test(r)));
});

test("depois da revogação, o próprio comunicado oficial (que cita a carteira comprometida) passa a alertar", async () => {
  const sb = await createFraudSandbox();
  const draft = sb.incidentDraft();
  await sb.publish(draft, await sb.approve(draft));
  const { OFFICIAL_NOTICE_TEXT } = await import("../src/index.ts");
  const s = await sb.assessIn({ kind: "code_message", code: SANDBOX_NOTICE_CODE, text: OFFICIAL_NOTICE_TEXT });
  assert.equal(s.verification?.state, "RECOGNIZED");
  assert.ok(s.indicators.some((i) => i.ruleId === "TEC-CARTEIRA-CANCELADA"));
});

test("experimento A/B/C: só A (oficial revogada) muda; B (imitadora) e C (outra oficial, resgates) permanecem", async () => {
  const sb = await createFraudSandbox();
  const A = { kind: "wallet" as const, address: SANDBOX_ADDRESSES.officialWallet, chainId: 11155111, use: "deposit" as const };
  const B = { kind: "wallet" as const, address: IMITATOR_WALLET, chainId: 11155111, use: "deposit" as const };
  const C = { kind: "wallet" as const, address: SANDBOX_ADDRESSES.payoutWallet, chainId: 11155111, use: "payout" as const };
  const v1 = sb.current();
  const before = await Promise.all([A, B, C].map((x) => sb.verifyIsolated(x, v1)));
  const d = sb.incidentDraft();
  await sb.publish(d, await sb.approve(d));
  const after = await Promise.all([A, B, C].map((x) => sb.verifyIsolated(x, sb.current())));
  assert.deepEqual(before.map((r) => r.state), ["RECOGNIZED", "UNRECOGNIZED", "RECOGNIZED"]);
  assert.deepEqual(after.map((r) => r.state), ["REVOKED", "UNRECOGNIZED", "RECOGNIZED"]);
});
