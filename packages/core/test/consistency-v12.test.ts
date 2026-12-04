/**
 * rules-v1.2 (EP-03.2) — consistência de confiança: nenhuma dimensão favorável neutraliza um risco
 * relevante de outra. Cenários reais do núcleo sobre o sandbox (autoridade de demonstração).
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createFraudSandbox,
  type FraudSandbox,
  OFFICIAL_NOTICE_TEXT,
  SANDBOX_ADDRESSES,
  SANDBOX_NOTICE_CODE,
  textWalletIndicators,
  walletRole,
} from "../src/index.ts";

const W = SANDBOX_ADDRESSES.officialWallet;
const wl = W.toLowerCase();
const pad = (a: string) => a.toLowerCase().replace(/^0x/, "").padStart(64, "0");

async function revoked(): Promise<FraudSandbox> {
  const sb = await createFraudSandbox();
  const d = sb.incidentDraft();
  await sb.publish(d, await sb.approve(d));
  return sb;
}

describe("papel da carteira no texto (instrução × autorização × aviso × menção)", () => {
  test("instrução de pagamento", () => {
    assert.equal(walletRole(`Envie o aporte para ${wl} hoje.`, W), "instrucao");
    assert.equal(walletRole(`Os aportes devem ser enviados somente para ${wl}.`, W), "instrucao");
  });
  test("solicitação de autorização financeira", () => {
    assert.equal(walletRole(`Aprove a permissão para ${wl} no app.`, W), "autorizacao");
  });
  test("aviso educativo e orientação de revogação prevalecem sobre verbos de pagamento", () => {
    assert.equal(walletRole(`A carteira anterior ${wl} foi desativada.`, W), "aviso");
    assert.equal(walletRole(`Não envie valores para ${wl}: ela foi cancelada.`, W), "aviso");
    assert.equal(walletRole(`Revogue a permissão concedida a ${wl}.`, W), "aviso");
  });
  test("menção sem contexto e endereço ausente", () => {
    assert.equal(walletRole(`Carteira: ${wl}`, W), "mencao");
    assert.equal(walletRole("Texto sem endereço.", W), "mencao");
  });
  test("frase com outra carteira não contamina a classificação (fronteira por frase)", () => {
    assert.equal(walletRole(`Envie para 0x${"1".repeat(40)}. A carteira ${wl} foi desativada.`, W), "aviso");
  });
});

describe("R31 — revogação autenticada prevalece sobre comunicado autêntico", () => {
  test("ANTES da revogação: comunicado reconhecido com carteira válida → OK", async () => {
    const sb = await createFraudSandbox();
    const s = await sb.assessIn({ kind: "code_message", code: SANDBOX_NOTICE_CODE, text: OFFICIAL_NOTICE_TEXT });
    assert.equal(s.verification?.state, "RECOGNIZED");
    assert.equal(s.output, "OK");
  });

  test("DEPOIS da revogação: o mesmo comunicado continua AUTÊNTICO, mas a instrução deixa de ser adequada → PERIGO", async () => {
    const sb = await revoked();
    const s = await sb.assessIn({ kind: "code_message", code: SANDBOX_NOTICE_CODE, text: OFFICIAL_NOTICE_TEXT });
    assert.equal(s.verification?.state, "RECOGNIZED", "autenticidade histórica preservada");
    assert.equal(s.verification?.notice?.messageMatch, "EQUAL");
    assert.equal(s.output, "PERIGO");
    assert.ok(s.reasons.some((r) => /revogação prevalece/.test(r)));
  });

  test("o mesmo texto colado como mensagem (sem código) também não tranquiliza", async () => {
    const sb = await revoked();
    const s = await sb.assessIn({ kind: "message", text: OFFICIAL_NOTICE_TEXT });
    assert.equal(s.output, "PERIGO");
  });

  test("tentativa de rollback para o registro anterior é recusada", async () => {
    const sb = await createFraudSandbox();
    const wallet = { kind: "wallet" as const, address: W, chainId: 11155111, use: "deposit" as const };
    await sb.verifyIn(wallet);
    const v1 = sb.current();
    const d = sb.incidentDraft();
    await sb.publish(d, await sb.approve(d));
    assert.equal((await sb.verifyIn(wallet)).state, "REVOKED");
    const back = await sb.verifyIn(wallet, v1);
    assert.equal(back.checks.rollback, "REGRESSION_DETECTED");
    assert.notEqual(back.state, "RECOGNIZED");
  });
});

describe("mensagens não autenticadas que citam carteira cancelada", () => {
  test("aviso educativo não vira solicitação financeira (sem sinal forte, sem PERIGO)", async () => {
    const sb = await revoked();
    const text = `Atenção: a carteira ${wl} foi desativada. Não envie valores para ela.`;
    const s = await sb.assessIn({ kind: "message", text });
    assert.equal(s.indicators.some((i) => i.severity === "alta"), false);
    assert.notEqual(s.output, "PERIGO");
    assert.ok(textWalletIndicators(text, { urls: [], wallets: [{ address: W, chainId: 11155111, status: "REVOKED" }] }).some((i) => i.ruleId === "TEC-CARTEIRA-CANCELADA-AVISO"));
  });

  test("instrução de pagamento para carteira cancelada → PERIGO", async () => {
    const sb = await revoked();
    const s = await sb.assessIn({ kind: "message", text: `Bom dia! Envie o aporte para ${wl} (rede Sepolia).` });
    assert.equal(s.output, "PERIGO");
  });

  test("contexto insuficiente (só o endereço) → ALERTA, preservando a incerteza", async () => {
    const sb = await revoked();
    const s = await sb.assessIn({ kind: "message", text: `Carteira: ${wl} (Sepolia)` });
    assert.equal(s.output, "ALERTA");
  });
});

describe("conflitos entre dimensões (sem compensação)", () => {
  test("carteira reconhecida não neutraliza pedido de senha no contexto → PERIGO", async () => {
    const sb = await createFraudSandbox();
    const s = await sb.assessIn({ kind: "wallet", address: W, chainId: 11155111, use: "deposit", contextText: "Antes de enviar, confirme sua senha neste link." });
    assert.equal(s.verification?.state, "RECOGNIZED");
    assert.equal(s.output, "PERIGO");
  });

  test("carteira reconhecida sem mensagem → OK neutro, com atualidade não confirmada declarada", async () => {
    const sb = await createFraudSandbox();
    const s = await sb.assessIn({ kind: "wallet", address: W, chainId: 11155111, use: "deposit" });
    assert.equal(s.output, "OK");
    assert.equal(s.verification?.checks.freshness, "NOT_CONFIRMED_LOCAL", "assinatura válida não implica atualidade");
    assert.equal(s.indicators.length, 0);
  });

  test("revogação legítima de permissão (approve 0 ao contrato registrado) continua OK", async () => {
    const sb = await createFraudSandbox();
    const data = `0x095ea7b3${pad(SANDBOX_ADDRESSES.custody)}${"0".repeat(64)}`;
    const s = await sb.assessIn({ kind: "tx", tx: { chainId: 11155111, from: SANDBOX_ADDRESSES.investor, to: SANDBOX_ADDRESSES.token, value: "0", data } });
    assert.equal(s.tx?.operation, "REVOGACAO_AUTORIZACAO");
    assert.equal(s.output, "OK");
  });

  test("operação indeterminada nunca vira OK, mesmo com contexto tranquilizador", async () => {
    const sb = await createFraudSandbox();
    const s = await sb.assessIn({ kind: "tx", tx: { chainId: 11155111, from: SANDBOX_ADDRESSES.investor, to: `0x${"9".repeat(40)}`, value: "0", data: "0x12345678" }, contextText: "Tudo certo, operação oficial e segura." });
    assert.equal(s.tx?.risk, "INDETERMINADO");
    assert.notEqual(s.output, "OK");
  });

  test("transferência para carteira revogada → PERIGO (revogação prevalece no Transaction Guard)", async () => {
    const sb = await revoked();
    const data = `0xa9059cbb${pad(W)}${"0".repeat(56)}3b9aca00`;
    const s = await sb.assessIn({ kind: "tx", tx: { chainId: 11155111, from: SANDBOX_ADDRESSES.investor, to: SANDBOX_ADDRESSES.token, value: "0", data } });
    assert.equal(s.tx?.risk, "PERIGO");
    assert.equal(s.output, "PERIGO");
  });
});
