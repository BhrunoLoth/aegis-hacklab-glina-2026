import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { encodeFunctionData, erc20Abi, keccak256, stringToBytes } from "viem";
import {
  analyzeErc20,
  formatUnitsPtBr,
  type Manifest,
  MAX_UINT256,
  spenderEntry,
  tokenEntry,
  trustedMetadata,
  type TxInput,
  walletEntry,
} from "../src/index.ts";

const addr = (label: string) => `0x${keccak256(stringToBytes(label)).slice(-40)}` as `0x${string}`;
const TOKEN = addr("tx-test:token-abrl");
const TOKEN18 = addr("tx-test:token-aurx");
const OFFICIAL = addr("tx-test:official-wallet");
const OLD = addr("tx-test:revoked-wallet");
const CUSTODY = addr("tx-test:custody-spender");
const INVESTOR = addr("tx-test:investor");
const STRANGER = addr("tx-test:stranger");
const CHAIN = 11155111;

const M: Manifest = {
  schema: "aegis.manifest/v1",
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  issuerName: "Aurora (fictícia)",
  registryVersion: 1,
  issuedAt: "2026-12-01T00:00:00Z",
  expiresAt: "2026-12-31T00:00:00Z",
  entries: [
    tokenEntry({ entryId: "t1", address: TOKEN, chainId: CHAIN, symbol: "aBRL", name: "Real fictício", decimals: 6, label: "aBRL", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    tokenEntry({ entryId: "t2", address: TOKEN18, chainId: CHAIN, symbol: "AURX", name: "Cota fictícia", decimals: 18, label: "AURX", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    walletEntry({ entryId: "w1", address: OFFICIAL, chainId: CHAIN, networkName: "Sepolia", uses: ["deposit"], label: "carteira oficial", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    walletEntry({ entryId: "w2", address: OLD, chainId: CHAIN, networkName: "Sepolia", uses: ["deposit"], label: "carteira antiga", status: "REVOKED", validUntil: "2027-01-01T00:00:00Z", revokedAt: "2026-12-01T00:00:00Z", revocationReason: "Desativada." }),
    spenderEntry({ entryId: "s1", address: CUSTODY, chainId: CHAIN, allowanceCeilings: { t1: "10000000000" }, label: "custódia", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
  ],
};
const T = trustedMetadata(M);
const tx = (data: string, over: Partial<TxInput> = {}): TxInput => ({ chainId: CHAIN, from: INVESTOR, to: TOKEN, value: "0", data, ...over });
const transfer = (to: string, amount: bigint) => encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to as `0x${string}`, amount] });
const approve = (sp: string, amount: bigint) => encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [sp as `0x${string}`, amount] });
const transferFrom = (f: string, t: string, amount: bigint) =>
  encodeFunctionData({ abi: erc20Abi, functionName: "transferFrom", args: [f as `0x${string}`, t as `0x${string}`, amount] });

describe("operações ERC-20 conhecidas", () => {
  test("transfer para carteira oficial → BAIXO, transferência imediata, valor formatado com decimais confiáveis", () => {
    const r = analyzeErc20(tx(transfer(OFFICIAL, 1_500_000_000n)), T);
    assert.equal(r.risk, "BAIXO");
    assert.equal(r.operation, "TRANSFERENCIA_IMEDIATA");
    assert.equal(r.amount?.formatted, "1.500,00 aBRL");
    assert.equal(r.counterparty?.known, true);
    assert.match(r.summary, /carteira registrada/);
    assert.match(r.effect, /normalmente não podem ser desfeitas/);
  });

  test("transfer para destino não registrado → ATENÇÃO; para carteira revogada → PERIGO; valor zero → ATENÇÃO", () => {
    assert.equal(analyzeErc20(tx(transfer(STRANGER, 1n)), T).risk, "ATENCAO");
    assert.equal(analyzeErc20(tx(transfer(OLD, 1n)), T).risk, "PERIGO");
    const zero = analyzeErc20(tx(transfer(OFFICIAL, 0n)), T);
    assert.equal(zero.risk, "ATENCAO");
    assert.ok(zero.reasons.some((x) => /envenenamento/.test(x)));
  });

  test("approve(0) para spender conhecido → BAIXO e REVOGAÇÃO; para desconhecido → ATENÇÃO (não baixo automático)", () => {
    const known = analyzeErc20(tx(approve(CUSTODY, 0n)), T);
    assert.deepEqual([known.risk, known.operation, known.permission], ["BAIXO", "REVOGACAO_AUTORIZACAO", "REVOGADA"]);
    const unknown = analyzeErc20(tx(approve(STRANGER, 0n)), T);
    assert.equal(unknown.risk, "ATENCAO");
  });

  test("approve ilimitado: spender desconhecido → PERIGO; conhecido → no mínimo ATENÇÃO", () => {
    const evil = analyzeErc20(tx(approve(STRANGER, MAX_UINT256)), T);
    assert.deepEqual([evil.risk, evil.operation, evil.permission], ["PERIGO", "CONCESSAO_AUTORIZACAO", "CONCEDIDA"]);
    assert.equal(evil.amount?.formatted, "ilimitado (2^256-1)");
    assert.match(evil.summary, /todos os seus aBRL, agora e no futuro/);
    assert.equal(analyzeErc20(tx(approve(CUSTODY, MAX_UINT256)), T).risk, "ATENCAO");
    assert.equal(analyzeErc20(tx(approve(STRANGER, 2n ** 255n)), T).risk, "PERIGO", "limiar de ilimitado");
  });

  test("approve finito: dentro do teto → BAIXO; acima do teto → ATENÇÃO; spender desconhecido → ATENÇÃO", () => {
    assert.equal(analyzeErc20(tx(approve(CUSTODY, 2_000_000_000n)), T).risk, "BAIXO");
    assert.equal(analyzeErc20(tx(approve(CUSTODY, 10_000_000_000n)), T).risk, "BAIXO", "exatamente no teto");
    assert.equal(analyzeErc20(tx(approve(CUSTODY, 10_000_000_001n)), T).risk, "ATENCAO");
    assert.equal(analyzeErc20(tx(approve(STRANGER, 1n)), T).risk, "ATENCAO");
  });

  test("approve finito para spender sem teto para o token → ATENÇÃO", () => {
    assert.equal(analyzeErc20(tx(approve(CUSTODY, 1n), { to: TOKEN18 }), T).risk, "ATENCAO");
  });

  test("transferFrom: uso de autorização existente; terceiro puxando para destino desconhecido → PERIGO", () => {
    const own = analyzeErc20(tx(transferFrom(INVESTOR, STRANGER, 800_000_000n)), T);
    assert.deepEqual([own.risk, own.operation, own.permission], ["ATENCAO", "USO_AUTORIZACAO_EXISTENTE", "UTILIZADA"]);
    assert.equal(analyzeErc20(tx(transferFrom(OFFICIAL, STRANGER, 1n)), T).risk, "PERIGO");
    assert.equal(analyzeErc20(tx(transferFrom(INVESTOR, OLD, 1n)), T).risk, "PERIGO");
  });

  test("valor nativo junto de chamada ERC-20 impede risco BAIXO", () => {
    const r = analyzeErc20(tx(transfer(OFFICIAL, 1n), { value: "1000" }), T);
    assert.equal(r.risk, "ATENCAO");
  });
});

describe("conservadorismo: desconhecido, inválido ou divergente → INDETERMINADO", () => {
  test("contrato desconhecido com seletor conhecido → INDETERMINADO (assinatura não comprova comportamento)", () => {
    const r = analyzeErc20(tx(transfer(OFFICIAL, 1n), { to: STRANGER }), T);
    assert.equal(r.risk, "INDETERMINADO");
    assert.equal(r.functionName, "transfer");
    assert.ok(r.reasons.some((x) => /não comprova o comportamento/.test(x)));
  });

  test("token registrado, mas rede divergente → INDETERMINADO", () => {
    const r = analyzeErc20(tx(transfer(OFFICIAL, 1n), { chainId: 1 }), T);
    assert.equal(r.risk, "INDETERMINADO");
    assert.ok(r.reasons.some((x) => /outra rede/.test(x)));
  });

  test("seletor desconhecido → INDETERMINADO", () => {
    const r = analyzeErc20(tx(`0x8f3a6b21${"00".repeat(32)}`), T);
    assert.equal(r.risk, "INDETERMINADO");
    assert.equal(r.selector, "0x8f3a6b21");
  });

  test("parâmetros inválidos: tamanho errado, endereço com bytes altos, hex inválido, dados vazios", () => {
    const good = transfer(OFFICIAL, 1n);
    for (const data of [
      good.slice(0, -2),
      `${good}00`,
      `0xa9059cbb${"ff".repeat(12)}${OFFICIAL.slice(2)}${"00".repeat(31)}01`,
      "0xzz",
      "0x",
      "0xa9059c",
    ]) {
      assert.equal(analyzeErc20(tx(data), T).risk, "INDETERMINADO", data.slice(0, 20));
    }
  });

  test("entradas inválidas ou excessivamente grandes → INDETERMINADO", () => {
    assert.equal(analyzeErc20(tx(`0xa9059cbb${"00".repeat(4000)}`), T).risk, "INDETERMINADO");
    assert.equal(analyzeErc20(tx(transfer(OFFICIAL, 1n), { from: "0x123" }), T).risk, "INDETERMINADO");
    assert.equal(analyzeErc20(tx(transfer(OFFICIAL, 1n), { value: "-1" }), T).risk, "INDETERMINADO");
    assert.equal(analyzeErc20(tx(transfer(OFFICIAL, 1n), { chainId: 0 }), T).risk, "INDETERMINADO");
    const mixed = OFFICIAL.slice(0, 4).toUpperCase() + OFFICIAL.slice(4);
    assert.equal(analyzeErc20(tx(transfer(OFFICIAL, 1n), { to: `0x${mixed.slice(2).replace(/^./, "A")}` }), T).risk === "BAIXO", false);
  });

  test("sem metadados confiáveis (registro indisponível) nada é BAIXO", () => {
    const r = analyzeErc20(tx(transfer(OFFICIAL, 1n)), { tokens: [], spenders: [], wallets: [] });
    assert.equal(r.risk, "INDETERMINADO");
  });
});

describe("precisão numérica", () => {
  test("formatUnitsPtBr usa bigint sem perda (18 decimais e valores extremos)", () => {
    assert.equal(formatUnitsPtBr(1_500_000_000n, 6), "1.500,00");
    assert.equal(formatUnitsPtBr(1n, 18), "0,000000000000000001");
    assert.equal(formatUnitsPtBr(123_456_789_012_345_678_901_234_567n, 18), "123.456.789,012345678901234567");
    assert.equal(formatUnitsPtBr(5n, 0), "5,00");
    assert.equal(formatUnitsPtBr(MAX_UINT256 - 1n, 6).length > 70, true);
  });

  test("valor grande finito abaixo do limiar de ilimitado não é tratado como ilimitado", () => {
    const r = analyzeErc20(tx(approve(STRANGER, 2n ** 255n - 1n)), T);
    assert.equal(r.amount?.unlimited, false);
    assert.equal(r.risk, "ATENCAO");
  });
});
