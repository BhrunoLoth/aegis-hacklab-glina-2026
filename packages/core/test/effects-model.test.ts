/** EP-04A — modelo semântico do ERC-20 (não é execução EVM). */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  EFFECTS_MODEL_LABEL,
  effectsFromAnalysis,
  MAX_UINT256,
  REFERENCE_TOKEN_ASSUMPTIONS,
  simulateErc20,
  type TokenState,
  type TxAnalysis,
} from "../src/index.ts";

const INV = `0x${"a".repeat(40)}`;
const SPENDER = `0x${"b".repeat(40)}`;
const DEST = `0x${"c".repeat(40)}`;
const ZERO = `0x${"0".repeat(40)}`;
const state = (): TokenState => ({ balances: { [INV]: 1_000_000n, [DEST]: 0n }, allowances: {} });

describe("modelo semântico do ERC-20", () => {
  test("rótulo obrigatório e pressupostos explícitos", () => {
    assert.equal(EFFECTS_MODEL_LABEL, "Modelo semântico do ERC-20 — não constitui execução EVM.");
    assert.ok(REFERENCE_TOKEN_ASSUMPTIONS.some((a) => /2\^256-1/.test(a) && /NÃO diminui/.test(a)));
    const r = simulateErc20(state(), { functionName: "transfer", sender: INV, to: DEST, amount: 1n });
    assert.equal(r.label, EFFECTS_MODEL_LABEL);
    assert.ok(r.limitations.some((l) => /fictício/.test(l)));
  });

  test("transfer: move o valor; estado de entrada intacto (imutável)", () => {
    const s = state();
    const r = simulateErc20(s, { functionName: "transfer", sender: INV, to: DEST, amount: 400_000n });
    assert.equal(r.status, "APLICADO");
    assert.deepEqual(r.balances.map((b) => [b.before, b.after]), [[1_000_000n, 600_000n], [0n, 400_000n]]);
    assert.equal(s.balances[INV], 1_000_000n, "estado original não foi alterado");
  });

  test("transfer com saldo insuficiente → REJEITADO e estado preservado", () => {
    const r = simulateErc20(state(), { functionName: "transfer", sender: INV, to: DEST, amount: 1_000_001n });
    assert.equal(r.status, "REJEITADO");
    assert.deepEqual(r.after, r.before);
  });

  test("fronteiras: transferir exatamente o saldo; valor zero; valor acima de 2^256-1 inválido", () => {
    assert.equal(simulateErc20(state(), { functionName: "transfer", sender: INV, to: DEST, amount: 1_000_000n }).after.balances[INV], 0n);
    assert.equal(simulateErc20(state(), { functionName: "transfer", sender: INV, to: DEST, amount: 0n }).status, "APLICADO");
    assert.equal(simulateErc20(state(), { functionName: "transfer", sender: INV, to: DEST, amount: MAX_UINT256 + 1n }).status, "INVALIDO");
    assert.equal(simulateErc20(state(), { functionName: "transfer", sender: INV, to: DEST, amount: -1n }).status, "INVALIDO");
  });

  test("endereços e parâmetros inválidos → INVALIDO, sem efeito", () => {
    assert.equal(simulateErc20(state(), { functionName: "transfer", sender: INV, to: "0x123", amount: 1n }).status, "INVALIDO");
    assert.equal(simulateErc20(state(), { functionName: "transfer", sender: INV, to: ZERO, amount: 1n }).status, "INVALIDO");
    assert.equal(simulateErc20(state(), { functionName: "approve", sender: INV, spender: ZERO, amount: 1n }).status, "INVALIDO");
  });

  test("approve limitado substitui (não soma); approve(0) zera; nada se move agora", () => {
    const s1 = simulateErc20(state(), { functionName: "approve", sender: INV, spender: SPENDER, amount: 500n }).after;
    const r2 = simulateErc20(s1, { functionName: "approve", sender: INV, spender: SPENDER, amount: 300n });
    assert.equal(r2.allowances[0]?.after, 300n, "substitui, não soma");
    assert.equal(r2.balances[0]?.after, 1_000_000n, "nenhum saldo muda");
    const r3 = simulateErc20(r2.after, { functionName: "approve", sender: INV, spender: SPENDER, amount: 0n });
    assert.equal(r3.allowances[0]?.after, 0n);
    assert.match(r3.future, /deixa de poder gastar/);
  });

  test("approve ilimitado: permissão máxima, consequência futura explícita, sem percentuais inventados", () => {
    const r = simulateErc20(state(), { functionName: "approve", sender: INV, spender: SPENDER, amount: MAX_UINT256 });
    assert.equal(r.allowances[0]?.unlimitedAfter, true);
    assert.equal(r.authorized, SPENDER);
    assert.match(r.future, /TODO o seu saldo/);
    assert.doesNotMatch(`${r.immediate} ${r.future}`, /%/);
  });

  test("transferFrom: consome permissão limitada; ilimitada não diminui; insuficiências rejeitam sem alterar", () => {
    const limited = simulateErc20(state(), { functionName: "approve", sender: INV, spender: SPENDER, amount: 500n }).after;
    const used = simulateErc20(limited, { functionName: "transferFrom", sender: SPENDER, from: INV, to: DEST, amount: 200n });
    assert.equal(used.status, "APLICADO");
    assert.equal(used.allowances[0]?.after, 300n);
    const tooMuch = simulateErc20(limited, { functionName: "transferFrom", sender: SPENDER, from: INV, to: DEST, amount: 501n });
    assert.equal(tooMuch.status, "REJEITADO");
    assert.deepEqual(tooMuch.after, tooMuch.before);
    const unl = simulateErc20(state(), { functionName: "approve", sender: INV, spender: SPENDER, amount: MAX_UINT256 }).after;
    const drained = simulateErc20(unl, { functionName: "transferFrom", sender: SPENDER, from: INV, to: DEST, amount: 1_000_000n });
    assert.equal(drained.after.balances[INV], 0n);
    assert.equal(drained.allowances[0]?.after, MAX_UINT256, "ilimitada não diminui");
    const noBalance = simulateErc20(unl, { functionName: "transferFrom", sender: SPENDER, from: INV, to: DEST, amount: 1_000_001n });
    assert.equal(noBalance.status, "REJEITADO");
    assert.match(noBalance.immediate, /saldo insuficiente/);
  });

  test("operação desconhecida ou contrato fora do registro → NAO_MODELADO (nada inventado)", () => {
    const base = { network: { chainId: 1, name: "n" }, selector: "0x", sender: INV, effect: "", summary: "", reasons: [], guidance: "", operation: "INDETERMINADA" as const };
    const unknown = { ...base, risk: "INDETERMINADO", contract: { address: DEST, known: false }, functionName: null, params: {} } as unknown as TxAnalysis;
    assert.equal(effectsFromAnalysis(unknown, state()).status, "NAO_MODELADO");
    const unregistered = { ...base, risk: "PERIGO", contract: { address: DEST, known: false }, functionName: "approve", params: { spender: SPENDER, amount: "1" } } as unknown as TxAnalysis;
    assert.equal(effectsFromAnalysis(unregistered, state()).status, "NAO_MODELADO");
    const known = { ...base, risk: "PERIGO", contract: { address: DEST, known: true }, functionName: "approve", params: { spender: SPENDER, amount: MAX_UINT256.toString() } } as unknown as TxAnalysis;
    assert.equal(effectsFromAnalysis(known, state()).allowances[0]?.unlimitedAfter, true);
  });
});
