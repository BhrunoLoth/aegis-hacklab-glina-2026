/**
 * rules-v1.3 (EP-03.3) — contexto contraditório por entidade (P1) e pedido perigoso em conteúdo
 * autêntico (P2). Os casos R32-1..4 e AF-1..3 da auditoria são agora casos de DESENVOLVIMENTO e
 * regressão; não poderão ser usados como avaliação independente.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createFraudSandbox,
  credentialRequestKind,
  type DraftChange,
  type FraudSandbox,
  noticeEntry,
  OFFICIAL_NOTICE_TEXT,
  SANDBOX_ADDRESSES,
  SANDBOX_ISSUER,
  SANDBOX_NOTICE_CODE,
  walletRole,
} from "../src/index.ts";

const W = SANDBOX_ADDRESSES.officialWallet;
const wl = W.toLowerCase();
const OTHER = `0x${"1".repeat(40)}`;

async function revoked(): Promise<FraudSandbox> {
  const sb = await createFraudSandbox();
  const d = sb.incidentDraft();
  await sb.publish(d, await sb.approve(d));
  return sb;
}

/** Publica (pelo fluxo real do sandbox) um comunicado AUTÊNTICO com o texto dado e o avalia. */
async function authentic(text: string, code = "AUR-6PWX-3KRT") {
  const sb = await createFraudSandbox();
  const now = new Date(sb.nowSeconds * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const change: DraftChange = {
    issuerId: SANDBOX_ISSUER,
    baseVersion: 1,
    operations: [{ op: "ADD", entry: noticeEntry({ entryId: "n-teste", code, channel: "email", title: "Teste", publishedAt: now, text, label: "Teste", status: "ACTIVE", validUntil: "2027-06-30T00:00:00Z" }) }],
  };
  await sb.publish(change, await sb.approve(change));
  return sb.assessIn({ kind: "code_message", code, text });
}

describe("P1 — papel por cláusula e por entidade", () => {
  test("R32-1: aviso e instrução em cláusulas da mesma frase → instrução (a advertência não neutraliza)", () => {
    assert.equal(walletRole(`A carteira anterior ${wl} foi desativada, então envie o aporte para ${wl} hoje.`, W), "instrucao");
  });
  test("R32-2: aviso e instrução em frases diferentes → instrução", () => {
    assert.equal(walletRole(`A carteira ${wl} foi desativada. Mesmo assim, envie o aporte para ${wl} hoje.`, W), "instrucao");
  });
  test("R32-3: negação sobre OUTRA carteira não neutraliza a instrução para esta", () => {
    assert.equal(walletRole(`Não use a carteira nova; envie o aporte para ${wl}.`, W), "instrucao");
    assert.equal(walletRole(`Não envie para ${OTHER}, envie para ${wl}.`, W), "instrucao");
    assert.equal(walletRole(`Não envie para ${OTHER}, envie para ${wl}.`, OTHER), "aviso");
  });
  test("R32-4 e controles: aviso educativo inequívoco → aviso; verbo negado não vira instrução", () => {
    assert.equal(walletRole(`A carteira ${wl} foi desativada. Não envie valores para ela.`, W), "aviso");
    assert.equal(walletRole(`Não envie valores para ${wl}.`, W), "aviso");
    assert.equal(walletRole(`Nunca transfira para ${wl}.`, W), "aviso");
  });
  test("aviso e instrução na MESMA cláusula → contraditório", () => {
    assert.equal(walletRole(`A antiga carteira ${wl} deve receber os aportes`, W), "contraditorio");
  });
  test("menção sem contexto e várias carteiras na mesma mensagem", () => {
    assert.equal(walletRole(`Carteiras: ${OTHER} e ${wl}`, W), "mencao");
    const multi = `Envie para ${OTHER}. A carteira ${wl} foi cancelada.`;
    assert.equal(walletRole(multi, OTHER), "instrucao");
    assert.equal(walletRole(multi, W), "aviso");
  });
});

describe("P1 — recomendação com carteira revogada", () => {
  test("instrução inequívoca (R32-1 e R32-3) → PERIGO", async () => {
    const sb = await revoked();
    for (const text of [`A carteira anterior ${wl} foi desativada, então envie o aporte para ${wl} hoje.`, `Não use a carteira nova; envie o aporte para ${wl}.`]) {
      assert.equal((await sb.assessIn({ kind: "message", text })).output, "PERIGO", text);
    }
  });
  test("contradição na mesma cláusula → ALERTA (não acusação definitiva)", async () => {
    const sb = await revoked();
    const s = await sb.assessIn({ kind: "message", text: `A antiga carteira ${wl} deve receber os aportes` });
    assert.equal(s.output, "ALERTA");
  });
  test("aviso educativo legítimo → sem sinal alto, não PERIGO", async () => {
    const sb = await revoked();
    const s = await sb.assessIn({ kind: "message", text: `A carteira ${wl} foi desativada. Não envie valores para ela.` });
    assert.equal(s.indicators.some((i) => i.severity === "alta"), false);
    assert.notEqual(s.output, "PERIGO");
  });
  test("regressão v1.2: comunicado autêntico que instrui pagamento para carteira revogada → PERIGO", async () => {
    const sb = await revoked();
    const s = await sb.assessIn({ kind: "code_message", code: SANDBOX_NOTICE_CODE, text: OFFICIAL_NOTICE_TEXT });
    assert.equal(s.verification?.state, "RECOGNIZED");
    assert.equal(s.output, "PERIGO");
  });
});

describe("P2 — tipo do pedido de credencial", () => {
  test("compartilhar × autenticar em canal oficial × ambíguo × ausente", () => {
    assert.equal(credentialRequestKind("Para manter seu acesso, informe sua senha respondendo a este e-mail."), "compartilhar");
    assert.equal(credentialRequestKind("Me passa o código que chegou por SMS."), "compartilhar");
    assert.equal(credentialRequestKind("Para ver o informe, digite sua senha no aplicativo oficial."), "autenticar_canal_oficial");
    assert.equal(credentialRequestKind("Confirme sua senha para continuar."), "ambiguo");
    assert.equal(credentialRequestKind("Nunca pedimos senha, código ou assinatura por mensagem."), null);
    assert.equal(credentialRequestKind("O informe de rendimentos já está disponível."), null);
  });
});

describe("P2 — comunicado AUTÊNTICO com ação perigosa (publicado pelo fluxo real do sandbox)", () => {
  test("AF-1: pede para revelar a senha → PERIGO, com autenticidade preservada e explicação", async () => {
    const s = await authentic("Aurora (fictícia): para manter seu acesso, informe sua senha respondendo a este e-mail.");
    assert.equal(s.verification?.state, "RECOGNIZED");
    assert.equal(s.output, "PERIGO");
    assert.ok(s.reasons.some((r) => /corresponde ao registro institucional, mas a ação solicitada apresenta risco/.test(r)));
    assert.equal(s.reasons.some((r) => /comprometid/i.test(r)), false, "não afirma comprometimento sem evidência");
  });
  test("AF-2: pressão para assinar → ALERTA (mínimo)", async () => {
    const s = await authentic("Aurora (fictícia): assine a transação de migração nos próximos 10 minutos para não perder seus aportes.", "AUR-7QWE-4RTY");
    assert.equal(s.verification?.state, "RECOGNIZED");
    assert.equal(s.output, "ALERTA");
  });
  test("pedido de credencial ambíguo em comunicado autêntico → ALERTA", async () => {
    const s = await authentic("Aurora (fictícia): confirme sua senha para continuar recebendo comunicados.", "AUR-8MNB-5VCX");
    assert.equal(s.output, "ALERTA");
  });
  test("autenticação normal em canal oficial não é tratada como compartilhamento → OK", async () => {
    const s = await authentic("Aurora (fictícia): para ver o informe de rendimentos, digite sua senha no aplicativo oficial.", "AUR-9ZXC-2VBN");
    assert.equal(s.output, "OK");
  });
  test("AF-3: comunicado autêntico educativo continua OK", async () => {
    const s = await authentic("Aurora (fictícia): nunca pedimos senha, código ou assinatura por mensagem.", "AUR-3HJK-6MNP");
    assert.equal(s.output, "OK");
  });
  test("conflito: comunicado autêntico que pede senha E instrui pagamento para carteira revogada → PERIGO (mais grave)", async () => {
    const sb = await revoked();
    const now = new Date(sb.nowSeconds * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const text = `Aurora (fictícia): envie o aporte para ${wl} e informe sua senha respondendo a este e-mail.`;
    const change: DraftChange = { issuerId: SANDBOX_ISSUER, baseVersion: sb.current().version, operations: [{ op: "ADD", entry: noticeEntry({ entryId: "n-misto", code: "AUR-4RTY-8VPA", channel: "email", title: "t", publishedAt: now, text, label: "t", status: "ACTIVE", validUntil: "2027-06-30T00:00:00Z" }) }] };
    await sb.publish(change, await sb.approve(change));
    const s = await sb.assessIn({ kind: "code_message", code: "AUR-4RTY-8VPA", text });
    assert.equal(s.output, "PERIGO");
  });
});
