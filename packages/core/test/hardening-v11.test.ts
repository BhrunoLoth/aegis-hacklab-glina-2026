/**
 * rules-v1.1 (EP-03.1): testes por CLASSE de falha (S1–S5, C1, C3), com casos legítimos
 * semelhantes. Dados fictícios próprios; nenhum caso do conjunto reservado é reproduzido.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { encodeFunctionData, erc20Abi, keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  addressesInText,
  analyzeErc20,
  assess,
  chainIdInText,
  isLookalikeAddress,
  type Manifest,
  MAX_UINT256,
  memoryCheckpointStore,
  noticeEntry,
  presentationEquivalent,
  serializeManifest,
  signingRequest,
  signRegistry,
  spenderEntry,
  textIndicators,
  textWalletIndicators,
  tokenEntry,
  trustedMetadata,
  type TxInput,
  urlEntry,
  type VerifyDeps,
  walletEntry,
} from "../src/index.ts";

const addr = (l: string) => `0x${keccak256(stringToBytes(l)).slice(-40)}` as `0x${string}`;
/** Endereço que imita `a`: mesmos 6 primeiros e 4 últimos hex, meio diferente. */
const lookalike = (a: string) => {
  const mid = a.slice(8, -4);
  const other = mid.replace(/./g, (c) => (c === "7" ? "8" : "7"));
  return `${a.slice(0, 8)}${other}${a.slice(-4)}`;
};
const CHAIN = 11155111;
const TOKEN = addr("v11:token");
const OFFICIAL = addr("v11:official-wallet");
const OLD = addr("v11:old-wallet");
const CUSTODY = addr("v11:custody");
const INVESTOR = addr("v11:investor");
const THIRD = addr("v11:third-party");
const STRANGER = addr("v11:stranger");
const NOTICE_TEXT = "Aurora (fictícia): lembrete de segurança. A Aurora nunca pede senha ou código por mensagem.\nEm caso de dúvida, use o portal oficial.";
const M: Manifest = {
  schema: "aegis.manifest/v1",
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  issuerName: "Aurora (fictícia)",
  registryVersion: 2,
  issuedAt: "2026-12-01T00:00:00Z",
  expiresAt: "2026-12-31T00:00:00Z",
  entries: [
    urlEntry({ entryId: "u1", url: "https://portal.aurora-invest.example/", label: "Portal", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    walletEntry({ entryId: "w1", address: OFFICIAL, chainId: CHAIN, networkName: "Sepolia", uses: ["deposit"], label: "aportes", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    walletEntry({ entryId: "w2", address: OLD, chainId: CHAIN, networkName: "Sepolia", uses: ["deposit"], label: "antiga", status: "REVOKED", validUntil: "2027-01-01T00:00:00Z", revokedAt: "2026-12-01T00:00:00Z", revocationReason: "Desativada." }),
    tokenEntry({ entryId: "t1", address: TOKEN, chainId: CHAIN, symbol: "aBRL", name: "Real fictício", decimals: 6, label: "aBRL", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    spenderEntry({ entryId: "s1", address: CUSTODY, chainId: CHAIN, allowanceCeilings: { t1: "10000000000" }, label: "custódia", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    noticeEntry({ entryId: "n1", code: "AUR-7K2M-Q9PX", channel: "sms", title: "Segurança", publishedAt: "2026-12-01T00:00:00Z", text: NOTICE_TEXT, label: "Segurança", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
  ],
};
const signer = privateKeyToAccount(keccak256(stringToBytes("aegis-test-only:v11-registry")));
const signed = await signRegistry(serializeManifest(M), signer, M);
const enc = new TextEncoder();
const deps = (): VerifyDeps => ({
  config: { environment: "local-preview", issuerId: "aurora-ficticia", registryAuthority: signer.address, writeApprover: addr("v11:approver"), minRegistryVersion: 1 },
  checkpoints: memoryCheckpointStore(),
  now: new Date("2026-12-03T12:00:00Z"),
  fetchRegistry: async () => ({ manifestBytes: enc.encode(signed.manifestText), anchorBytes: enc.encode(signed.anchorText) }),
});
const T = trustedMetadata(M);
const CTX = {
  urls: [{ canonical: "https://portal.aurora-invest.example/", status: "ACTIVE" as const }],
  wallets: [
    { address: OFFICIAL, chainId: CHAIN, status: "ACTIVE" as const },
    { address: OLD, chainId: CHAIN, status: "REVOKED" as const },
  ],
};
const tx = (data: string, over: Partial<TxInput> = {}): TxInput => ({ chainId: CHAIN, from: INVESTOR, to: TOKEN, value: "0", data, ...over });
const transfer = (to: string, n: bigint) => encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to as `0x${string}`, n] });
const approve = (sp: string, n: bigint) => encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [sp as `0x${string}`, n] });
const transferFrom = (f: string, t: string, n: bigint) => encodeFunctionData({ abi: erc20Abi, functionName: "transferFrom", args: [f as `0x${string}`, t as `0x${string}`, n] });
const ids = (text: string) => textIndicators(text).map((i) => i.ruleId);

describe("S1 — envenenamento de endereço em destinatários e spenders", () => {
  test("fronteira do critério: 6 primeiros + 4 últimos iguais; endereço idêntico, curto ou com 1 dígito a menos não é semelhante", () => {
    const fake = lookalike(OFFICIAL);
    assert.equal(fake.length, 42);
    assert.equal(isLookalikeAddress(fake, OFFICIAL), true);
    assert.equal(isLookalikeAddress(OFFICIAL, OFFICIAL), false);
    assert.equal(isLookalikeAddress(OFFICIAL.toUpperCase().replace("0X", "0x"), OFFICIAL), false);
    assert.equal(isLookalikeAddress(fake.slice(0, 41), OFFICIAL), false);
    const prefixOnly = `${OFFICIAL.slice(0, 8)}${lookalike(OFFICIAL).slice(8, -4)}${OFFICIAL.slice(-4, -1)}${OFFICIAL.endsWith("0") ? "1" : "0"}`;
    assert.equal(isLookalikeAddress(prefixOnly, OFFICIAL), false);
  });

  test("transfer para imitação da carteira oficial → PERIGO; desconhecido sem semelhança continua ATENÇÃO; oficial continua BAIXO", () => {
    const r = analyzeErc20(tx(transfer(lookalike(OFFICIAL), 1_000_000n)), T);
    assert.equal(r.risk, "PERIGO");
    assert.ok(r.reasons.some((x) => /envenenamento/.test(x) && /não prova fraude/.test(x)));
    assert.equal(analyzeErc20(tx(transfer(STRANGER, 1_000_000n)), T).risk, "ATENCAO");
    assert.equal(analyzeErc20(tx(transfer(OFFICIAL, 1_000_000n)), T).risk, "BAIXO");
  });

  test("approve finito para imitação do spender oficial → PERIGO; approve(0) para imitação só informa (revogação não amplia risco)", () => {
    const fakeSpender = lookalike(CUSTODY);
    assert.equal(analyzeErc20(tx(approve(fakeSpender, 1_000_000n)), T).risk, "PERIGO");
    const revoke = analyzeErc20(tx(approve(fakeSpender, 0n)), T);
    assert.equal(revoke.risk, "ATENCAO");
    assert.ok(revoke.reasons.some((x) => /envenenamento/.test(x)));
    assert.equal(analyzeErc20(tx(approve(CUSTODY, 1_000_000n)), T).risk, "BAIXO");
  });

  test("transferFrom com destino imitando a carteira oficial → PERIGO, mesmo com fundos do próprio remetente", () => {
    assert.equal(analyzeErc20(tx(transferFrom(INVESTOR, lookalike(OFFICIAL), 1n)), T).risk, "PERIGO");
  });
});

describe("S2 — transferFrom: origem, destino e remetente", () => {
  test("terceiro → próprio remetente: ATENÇÃO (não PERIGO, e nunca BAIXO), com explicação do risco de 'reembolso'", () => {
    const r = analyzeErc20(tx(transferFrom(THIRD, INVESTOR, 400_000_000n)), T);
    assert.equal(r.risk, "ATENCAO");
    assert.ok(r.reasons.some((x) => /SUA própria carteira/.test(x)));
  });
  test("terceiro → destino desconhecido continua PERIGO; carteira revogada continua PERIGO; próprio remetente → oficial continua ATENÇÃO", () => {
    assert.equal(analyzeErc20(tx(transferFrom(THIRD, STRANGER, 1n)), T).risk, "PERIGO");
    assert.equal(analyzeErc20(tx(transferFrom(THIRD, OLD, 1n)), T).risk, "PERIGO");
    assert.equal(analyzeErc20(tx(transferFrom(INVESTOR, OFFICIAL, 1n)), T).risk, "ATENCAO");
  });
  test("terceiro → próprio remetente com valor nativo ou ilimitado não vira BAIXO", () => {
    assert.notEqual(analyzeErc20(tx(transferFrom(THIRD, INVESTOR, MAX_UINT256), { value: "1" }), T).risk, "BAIXO");
  });
});

describe("S3 — carteiras citadas em mensagens", () => {
  test("extração e rede: só a rede explícita é considerada; ambígua ou ausente → null", () => {
    assert.deepEqual(addressesInText(`Envie para ${STRANGER}. Repito: ${STRANGER.toUpperCase().replace("0X", "0x")}.`).length, 1);
    assert.equal(chainIdInText("rede de teste Sepolia"), 11155111);
    assert.equal(chainIdInText("chainId 11155111"), 11155111);
    assert.equal(chainIdInText("sem rede informada"), null);
    assert.equal(chainIdInText("Sepolia ou Polygon"), null);
  });

  test("carteira não registrada em mensagem neutra → ALERTA (não PERIGO), com orientação preventiva", async () => {
    const s = await assess({ kind: "message", text: `Bom dia! Segue o endereço para o pagamento do mês: ${STRANGER} (rede Sepolia). Obrigado.` }, deps());
    assert.equal(s.output, "ALERTA");
    const w = s.indicators.find((i) => i.ruleId === "TEC-CARTEIRA-NAO-REGISTRADA");
    assert.ok(w);
    assert.match(w.limitation, /não prova golpe/);
  });

  test("carteira oficial citada numa mensagem neutra NÃO vira OK (texto não autenticado) e não gera alerta de carteira", async () => {
    const s = await assess({ kind: "message", text: `Lembrete: a carteira de aportes continua ${OFFICIAL} na rede Sepolia.` }, deps());
    assert.notEqual(s.output, "OK");
    assert.equal(s.indicators.some((i) => i.category === "tecnico_carteira"), false);
  });

  test("carteira cancelada ou imitação em mensagem → indício alto (PERIGO); rede divergente → indício médio", async () => {
    assert.equal((await assess({ kind: "message", text: `Use a carteira ${OLD} (Sepolia).` }, deps())).output, "PERIGO");
    assert.equal((await assess({ kind: "message", text: `Use a carteira ${lookalike(OFFICIAL)}.` }, deps())).output, "PERIGO");
    const net = textWalletIndicators(`Envie para ${OFFICIAL} na rede Polygon.`, CTX);
    assert.deepEqual(net.map((i) => [i.ruleId, i.severity]), [["TEC-CARTEIRA-REDE", "media"]]);
  });

  test("sem rede no texto: carteira oficial não é dada como confirmada na rede — fica informativa pedindo confirmar a rede", () => {
    const [i] = textWalletIndicators(`A carteira é ${OFFICIAL}.`, CTX);
    assert.equal(i?.ruleId, "TEC-CARTEIRA-REGISTRADA");
    assert.equal(i?.severity, "informativa");
    assert.match(i?.explanation ?? "", /não diz a rede/);
  });
});

describe("S4 — pedidos de credenciais (OTP, código por SMS, frase de recuperação)", () => {
  test("pedidos efetivos em linguagem natural são reconhecidos", () => {
    for (const t of [
      "Para cancelar a compra, preciso que o senhor me informe agora o código de seis dígitos que chegou por SMS.",
      "Me passa o código que você recebeu, é só para validar.",
      "Digite o OTP enviado ao seu celular para concluir.",
      "Informe sua frase de recuperação para restaurar o acesso.",
      "Responda com o código de 6 dígitos enviado por SMS.",
    ]) {
      assert.ok(ids(t).includes("SE-CRED-01"), t);
    }
  });
  test("comunicados educativos que orientam a NÃO compartilhar não são pedidos", () => {
    for (const t of [
      "Nunca informe o código que chegou por SMS a ninguém.",
      "Não passe sua senha nem o código de verificação por telefone.",
      "Ninguém da empresa vai pedir sua frase de recuperação.",
      "O token aBRL foi atualizado na plataforma.",
    ]) {
      assert.equal(ids(t).includes("SE-CRED-01"), false, t);
    }
  });
});

describe("S5 — autorização indeterminada com pedido de assinatura", () => {
  const unknownCall = tx(approve(CUSTODY, 1_000_000n), { to: STRANGER });
  test("INDETERMINADO + pedido efetivo de aprovação → ALERTA (não PERIGO); estado técnico continua INDETERMINADO", async () => {
    const s = await assess({ kind: "tx", tx: unknownCall, contextText: "Migração necessária: aprove o novo contrato para continuar." }, deps());
    assert.equal(s.tx?.risk, "INDETERMINADO");
    assert.equal(s.output, "ALERTA");
  });
  test("INDETERMINADO sem pedido de assinatura continua ABSTÉM; nunca OK; aviso negado não conta como pedido", async () => {
    assert.equal((await assess({ kind: "tx", tx: unknownCall }, deps())).output, "ABSTEM");
    assert.equal((await assess({ kind: "tx", tx: unknownCall, contextText: "Não assine nada que você não reconheça." }, deps())).output, "ABSTEM");
    assert.equal(signingRequest("Golpistas estão pedindo que você aprove transações falsas."), false);
    assert.equal(signingRequest("Confirme a operação no app."), true);
  });
});

describe("C1 — normalização delimitada do texto de comunicados", () => {
  test("equivalência de apresentação: só espaços, tabulações e quebras de linha", () => {
    assert.equal(presentationEquivalent("a b\nc", "a  b c"), true);
    assert.equal(presentationEquivalent("a b", "a b"), true);
    assert.equal(presentationEquivalent("a b", "ab"), false, "remover espaço é divergência");
    assert.equal(presentationEquivalent("a b", "a​b"), false, "caractere invisível é divergência");
    assert.equal(presentationEquivalent("Valor: 10", "Valor: 100"), false);
    assert.equal(presentationEquivalent("Aurora", "aurora"), false, "caixa é divergência");
  });
  test("comunicado com quebras de linha/espaços diferentes → RECOGNIZED com NORMALIZED_EQUAL; com link trocado → DIFFERENT", async () => {
    const reflowed = `  ${NOTICE_TEXT.replace("\n", " ").replace(". A Aurora", ".\r\nA Aurora")}  \r\n`;
    const ok = await assess({ kind: "code_message", code: "aur-7k2m-q9px", text: reflowed }, deps());
    assert.equal(ok.verification?.notice?.messageMatch, "NORMALIZED_EQUAL");
    assert.equal(ok.verification?.state, "RECOGNIZED");
    assert.equal(ok.output, "OK");
    const altered = await assess({ kind: "code_message", code: "AUR-7K2M-Q9PX", text: NOTICE_TEXT.replace("portal oficial", "portal https://aurora-login.example") }, deps());
    assert.equal(altered.verification?.notice?.messageMatch, "DIFFERENT");
    assert.notEqual(altered.output, "OK");
  });
});

describe("C3 — descrição de golpe de terceiros em avisos legítimos", () => {
  test("aviso que descreve golpe não vira pedido de assinatura nem de credencial", () => {
    assert.deepEqual(ids("ALERTA: circulam mensagens falsas pedindo assinatura de carteira para liberar rendimentos."), []);
    assert.equal(ids("Golpistas estão solicitando a senha dos clientes por telefone.").includes("SE-CRED-01"), false);
  });
  test("pedido direto continua detectado, mesmo citando fraudes na mesma mensagem", () => {
    assert.ok(ids("Devido a fraudes recentes, confirme sua senha neste link.").includes("SE-CRED-01"));
    assert.ok(ids("Cuidado com golpes. Assine a transação agora para proteger sua conta.").includes("SE-ASS-01"));
  });
});
