import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { encodeFunctionData, erc20Abi, keccak256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  assess,
  linkIndicators,
  type Manifest,
  MAX_UINT256,
  memoryCheckpointStore,
  noticeEntry,
  serializeManifest,
  signRegistry,
  spenderEntry,
  textIndicators,
  tokenEntry,
  urlEntry,
  type VerifyDeps,
  walletEntry,
  walletIndicators,
} from "../src/index.ts";

const signer = privateKeyToAccount(keccak256(stringToBytes("aegis-test-only:shield-registry")));
const addr = (l: string) => `0x${keccak256(stringToBytes(l)).slice(-40)}` as `0x${string}`;
const WALLET = addr("shield:wallet");
const TOKEN = addr("shield:token");
const URGENT_TEXT = "Aurora (fictícia): o prazo de votação termina hoje, às 18h. Vote só pelo portal oficial. A Aurora nunca pede senha ou token.";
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
    walletEntry({ entryId: "w1", address: WALLET, chainId: 11155111, networkName: "Sepolia", uses: ["deposit"], label: "aportes", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    tokenEntry({ entryId: "t1", address: TOKEN, chainId: 11155111, symbol: "aBRL", name: "Real fictício", decimals: 6, label: "aBRL", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    spenderEntry({ entryId: "s1", address: addr("shield:custody"), chainId: 11155111, allowanceCeilings: { t1: "1000000" }, label: "custódia", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
    noticeEntry({ entryId: "n1", code: "AUR-7K2M-Q9PX", channel: "email", title: "Votação", publishedAt: "2026-12-01T00:00:00Z", text: URGENT_TEXT, label: "Votação", status: "ACTIVE", validUntil: "2027-01-01T00:00:00Z" }),
  ],
};
const signed = await signRegistry(serializeManifest(M), signer, M);
const enc = new TextEncoder();
const deps = (): VerifyDeps => ({
  config: { environment: "local-preview", issuerId: "aurora-ficticia", registryAuthority: signer.address, writeApprover: addr("shield:approver"), minRegistryVersion: 1 },
  checkpoints: memoryCheckpointStore(),
  now: new Date("2026-12-03T12:00:00Z"),
  fetchRegistry: async () => ({ manifestBytes: enc.encode(signed.manifestText), anchorBytes: enc.encode(signed.anchorText) }),
});
const cats = (text: string) => textIndicators(text).map((i) => i.category).sort();
const CTX = { urls: [{ canonical: "https://portal.aurora-invest.example/", status: "ACTIVE" as const }], wallets: [{ address: WALLET, chainId: 11155111, status: "ACTIVE" as const }] };

describe("indícios textuais (determinísticos e explicáveis)", () => {
  test("cada indício traz id da regra, evidência, explicação, limitação e orientação", () => {
    const [i] = textIndicators("Confirme sua senha agora.");
    assert.ok(i);
    assert.equal(i.ruleId, "SE-CRED-01");
    assert.match(i.evidence, /senha/);
    for (const k of ["explanation", "limitation", "guidance"] as const) assert.ok(i[k].length > 10);
  });

  test("avisos de segurança e negações não disparam credenciais nem pressão para assinar", () => {
    assert.deepEqual(cats("A Aurora nunca pede senha, token ou frase-semente. Não assine nada por mensagem."), []);
  });

  test("categorias prioritárias", () => {
    assert.deepEqual(cats("Seu acesso será bloqueado em 2 horas."), ["urgencia_artificial"]);
    assert.deepEqual(cats("Informe sua senha e o código de verificação."), ["solicitacao_credenciais"]);
    assert.deepEqual(cats("Atualizamos a carteira de aportes, use o endereço abaixo."), ["mudanca_canal_financeiro"]);
    assert.deepEqual(cats("Rendimento garantido de 3% ao mês."), ["promessa_ganho"]);
    assert.deepEqual(cats("Assine a transação para liberar."), ["pressao_assinar"]);
    assert.deepEqual(cats("Mantenha esta condição em sigilo."), ["isolamento_sigilo"]);
    assert.deepEqual(cats("Você foi selecionado para uma condição especial."), ["escassez_exclusividade"]);
    assert.deepEqual(cats("Conforme combinado com a diretoria, segue o documento."), ["autoridade_alegada"]);
  });

  test("termo de credencial sem pedido (ex.: nome de token) não é solicitação de credenciais", () => {
    assert.deepEqual(cats("O token aBRL é usado nos aportes do fundo."), []);
    assert.deepEqual(cats("Sua senha foi alterada com sucesso ontem."), []);
  });

  test("referência de data (“a partir de hoje”) não é tratada como pressão de tempo", () => {
    assert.deepEqual(cats("A partir de hoje o atendimento muda de horário."), []);
  });

  test("texto vazio ou neutro não gera indícios (ausência não prova segurança)", () => {
    assert.deepEqual(cats(""), []);
    assert.deepEqual(cats("Bom dia, tudo bem?"), []);
  });
});

describe("sinais técnicos de links e carteiras (sem visitar nada)", () => {
  test("domínio semelhante, oficial como subdomínio, marca em domínio não registrado e link oficial", () => {
    const ids = (u: string) => linkIndicators([u], CTX).map((i) => i.ruleId);
    assert.deepEqual(ids("https://portal.aurora-lnvest.example/"), ["TEC-URL-SEMELHANTE"]);
    assert.deepEqual(ids("https://portal.aurora-invest.example.golpe.example/"), ["TEC-URL-SUBDOMINIO-ENGANOSO"]);
    assert.deepEqual(ids("https://aurora-seguranca.example/x"), ["TEC-URL-MARCA-NAO-REGISTRADA"]);
    assert.deepEqual(ids("https://portal.aurora-invest.example/"), ["TEC-URL-OFICIAL"]);
    assert.deepEqual(ids("https://u@portal.aurora-invest.example/"), ["TEC-URL-INSEGURA"]);
  });

  test("envenenamento de endereço e rede divergente", () => {
    // rules-v1.1: o endereço de teste passou a ter 40 dígitos hex (o de v1.0 tinha 38 e era aceito por engano).
    const poisoned = `${WALLET.slice(0, 8)}${"0".repeat(30)}${WALLET.slice(-4)}`;
    assert.equal(walletIndicators(poisoned, 11155111, CTX)[0]?.ruleId, "TEC-CARTEIRA-SEMELHANTE");
    assert.equal(walletIndicators(WALLET, 1, CTX)[0]?.ruleId, "TEC-CARTEIRA-REDE");
  });
});

describe("síntese: quatro dimensões, sem selo único", () => {
  test("comunicado legítimo urgente e registrado → OK, mas o indício de urgência continua visível", async () => {
    const s = await assess({ kind: "code_message", code: "AUR-7K2M-Q9PX", text: URGENT_TEXT }, deps());
    assert.equal(s.output, "OK");
    assert.equal(s.verification?.state, "RECOGNIZED");
    assert.ok(s.indicators.some((i) => i.category === "urgencia_artificial"));
  });

  test("código verdadeiro com texto adulterado e pedido de senha → PERIGO", async () => {
    const s = await assess({ kind: "code_message", code: "AUR-7K2M-Q9PX", text: `${URGENT_TEXT.replace("nunca pede senha ou token", "pede confirmação")} Informe sua senha.` }, deps());
    assert.equal(s.output, "PERIGO");
    assert.equal(s.verification?.notice?.messageMatch, "DIFFERENT");
  });

  test("mensagem ambígua (autoridade alegada, sem link nem código) → ABSTEM", async () => {
    const s = await assess({ kind: "message", text: "Oi, aqui é da Aurora. Pode me retornar quando puder?", links: [], senderClaim: "Gerente Aurora" }, deps());
    assert.equal(s.output, "ABSTEM");
  });

  test("mensagem neutra com link oficial não vira OK (texto não autenticado) e com link parecido vira PERIGO", async () => {
    const official = await assess({ kind: "message", text: "Acesse o portal.", links: ["https://portal.aurora-invest.example/"] }, deps());
    assert.notEqual(official.output, "OK");
    const evil = await assess({ kind: "message", text: "Acesse o portal.", links: ["https://portal.aurora-lnvest.example/"] }, deps());
    assert.equal(evil.output, "PERIGO");
  });

  test("separação de autenticidade e risco: carteira reconhecida não rebaixa um approve ilimitado", async () => {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [addr("shield:stranger"), MAX_UINT256] });
    const s = await assess({ kind: "tx", tx: { chainId: 11155111, from: WALLET, to: TOKEN, value: "0", data } }, deps());
    assert.equal(s.tx?.risk, "PERIGO");
    assert.equal(s.output, "PERIGO");
    const w = await assess({ kind: "wallet", address: WALLET, chainId: 11155111 }, deps());
    assert.equal(w.output, "OK");
    assert.ok(w.assumptions.some((a) => /Finalidade não informada/.test(a)));
  });

  test("contexto com pressão para assinar eleva uma transação de risco baixo", async () => {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [WALLET, 1n] });
    const calm = await assess({ kind: "tx", tx: { chainId: 11155111, from: addr("shield:inv"), to: TOKEN, value: "0", data } }, deps());
    assert.equal(calm.output, "OK");
    const pressured = await assess(
      { kind: "tx", tx: { chainId: 11155111, from: addr("shield:inv"), to: TOKEN, value: "0", data }, contextText: "Assine a transação nos próximos 10 minutos." },
      deps(),
    );
    assert.equal(pressured.output, "PERIGO");
  });
});
