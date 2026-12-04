/**
 * EP-04B — Verificador de ancoragem (EOA + viem) com descoberta VERIFICÁVEL de versões posteriores.
 *
 * Não altera o verificador do registro (congelado) nem o campo `freshness` dele: é uma camada separada,
 * cujo resultado só passaria a compor a interface depois de aprovação explícita (política de conexão
 * externa e raiz de confiança). Nesta etapa roda apenas sobre transportes RPC SIMULADOS.
 *
 * Descoberta de versões posteriores, sem confiar cegamente em índice:
 *  1. a carteira de ancoragem é DEDICADA (premissa declarada na delegação);
 *  2. o número de transações da carteira até o bloco de corte (nonce, consenso da rede) diz QUANTAS
 *     transações existem;
 *  3. candidatos vêm do hash informado, de um índice auxiliar NÃO confiável e/ou de varredura limitada
 *     de blocos; cada candidato é conferido (hash recalculado, signatário recuperado localmente,
 *     destino, valor, rede, recibo e formato);
 *  4. a atualidade só é confirmada se TODOS os nonces do intervalo tiverem uma ancoragem válida e
 *     encadeada. Qualquer lacuna, divergência entre provedores ou falha de RPC → atualidade não confirmada.
 */
import { type Address, getAddress, type Hex, keccak256, recoverTransactionAddress, serializeTransaction } from "viem";
import { type AnchorCommitment, checkDelegation, decodeCommitment, delegationHash, type SignedDelegation } from "./commitment.ts";

export const ANCHOR_VERIFICATION_LABEL = "Verificação de ancoragem — transportes simulados nesta etapa; nenhuma transação real." as const;

export interface RpcTx {
  hash: Hex;
  from: Address;
  to: Address | null;
  nonce: number;
  value: bigint;
  input: Hex;
  chainId?: number | undefined;
  type: string;
  gas: bigint;
  maxFeePerGas?: bigint | undefined;
  maxPriorityFeePerGas?: bigint | undefined;
  accessList?: readonly { address: Address; storageKeys: readonly Hex[] }[] | undefined;
  r?: Hex | undefined;
  s?: Hex | undefined;
  yParity?: number | undefined;
  blockNumber: bigint | null;
}

export interface RpcReceipt {
  status: "success" | "reverted";
  blockNumber: bigint;
}

/** Transporte de leitura mínimo. Implementado por `viemAnchorRpc` (cliente viem) ou por simulação. */
export interface AnchorRpc {
  label: string;
  chainId(): Promise<number>;
  blockNumber(tag: "latest" | "finalized"): Promise<bigint>;
  transactionCount(address: Address, block: bigint | "latest"): Promise<number>;
  transaction(hash: Hex): Promise<RpcTx | null>;
  receipt(hash: Hex): Promise<RpcReceipt | null>;
  /** Para a varredura limitada: hashes das transações do bloco enviadas por `from`. */
  blockTransactionsFrom?(block: bigint, from: Address): Promise<Hex[]>;
}

/** Índice auxiliar (ex.: explorador de blocos). NÃO confiável: só fornece candidatos a conferir. */
export interface CandidateIndex {
  label: string;
  candidates(anchorer: Address, chainId: bigint): Promise<Hex[]>;
}

export type FinalityPolicy = { mode: "finalized" } | { mode: "confirmations"; confirmations: number };

export interface AnchorPolicy {
  chainId: bigint;
  finality: FinalityPolicy;
  /** Varredura limitada de blocos (opcional). Nunca ultrapassa maxBlocks. */
  scan?: { fromBlock: bigint; maxBlocks: number };
}

export interface AnchorQuery {
  registryEnvironment: string;
  issuerId: string;
  registryVersion: number;
  manifestHash: Hex;
  /** Raiz de confiança FIXADA na distribuição do verificador (TrustedConfig.registryAuthority). */
  registryAuthority: Address;
  delegation: SignedDelegation;
  claimedTxHash?: Hex;
  now: Date;
}

export type AnchorState = "NAO_VERIFICADA" | "NAO_ENCONTRADA" | "INVALIDA" | "AGUARDANDO_CONFIRMACOES" | "CONFIRMADA";
export type FreshnessState = "CONFIRMADA_NO_ESCOPO" | "VERSAO_SUPERADA" | "NAO_CONFIRMADA";

export interface AnchorScope {
  chainId: bigint;
  anchorer: Address;
  /** Bloco de corte (finalizado ou com N confirmações) até onde a atualidade foi conferida. */
  checkedBlock: bigint;
  finality: FinalityPolicy;
  /** Transações da carteira dedicada até o bloco de corte (todas conferidas). */
  confirmedNonceCount: number;
  providers: string[];
}

