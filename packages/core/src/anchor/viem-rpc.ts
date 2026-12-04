/**
 * EP-04B — Adaptador de leitura sobre um cliente viem. Não cria conexão: quem chama decide o transporte.
 * Nesta etapa ele é exercitado apenas com `custom()` sobre uma cadeia SIMULADA (sem rede).
 * Uma conexão real (http/websocket para um provedor público) exige aprovação da política de conexão externa.
 */
import type { Address, Hex, PublicClient } from "viem";
import type { AnchorRpc, RpcTx } from "./verify-anchor.ts";

type ViemTx = Awaited<ReturnType<PublicClient["getTransaction"]>>;

function toRpcTx(t: ViemTx): RpcTx {
  const x = t as ViemTx & { maxFeePerGas?: bigint; maxPriorityFeePerGas?: bigint; accessList?: RpcTx["accessList"]; yParity?: number };
  return {
    hash: t.hash,
    from: t.from,
    to: t.to ?? null,
    nonce: t.nonce,
    value: t.value,
    input: t.input,
    chainId: t.chainId,
    type: t.type,
    gas: t.gas,
    maxFeePerGas: x.maxFeePerGas,
    maxPriorityFeePerGas: x.maxPriorityFeePerGas,
    accessList: x.accessList,
    r: t.r,
    s: t.s,
    yParity: x.yParity,
    blockNumber: t.blockNumber,
  };
}

const notFound = (e: unknown) => e instanceof Error && /not be found|could not be found|NotFound/i.test(`${e.name} ${e.message}`);

export function viemAnchorRpc(client: PublicClient, label: string): AnchorRpc {
  return {
    label,
    chainId: () => client.getChainId(),
    blockNumber: async (tag) => (tag === "latest" ? client.getBlockNumber({ cacheTime: 0 }) : (await client.getBlock({ blockTag: "finalized" })).number),
    transactionCount: (address: Address, block) =>
      block === "latest" ? client.getTransactionCount({ address, blockTag: "latest" }) : client.getTransactionCount({ address, blockNumber: block }),
    transaction: async (hash: Hex) => {
      try {
        return toRpcTx(await client.getTransaction({ hash }));
      } catch (e) {
        if (notFound(e)) return null;
        throw e;
      }
    },
    receipt: async (hash: Hex) => {
      try {
        const r = await client.getTransactionReceipt({ hash });
        return { status: r.status, blockNumber: r.blockNumber };
      } catch (e) {
        if (notFound(e)) return null;
        throw e;
      }
    },
    blockTransactionsFrom: async (block, from) => {
      const b = await client.getBlock({ blockNumber: block, includeTransactions: true });
      return b.transactions.filter((t) => t.from.toLowerCase() === from.toLowerCase()).map((t) => t.hash);
    },
  };
}
