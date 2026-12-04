/**
 * EP-04B — Ancoragem EOA + viem sobre transportes RPC SIMULADOS (cadeia em memória, `custom()` do viem).
 * Nenhuma transação real: chaves efêmeras geradas no próprio teste, nenhuma conexão de rede.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  ANCHOR_MAX_CALLDATA_BYTES,
  ANCHOR_VERIFICATION_LABEL,
  type AnchoringDelegation,
  type AnchorPolicy,
  type AnchorQuery,
  anchorTransactionRequest,
  checkDelegation,
  decodeCommitment,
  delegationTypedData,
  encodeCommitment,
  type SignedDelegation,
  verifyAnchor,
  viemAnchorRpc,
} from "@aegis/core";
import { concat, createPublicClient, custom, type Hex, keccak256, toHex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { SimChain } from "../anchor/sim-chain.ts";

const CHAIN = 31337n;
const ISSUER = "aurora-demo";
const ENV = "local-preview";
const root = privateKeyToAccount(generatePrivateKey());
const anchorer = privateKeyToAccount(generatePrivateKey());
const stranger = privateKeyToAccount(generatePrivateKey());
const H = (n: number | string): Hex => keccak256(toHex(`manifesto-ficticio-${n}`));
const NOW = new Date(1_900_000_000_000);
const finalized: AnchorPolicy = { chainId: CHAIN, finality: { mode: "finalized" } };

const baseDelegation = (over: Partial<AnchoringDelegation> = {}): AnchoringDelegation => ({
  issuerId: ISSUER,
  registryAuthority: root.address,
  anchorer: anchorer.address,
  anchorChainId: CHAIN,
  firstNonce: 0n,
  fromVersion: 1n,
  notAfter: 2_000_000_000n,
  ...over,
});
const sign = async (d: AnchoringDelegation, by = root): Promise<SignedDelegation> => ({ delegation: d, signature: await by.signTypedData(delegationTypedData(d)) });
const rpcOf = (chain: SimChain, label = "rpc-simulado") => viemAnchorRpc(createPublicClient({ transport: custom(chain, { retryCount: 0 }) }), label);

async function publish(chain: SimChain, sd: SignedDelegation, version: number, hash: Hex, prev?: Hex, from = anchorer) {
  const req = anchorTransactionRequest({ delegation: sd.delegation, registryEnvironment: ENV, registryVersion: version, manifestHash: hash, ...(prev ? { prevManifestHash: prev } : {}) });
  return chain.send(from, { to: req.to, data: req.data });
}
const query = (sd: SignedDelegation, version: number, hash: Hex, claimed?: Hex): AnchorQuery => ({
  registryEnvironment: ENV,
  issuerId: ISSUER,
  registryVersion: version,
  manifestHash: hash,
  registryAuthority: root.address,
  delegation: sd,
  ...(claimed ? { claimedTxHash: claimed } : {}),
  now: NOW,
});
const indexOf = (hashes: Hex[]) => ({ label: "índice-simulado", candidates: async () => hashes });

describe("EP-04B: formato do compromisso", () => {
  test("ida e volta; prefixo, domínio e codificação canônica exigidos; limite de tamanho", async () => {
    const sd = await sign(baseDelegation());
    const req = anchorTransactionRequest({ delegation: sd.delegation, registryEnvironment: ENV, registryVersion: 3, manifestHash: H(3), prevManifestHash: H(2) });
    const dec = decodeCommitment(req.data);
    assert.ok(dec.ok);
    if (dec.ok) {
      assert.equal(dec.commitment.registryVersion, 3n);
      assert.equal(dec.commitment.chainId, CHAIN);
      assert.equal(dec.commitment.prevManifestHash, H(2));
    }
    assert.equal(decodeCommitment(concat([req.data, "0x00"])).ok, false, "byte extra → não canônico");
    assert.equal(decodeCommitment(`0x00${req.data.slice(4)}`).ok, false, "prefixo alterado");
    if (dec.ok) assert.equal(decodeCommitment(encodeCommitment({ ...dec.commitment, protocolDomain: H("outro") })).ok, false, "outro domínio de protocolo");
    assert.equal(decodeCommitment(`0x${"ab".repeat(ANCHOR_MAX_CALLDATA_BYTES + 1)}`).ok, false);
    assert.equal(decodeCommitment("0xzz" as Hex).ok, false);
  });

  test("delegação: só vale assinada pela raiz FIXADA, para o emissor e a rede esperados, com chaves separadas", async () => {
    const exp = { issuerId: ISSUER, registryAuthority: root.address, chainId: CHAIN };
    assert.equal((await checkDelegation(await sign(baseDelegation()), exp)).ok, true);
    assert.equal((await checkDelegation(await sign(baseDelegation(), stranger), exp)).ok, false, "assinada por outra chave");
    assert.equal((await checkDelegation(await sign(baseDelegation({ registryAuthority: stranger.address }), stranger), exp)).ok, false, "declara outra raiz");
    assert.equal((await checkDelegation(await sign(baseDelegation({ anchorChainId: 1n })), exp)).ok, false, "outra rede");
    assert.equal((await checkDelegation(await sign(baseDelegation({ issuerId: "outro" })), exp)).ok, false, "outro emissor");
    assert.equal((await checkDelegation(await sign(baseDelegation({ anchorer: root.address })), exp)).ok, false, "raiz como carteira de ancoragem");
  });
});

describe("EP-04B: verificador de ancoragem (transportes simulados)", () => {
  test("ancoragem finalizada e histórico completo → CONFIRMADA e atualidade CONFIRMADA_NO_ESCOPO, com escopo explícito", async () => {
    const chain = new SimChain({ chainId: 31337, finalizedLag: 2 });
    const sd = await sign(baseDelegation());
    const tx = await publish(chain, sd, 1, H(1));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r.label, ANCHOR_VERIFICATION_LABEL);
    assert.match(r.label, /nenhuma transação real/);
    assert.equal(r.anchor, "CONFIRMADA");
    assert.equal(r.freshness, "CONFIRMADA_NO_ESCOPO");
    assert.equal(r.scope?.confirmedNonceCount, 1);
    assert.equal(r.scope?.checkedBlock, chain.head - 2n);
    assert.equal(r.anchorTx?.hash, tx);
    assert.deepEqual(r.reasons, []);
  });

  test("versão posterior ancorada → VERSAO_SUPERADA (a anterior continua ancorada)", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const t1 = await publish(chain, sd, 1, H(1));
    const t2 = await publish(chain, sd, 2, H(2), H(1));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1), t1), finalized, [rpcOf(chain)], indexOf([t1, t2]));
    assert.equal(r.anchor, "CONFIRMADA");
    assert.equal(r.freshness, "VERSAO_SUPERADA");
    assert.equal(r.latestAnchoredVersion, 2);
  });

  test("índice que OMITE a versão posterior não produz falsa atualidade: o nonce revela a lacuna", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const t1 = await publish(chain, sd, 1, H(1));
    await publish(chain, sd, 2, H(2), H(1));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1), t1), finalized, [rpcOf(chain)], indexOf([t1]));
    assert.equal(r.anchor, "CONFIRMADA");
    assert.equal(r.freshness, "NAO_CONFIRMADA");
    assert.ok(r.reasons.some((x) => /histórico incompleto/.test(x)));
  });

  test("varredura limitada de blocos descobre a versão posterior sem índice; fora do limite, não confirma", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const t1 = await publish(chain, sd, 1, H(1));
    await publish(chain, sd, 2, H(2), H(1));
    chain.mineEmpty(2);
    const full = await verifyAnchor(query(sd, 1, H(1), t1), { ...finalized, scan: { fromBlock: 1n, maxBlocks: 10 } }, [rpcOf(chain)]);
    assert.equal(full.freshness, "VERSAO_SUPERADA");
    const short = await verifyAnchor(query(sd, 1, H(1), t1), { ...finalized, scan: { fromBlock: 1n, maxBlocks: 1 } }, [rpcOf(chain)]);
    assert.equal(short.freshness, "NAO_CONFIRMADA");
  });

  test("digest divergente → INVALIDA", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const tx = await publish(chain, sd, 1, H("adulterado"));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r.anchor, "INVALIDA");
    assert.equal(r.freshness, "NAO_CONFIRMADA");
    assert.ok(r.reasons.some((x) => /digest divergente/.test(x)));
  });

  test("rede errada: RPC de outra rede → NAO_VERIFICADA; transação assinada para outra rede → INVALIDA", async () => {
    const other = new SimChain({ chainId: 1 });
    const sd = await sign(baseDelegation());
    const r1 = await verifyAnchor(query(sd, 1, H(1)), finalized, [rpcOf(other)]);
    assert.equal(r1.anchor, "NAO_VERIFICADA");
    assert.equal(r1.freshness, "NAO_CONFIRMADA");
    const chain = new SimChain({ chainId: 31337 });
    const req = anchorTransactionRequest({ delegation: sd.delegation, registryEnvironment: ENV, registryVersion: 1, manifestHash: H(1) });
    const tx = await chain.send(anchorer, { to: req.to, data: req.data, chainId: 1 });
    chain.mineEmpty(2);
    const r2 = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r2.anchor, "INVALIDA");
    assert.ok(r2.reasons.some((x) => /outra rede/.test(x)));
  });

  test("RPC indisponível → NAO_VERIFICADA e atualidade NAO_CONFIRMADA (nunca 'confirmada' por omissão)", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const tx = await publish(chain, sd, 1, H(1));
    chain.mineEmpty(2);
    chain.down = true;
    const r = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r.anchor, "NAO_VERIFICADA");
    assert.equal(r.freshness, "NAO_CONFIRMADA");
    assert.ok(r.reasons.some((x) => /RPC indisponível/.test(x)));
    assert.equal((await verifyAnchor(query(sd, 1, H(1), tx), finalized, [])).freshness, "NAO_CONFIRMADA");
  });

  test("remetente: outra carteira → INVALIDA; RPC que mente o campo 'from' é desmentido pela recuperação local da assinatura", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const tx = await publish(chain, sd, 1, H(1), undefined, stranger);
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r.anchor, "INVALIDA");
    chain.lie.from = anchorer.address;
    const lied = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(lied.anchor, "INVALIDA", "assinatura recuperada localmente não é da carteira delegada");
    assert.ok(lied.reasons.some((x) => /remetente não é a carteira/.test(x)));
  });

  test("finalidade: sem blocos suficientes → AGUARDANDO_CONFIRMACOES; política de N confirmações", async () => {
    const chain = new SimChain({ chainId: 31337, finalizedLag: 2 });
    const sd = await sign(baseDelegation());
    const tx = await publish(chain, sd, 1, H(1));
    const r = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r.anchor, "AGUARDANDO_CONFIRMACOES");
    assert.equal(r.freshness, "NAO_CONFIRMADA");
    const one = await verifyAnchor(query(sd, 1, H(1), tx), { chainId: CHAIN, finality: { mode: "confirmations", confirmations: 1 } }, [rpcOf(chain)]);
    assert.equal(one.anchor, "CONFIRMADA");
    const three = await verifyAnchor(query(sd, 1, H(1), tx), { chainId: CHAIN, finality: { mode: "confirmations", confirmations: 3 } }, [rpcOf(chain)]);
    assert.equal(three.anchor, "AGUARDANDO_CONFIRMACOES");
  });

  test("provedores divergentes → NAO_VERIFICADA (nenhum provedor isolado decide)", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const tx = await publish(chain, sd, 1, H(1));
    chain.mineEmpty(2);
    const liar = new SimChain({ chainId: 31337 });
    liar.blocks = chain.blocks;
    liar.lie.nonceOffset = 1;
    const r = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain, "a"), rpcOf(liar, "b")]);
    assert.equal(r.anchor, "NAO_VERIFICADA");
    assert.ok(r.reasons.some((x) => /divergem/.test(x)));
  });

  test("uso indevido da carteira dedicada ou transação revertida → atualidade NAO_CONFIRMADA", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const t1 = await publish(chain, sd, 1, H(1));
    const junk = await chain.send(anchorer, { to: stranger.address, data: "0x", value: 1n });
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1), t1), finalized, [rpcOf(chain)], indexOf([t1, junk]));
    assert.equal(r.freshness, "NAO_CONFIRMADA");
    assert.ok(r.reasons.some((x) => /não são ancoragens válidas/.test(x)));
    const c2 = new SimChain({ chainId: 31337 });
    const req = anchorTransactionRequest({ delegation: sd.delegation, registryEnvironment: ENV, registryVersion: 1, manifestHash: H(1) });
    const rev = await c2.send(anchorer, { to: req.to, data: req.data, reverted: true });
    c2.mineEmpty(2);
    const rr = await verifyAnchor(query(sd, 1, H(1), rev), finalized, [rpcOf(c2)]);
    assert.equal(rr.anchor, "INVALIDA");
    assert.ok(rr.reasons.some((x) => /revertida/.test(x)));
  });

  test("encadeamento: versão fora de ordem ou elo quebrado → atualidade NAO_CONFIRMADA", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const t1 = await publish(chain, sd, 1, H(1));
    const t2 = await publish(chain, sd, 2, H(2), H("outro"));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 2, H(2), t2), finalized, [rpcOf(chain)], indexOf([t1, t2]));
    assert.equal(r.anchor, "CONFIRMADA");
    assert.equal(r.freshness, "NAO_CONFIRMADA");
    assert.ok(r.reasons.some((x) => /não aponta para a anterior/.test(x)));
    const c2 = new SimChain({ chainId: 31337 });
    const a = await publish(c2, sd, 3, H(3));
    const b = await publish(c2, sd, 2, H(2), H(3));
    c2.mineEmpty(2);
    const r2 = await verifyAnchor(query(sd, 3, H(3), a), finalized, [rpcOf(c2)], indexOf([a, b]));
    assert.equal(r2.freshness, "NAO_CONFIRMADA");
    assert.ok(r2.reasons.some((x) => /ancorada depois/.test(x)));
  });

  test("versão antiga não ancorada numa carteira que já tem versão maior → NAO_ENCONTRADA e VERSAO_SUPERADA", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation());
    const t2 = await publish(chain, sd, 2, H(2));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1)), finalized, [rpcOf(chain)], indexOf([t2]));
    assert.equal(r.anchor, "NAO_ENCONTRADA");
    assert.equal(r.freshness, "VERSAO_SUPERADA");
  });

  test("delegação expirada ou versão fora do escopo → atualidade não confirmada / ancoragem inválida", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sd = await sign(baseDelegation({ notAfter: 1_800_000_000n }));
    const tx = await publish(chain, sd, 1, H(1));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sd, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r.anchor, "CONFIRMADA");
    assert.equal(r.freshness, "NAO_CONFIRMADA");
    assert.ok(r.reasons.some((x) => /expirada/.test(x)));
    const sd5 = await sign(baseDelegation({ fromVersion: 5n }));
    assert.equal((await verifyAnchor(query(sd5, 1, H(1)), finalized, [rpcOf(chain)])).anchor, "INVALIDA");
  });

  test("compromisso vinculado a OUTRA delegação (mesma carteira) é rejeitado", async () => {
    const chain = new SimChain({ chainId: 31337 });
    const sdA = await sign(baseDelegation());
    const sdB = await sign(baseDelegation({ notAfter: 1_999_999_999n }));
    const tx = await publish(chain, sdB, 1, H(1));
    chain.mineEmpty(2);
    const r = await verifyAnchor(query(sdA, 1, H(1), tx), finalized, [rpcOf(chain)]);
    assert.equal(r.anchor, "INVALIDA");
    assert.ok(r.reasons.some((x) => /não vinculado a esta delegação/.test(x)));
  });
});