export interface AnchorVerification {
  label: typeof ANCHOR_VERIFICATION_LABEL;
  anchor: AnchorState;
  freshness: FreshnessState;
  reasons: string[];
  anchorTx?: { hash: Hex; nonce: number; blockNumber: bigint };
  latestAnchoredVersion?: number;
  scope?: AnchorScope;
  limitations: string[];
}

export const ANCHOR_LIMITATIONS = [
  "Inclusão, recibo e contagem de nonce dependem dos provedores RPC consultados; vários provedores independentes reduzem, mas não eliminam, essa dependência.",
  "A descoberta por nonce pressupõe carteira de ancoragem dedicada; qualquer outra transação dela torna a atualidade não confirmada.",
  "Comprometer a carteira de ancoragem permite negar serviço (marcar a versão como superada), mas não reapresentar um registro antigo como atual: o hash precisa bater com o manifesto assinado pela raiz de confiança.",
  "A atualidade vale para o escopo informado (rede, carteira, bloco de corte), não para o futuro.",
  "Nesta etapa, todos os transportes são simulados; nenhuma transação real foi enviada ou consultada.",
] as const;

type Entry = { hash: Hex; nonce: number; blockNumber: bigint; commitment: AnchorCommitment };

export const stable = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? `${x}n` : x));

export class RpcFailure extends Error {}

/** Executa a mesma leitura em todos os provedores e exige respostas idênticas. */
export async function agree<R, T>(rpcs: R[], read: (r: R) => Promise<T>, what: string): Promise<T> {
  let results: T[];
  try {
    results = await Promise.all(rpcs.map(read));
  } catch (e) {
    throw new RpcFailure(`RPC indisponível ao consultar ${what} (${e instanceof Error ? e.message.slice(0, 80) : "erro"})`);
  }
  const first = stable(results[0]);
  if (results.some((r) => stable(r) !== first)) throw new RpcFailure(`provedores RPC divergem ao consultar ${what}`);
  return results[0] as T;
}

/**
 * Confere a transação SEM confiar no RPC para conteúdo e remetente: reserializa, recalcula o hash e
 * recupera o signatário localmente. O RPC continua confiado apenas para inclusão e recibo.
 */
export async function checkSignedTx(tx: RpcTx): Promise<{ ok: true; signer: Address } | { ok: false; reason: string }> {
  if (tx.type !== "eip1559") return { ok: false, reason: "tipo de transação não aceito (exige EIP-1559)" };
  if (tx.chainId === undefined || tx.r === undefined || tx.s === undefined || tx.yParity === undefined || tx.maxFeePerGas === undefined || tx.maxPriorityFeePerGas === undefined) {
    return { ok: false, reason: "campos de assinatura ausentes" };
  }
  try {
    const serialized = serializeTransaction(
      { type: "eip1559", chainId: tx.chainId, nonce: tx.nonce, gas: tx.gas, maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas, to: tx.to ?? undefined, value: tx.value, data: tx.input, accessList: (tx.accessList ?? []) as never },
      { r: tx.r, s: tx.s, yParity: tx.yParity },
    );
    if (keccak256(serialized).toLowerCase() !== tx.hash.toLowerCase()) return { ok: false, reason: "hash da transação não corresponde ao conteúdo informado" };
    const signer = await recoverTransactionAddress({ serializedTransaction: serialized as never });
    return { ok: true, signer };
  } catch {
    return { ok: false, reason: "transação não pôde ser reconstruída" };
  }
}

