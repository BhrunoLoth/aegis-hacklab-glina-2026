/**
 * EP-04B — Cadeia SIMULADA em memória com interface EIP-1193 (para `custom()` do viem).
 * NÃO é uma rede, NÃO é um nó e NÃO envia nada: serve apenas de fixture para os testes e para o script
 * local de publicação. As transações são assinadas localmente com chaves efêmeras e "mineradas" aqui.
 * Toda saída produzida com ela deve ser rotulada como simulada.
 */
import { type Address, type Hex, keccak256, numberToHex, type PrivateKeyAccount, parseTransaction, recoverTransactionAddress, toHex } from "viem";

export const SIMULATED_LABEL = "SIMULADO — cadeia em memória; nenhuma transação real" as const;

interface MinedTx {
  raw: Hex;
  hash: Hex;
  from: Address;
  blockNumber: bigint;
  index: number;
  reverted: boolean;
}

interface Block {
  number: bigint;
  hash: Hex;
  parentHash: Hex;
  timestamp: bigint;
  txs: MinedTx[];
}

export interface SimChainOptions {
  chainId: number;
  /** Quantos blocos o "finalizado" fica atrás do topo. */
  finalizedLag?: number;
}

export class SimChain {
  readonly chainId: number;
  finalizedLag: number;
  blocks: Block[] = [];
  /** Falha simulada de disponibilidade do RPC. */
  down = false;
  /** Manipulações para simular um provedor mentiroso (testes). */
  lie: { from?: Address; omitTx?: Hex; nonceOffset?: number } = {};

  constructor(opts: SimChainOptions) {
    this.chainId = opts.chainId;
    this.finalizedLag = opts.finalizedLag ?? 2;
    this.blocks.push({ number: 0n, hash: keccak256(toHex("genesis")), parentHash: `0x${"0".repeat(64)}`, timestamp: 1_800_000_000n, txs: [] });
  }

  get head(): bigint {
    return (this.blocks.at(-1) as Block).number;
  }

  mine(txs: MinedTx[] = []): Block {
    const parent = this.blocks.at(-1) as Block;
    const number = parent.number + 1n;
    const hash = keccak256(toHex(`block-${number}-${txs.map((t) => t.hash).join("")}`));
    const block: Block = { number, hash, parentHash: parent.hash, timestamp: parent.timestamp + 12n, txs: txs.map((t, i) => ({ ...t, blockNumber: number, index: i })) };
    this.blocks.push(block);
    return block;
  }

  mineEmpty(n: number): void {
    for (let i = 0; i < n; i++) this.mine();
  }

  nonceOf(address: Address, upTo: bigint = this.head): number {
    let n = 0;
    for (const b of this.blocks) if (b.number <= upTo) for (const t of b.txs) if (t.from.toLowerCase() === address.toLowerCase()) n++;
    return n;
  }

  /** Assina localmente (chave efêmera) e inclui num novo bloco. Retorna o hash. */
  async send(account: PrivateKeyAccount, tx: { to: Address | null; data: Hex; value?: bigint; chainId?: number; nonce?: number; reverted?: boolean }): Promise<Hex> {
    const raw = await account.signTransaction({
      type: "eip1559",
      chainId: tx.chainId ?? this.chainId,
      nonce: tx.nonce ?? this.nonceOf(account.address),
      to: tx.to ?? undefined,
      value: tx.value ?? 0n,
      data: tx.data,
      gas: 60_000n,
      maxFeePerGas: 2_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
    });
    const hash = keccak256(raw);
    const from = await recoverTransactionAddress({ serializedTransaction: raw as never });
    this.mine([{ raw, hash, from, blockNumber: 0n, index: 0, reverted: tx.reverted ?? false }]);
    return hash;
  }

  private find(hash: Hex): MinedTx | undefined {
    if (this.lie.omitTx && this.lie.omitTx.toLowerCase() === hash.toLowerCase()) return undefined;
    for (const b of this.blocks) for (const t of b.txs) if (t.hash.toLowerCase() === hash.toLowerCase()) return t;
    return undefined;
  }