export async function verifyAnchor(query: AnchorQuery, policy: AnchorPolicy, rpcs: AnchorRpc[], index?: CandidateIndex): Promise<AnchorVerification> {
  const reasons: string[] = [];
  const out = (anchor: AnchorState, freshness: FreshnessState, extra: Partial<AnchorVerification> = {}): AnchorVerification => ({
    label: ANCHOR_VERIFICATION_LABEL,
    anchor,
    freshness,
    reasons,
    limitations: [...ANCHOR_LIMITATIONS],
    ...extra,
  });
  if (rpcs.length === 0) {
    reasons.push("nenhum provedor RPC configurado");
    return out("NAO_VERIFICADA", "NAO_CONFIRMADA");
  }

  // 1. Delegação assinada pela raiz de confiança fixada.
  const sd = query.delegation;
  const d = sd.delegation;
  const dc = await checkDelegation(sd, { issuerId: query.issuerId, registryAuthority: query.registryAuthority, chainId: policy.chainId });
  if (!dc.ok) {
    reasons.push(...dc.reasons);
    return out("INVALIDA", "NAO_CONFIRMADA");
  }
  if (BigInt(query.registryVersion) < d.fromVersion) {
    reasons.push(`a delegação só cobre versões a partir de ${d.fromVersion}`);
    return out("INVALIDA", "NAO_CONFIRMADA");
  }
  const anchorer = getAddress(d.anchorer);
  const dHash = delegationHash(d);
  const delegationExpired = BigInt(Math.floor(query.now.getTime() / 1000)) > d.notAfter;

  try {
    // 2. Rede consultada.
    const net = await agree(rpcs, (r) => r.chainId(), "a rede");
    if (BigInt(net) !== policy.chainId) {
      reasons.push(`rede consultada (${net}) diferente da rede da ancoragem (${policy.chainId})`);
      return out("NAO_VERIFICADA", "NAO_CONFIRMADA");
    }

    // 3. Bloco de corte segundo a política de finalidade.
    const head = await agree(rpcs, (r) => r.blockNumber("latest"), "o bloco atual");
    const cut =
      policy.finality.mode === "finalized"
        ? await agree(rpcs, (r) => r.blockNumber("finalized"), "o bloco finalizado")
        : head - BigInt(Math.max(1, policy.finality.confirmations) - 1);

    // 4. Quantas transações a carteira dedicada fez até o corte e no total.
    const confirmedCount = cut >= 0n ? await agree(rpcs, (r) => r.transactionCount(anchorer, cut), "o nonce no bloco de corte") : 0;
    const latestCount = await agree(rpcs, (r) => r.transactionCount(anchorer, "latest"), "o nonce atual");

    // 5. Candidatos: hash informado + índice (não confiável) + varredura limitada.
    const candidates = new Set<string>();
    if (query.claimedTxHash) candidates.add(query.claimedTxHash.toLowerCase());
    if (index) {
      try {
        for (const h of await index.candidates(anchorer, policy.chainId)) candidates.add(h.toLowerCase());
      } catch {
        reasons.push(`índice auxiliar "${index.label}" indisponível (candidatos ignorados)`);
      }
    }
    if (policy.scan && rpcs[0]?.blockTransactionsFrom) {
      const last = policy.scan.fromBlock + BigInt(Math.max(0, policy.scan.maxBlocks) - 1);
      const to = last < head ? last : head;
      for (let b = policy.scan.fromBlock; b <= to; b++) {
        for (const h of await agree(rpcs, (r) => (r.blockTransactionsFrom ? r.blockTransactionsFrom(b, anchorer) : Promise.resolve([])), `o bloco ${b}`)) candidates.add(h.toLowerCase());
      }
    }

    // 6. Conferência de cada candidato.
    const byNonce = new Map<number, Entry>();
    const anomalies = new Set<number>();
    let claimedProblem: string | null = null;
    for (const h of candidates) {
      const isClaimed = query.claimedTxHash?.toLowerCase() === h;
      const tx = await agree(rpcs, (r) => r.transaction(h as Hex), `a transação ${h.slice(0, 10)}…`);
      if (!tx) {
        if (isClaimed) claimedProblem = "a transação informada não existe nesta rede";
        continue;
      }
      const sig = await checkSignedTx(tx);
      if (!sig.ok || getAddress(sig.signer) !== anchorer || getAddress(tx.from) !== anchorer) {
        // Candidato que não é da carteira delegada: índice errado ou transação de terceiros.
        if (isClaimed) claimedProblem = sig.ok ? "remetente não é a carteira de ancoragem delegada" : sig.reason;
        else reasons.push(`candidato ${h.slice(0, 10)}… descartado (não pertence à carteira delegada)`);
        continue;
      }
      if (tx.nonce < Number(d.firstNonce)) continue;
      const bad = (why: string) => {
        anomalies.add(tx.nonce);
        reasons.push(`nonce ${tx.nonce}: ${why}`);
        if (isClaimed) claimedProblem = why;
      };
      if (BigInt(tx.chainId ?? -1) !== policy.chainId) {
        bad("transação assinada para outra rede");
        continue;
      }
      if (!tx.to || getAddress(tx.to) !== anchorer || tx.value !== 0n) {
        bad("não segue a convenção (valor zero, enviada para a própria carteira)");
        continue;
      }
      const dec = decodeCommitment(tx.input);
      if (!dec.ok) {
        bad(`compromisso inválido: ${dec.reason}`);
        continue;
      }
      const c = dec.commitment;
      if (c.chainId !== policy.chainId) {
        bad("compromisso declara outra rede");
        continue;
      }
      if (c.issuerId !== query.issuerId || c.registryEnvironment !== query.registryEnvironment) {
        bad("compromisso de outro emissor ou ambiente");
        continue;
      }
      if (c.delegationHash.toLowerCase() !== dHash.toLowerCase()) {
        bad("compromisso não vinculado a esta delegação");
        continue;
      }
      const rc = await agree(rpcs, (r) => r.receipt(h as Hex), `o recibo ${h.slice(0, 10)}…`);
      if (!rc || tx.blockNumber === null) continue; // ainda não incluída: tratada como pendente desconhecida
      if (rc.status !== "success") {
        bad("transação revertida");
        continue;
      }
      byNonce.set(tx.nonce, { hash: tx.hash, nonce: tx.nonce, blockNumber: rc.blockNumber, commitment: c });
    }

    // 7. Completude do histórico confirmado e encadeamento.
    const first = Number(d.firstNonce);
    const missing: number[] = [];
    for (let n = first; n < confirmedCount; n++) if (!byNonce.has(n) && !anomalies.has(n)) missing.push(n);
    if (missing.length > 0) reasons.push(`histórico incompleto: ${missing.length} transação(ões) da carteira sem conferência (nonces ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? "…" : ""})`);
    if (anomalies.size > 0) reasons.push("a carteira dedicada tem transações que não são ancoragens válidas");
    const ordered = [...byNonce.values()].sort((a, b) => a.nonce - b.nonce);
    let chainOk = true;
    for (let i = 1; i < ordered.length; i++) {
      const prev = ordered[i - 1] as Entry;
      const cur = ordered[i] as Entry;
      if (cur.nonce !== prev.nonce + 1) continue; // lacuna já registrada acima
      if (cur.commitment.registryVersion <= prev.commitment.registryVersion) {
        chainOk = false;
        reasons.push(`encadeamento violado: versão ${cur.commitment.registryVersion} ancorada depois da ${prev.commitment.registryVersion}`);
      } else if (cur.commitment.prevManifestHash.toLowerCase() !== prev.commitment.manifestHash.toLowerCase()) {
        chainOk = false;
        reasons.push(`encadeamento violado: a ancoragem da versão ${cur.commitment.registryVersion} não aponta para a anterior`);
      }
    }
    const complete = missing.length === 0 && anomalies.size === 0 && chainOk;

    // 8. A versão consultada.
    const mine = ordered.filter((e) => e.commitment.registryVersion === BigInt(query.registryVersion));
    const latest = ordered.reduce<bigint>((m, e) => (e.commitment.registryVersion > m ? e.commitment.registryVersion : m), -1n);
    const extra: Partial<AnchorVerification> = latest >= 0n ? { latestAnchoredVersion: Number(latest) } : {};
    let anchor: AnchorState;
    if (claimedProblem) {
      reasons.push(claimedProblem);
      anchor = "INVALIDA";
    } else if (mine.some((e) => e.commitment.manifestHash.toLowerCase() !== query.manifestHash.toLowerCase())) {
      reasons.push(`digest divergente: a versão ${query.registryVersion} foi ancorada com outro hash de manifesto`);
      anchor = "INVALIDA";
    } else {
      const m = mine[0];
      if (!m) {
        anchor = complete ? "NAO_ENCONTRADA" : "NAO_VERIFICADA";
        if (complete) reasons.push(`nenhuma ancoragem da versão ${query.registryVersion} na carteira delegada`);
      } else {
        extra.anchorTx = { hash: m.hash, nonce: m.nonce, blockNumber: m.blockNumber };
        anchor = m.blockNumber <= cut && m.nonce < confirmedCount ? "CONFIRMADA" : "AGUARDANDO_CONFIRMACOES";
        if (anchor === "AGUARDANDO_CONFIRMACOES") reasons.push("ancoragem encontrada, mas ainda sem a finalidade exigida pela política");
      }
    }

    // 9. Atualidade dentro do escopo.
    if (latest > BigInt(query.registryVersion)) {
      reasons.push(`versão ${latest} já foi ancorada: a versão ${query.registryVersion} está superada`);
      return out(anchor, "VERSAO_SUPERADA", extra);
    }
    if (anchor !== "CONFIRMADA") return out(anchor, "NAO_CONFIRMADA", extra);
    if (!complete) return out(anchor, "NAO_CONFIRMADA", extra);
    if (delegationExpired) {
      reasons.push("delegação de ancoragem expirada: versões posteriores podem ter sido ancoradas por outra carteira");
      return out(anchor, "NAO_CONFIRMADA", extra);
    }
    if (latestCount > confirmedCount) {
      reasons.push("há transações recentes da carteira ainda sem a finalidade exigida");
      return out(anchor, "NAO_CONFIRMADA", extra);
    }
    extra.scope = { chainId: policy.chainId, anchorer, checkedBlock: cut, finality: policy.finality, confirmedNonceCount: confirmedCount, providers: rpcs.map((r) => r.label) };
    return out(anchor, "CONFIRMADA_NO_ESCOPO", extra);
  } catch (e) {
    if (e instanceof RpcFailure) {
      reasons.push(e.message);
      return out("NAO_VERIFICADA", "NAO_CONFIRMADA");
    }
    throw e;
  }
}