  private blockAt(tag: unknown): Block | undefined {
    if (tag === "latest" || tag === "pending" || tag === undefined) return this.blocks.at(-1);
    if (tag === "finalized" || tag === "safe") {
      const n = this.head - BigInt(this.finalizedLag);
      return this.blocks[Number(n < 0n ? 0n : n)];
    }
    if (tag === "earliest") return this.blocks[0];
    return this.blocks[Number(BigInt(tag as string))];
  }

  private rpcTx(t: MinedTx) {
    const p = parseTransaction(t.raw as never) as { chainId: number; nonce: number; to?: Address; value?: bigint; data?: Hex; gas: bigint; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint; r: Hex; s: Hex; yParity: number };
    const block = this.blocks[Number(t.blockNumber)] as Block;
    return {
      hash: t.hash,
      from: this.lie.from ?? t.from,
      to: p.to ?? null,
      nonce: numberToHex(p.nonce),
      value: numberToHex(p.value ?? 0n),
      input: p.data ?? "0x",
      chainId: numberToHex(p.chainId),
      type: "0x2",
      gas: numberToHex(p.gas),
      gasPrice: numberToHex(p.maxFeePerGas),
      maxFeePerGas: numberToHex(p.maxFeePerGas),
      maxPriorityFeePerGas: numberToHex(p.maxPriorityFeePerGas),
      accessList: [],
      r: p.r,
      s: p.s,
      v: numberToHex(p.yParity),
      yParity: numberToHex(p.yParity),
      blockNumber: numberToHex(t.blockNumber),
      blockHash: block.hash,
      transactionIndex: numberToHex(t.index),
    };
  }

  /** Interface EIP-1193 (subconjunto de leitura). */
  request = async ({ method, params }: { method: string; params?: unknown[] }): Promise<unknown> => {
    if (this.down) throw new Error("RPC simulado indisponível");
    const ps = (params ?? []) as unknown[];
    switch (method) {
      case "eth_chainId":
        return numberToHex(this.chainId);
      case "eth_blockNumber":
        return numberToHex(this.head);
      case "eth_getBlockByNumber": {
        const b = this.blockAt(ps[0]);
        if (!b) return null;
        return {
          number: numberToHex(b.number),
          hash: b.hash,
          parentHash: b.parentHash,
          timestamp: numberToHex(b.timestamp),
          nonce: "0x0000000000000000",
          difficulty: "0x0",
          totalDifficulty: "0x0",
          gasLimit: numberToHex(30_000_000n),
          gasUsed: "0x0",
          baseFeePerGas: numberToHex(1_000_000_000n),
          miner: `0x${"0".repeat(40)}`,
          extraData: "0x",
          logsBloom: `0x${"0".repeat(512)}`,
          sha3Uncles: `0x${"0".repeat(64)}`,
          stateRoot: `0x${"0".repeat(64)}`,
          receiptsRoot: `0x${"0".repeat(64)}`,
          transactionsRoot: `0x${"0".repeat(64)}`,
          size: "0x0",
          uncles: [],
          transactions: ps[1] ? b.txs.map((t) => this.rpcTx(t)) : b.txs.map((t) => t.hash),
        };
      }
      case "eth_getTransactionCount": {
        const b = this.blockAt(ps[1]);
        return numberToHex(this.nonceOf(ps[0] as Address, b ? b.number : this.head) + (this.lie.nonceOffset ?? 0));
      }
      case "eth_getTransactionByHash": {
        const t = this.find(ps[0] as Hex);
        return t ? this.rpcTx(t) : null;
      }
      case "eth_getTransactionReceipt": {
        const t = this.find(ps[0] as Hex);
        if (!t) return null;
        const block = this.blocks[Number(t.blockNumber)] as Block;
        return {
          transactionHash: t.hash,
          transactionIndex: numberToHex(t.index),
          blockHash: block.hash,
          blockNumber: numberToHex(t.blockNumber),
          from: t.from,
          to: this.rpcTx(t).to,
          cumulativeGasUsed: numberToHex(21_000n),
          gasUsed: numberToHex(21_000n),
          effectiveGasPrice: numberToHex(1_500_000_000n),
          contractAddress: null,
          logs: [],
          logsBloom: `0x${"0".repeat(512)}`,
          status: t.reverted ? "0x0" : "0x1",
          type: "0x2",
        };
      }
      default:
        throw new Error(`método não suportado pela cadeia simulada: ${method}`);
    }
  };
}
