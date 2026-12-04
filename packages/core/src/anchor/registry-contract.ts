/**
 * Verificação de atualidade pelo contrato próprio AegisTrustRegistry (D13).
 *
 * Complementa o Trust Core: só é chamada DEPOIS de o registro ter sido autenticado e validado localmente
 * (assinatura EIP-712 da raiz fixada, expiração, rollback local). Autenticidade, validade e atualidade
 * continuam dimensões separadas.
 *
 * Privacidade: ao RPC só vão leituras públicas do contrato (eth_chainId, eth_blockNumber, eth_getCode e
 * eth_call das funções de consulta com o NÚMERO da versão). Nenhuma mensagem, PDF, endereço do investidor ou
 * outro dado de entrada é transmitido.
 * Sem rede, o resultado é "atualidade não confirmada" e o restante da verificação continua funcionando.
 */
import { type Address, createPublicClient, decodeFunctionResult, encodeFunctionData, getAddress, type Hex, http, keccak256, type PublicClient } from "viem";
import { agree, RpcFailure, type FinalityPolicy } from "./verify-anchor.ts";

export const REGISTRY_FRESHNESS_LABEL = "Atualidade consultada no contrato AegisTrustRegistry: vale para a rede, o bloco e a política informados; não é frescor absoluto." as const;

export const TRUST_REGISTRY_VIEW_ABI = [
  { type: "function", name: "currentVersion", stateMutability: "view", inputs: [], outputs: [{ type: "uint64" }] },
  { type: "function", name: "currentDigest", stateMutability: "view", inputs: [], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "institution", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  {
    type: "function",
    name: "recordOf",
    stateMutability: "view",
    inputs: [{ name: "version", type: "uint64" }],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "manifestHash", type: "bytes32" },
          { name: "issuedAt", type: "uint64" },
          { name: "expiresAt", type: "uint64" },
          { name: "blockNumber", type: "uint64" },
          { name: "timestamp", type: "uint64" },
        ],
      },
    ],
  },
] as const;

/** Leitura mínima. Implementada por `viemRegistryRpc` ou por transporte de teste. */
export interface RegistryRpc {
  label: string;
  chainId(): Promise<number>;
  blockNumber(tag: "latest" | "finalized"): Promise<bigint>;
  code(address: Address, block: bigint): Promise<Hex>;
  call(to: Address, data: Hex, block: bigint): Promise<Hex>;
}

export interface RegistryContractPolicy {
  chainId: bigint;
  address: Address;
  /** keccak-256 do código implantado, fixado na distribuição junto com o endereço. */
  runtimeCodeHash: Hex;
  /** Raiz de confiança fixada (TrustedConfig.registryAuthority): precisa ser a `institution` do contrato. */
  institution: Address;
  finality: FinalityPolicy;
}

/** Resultado do Trust Core já verificado localmente (pré-condição; nunca inferido do contrato). */
export interface VerifiedRegistry {
  registryVersion: number;
  manifestHash: Hex;
}

export type RegistryAnchorState = "CONFIRMADA" | "AGUARDANDO_FINALIDADE" | "NAO_ENCONTRADA" | "DIGEST_DIVERGENTE" | "CONTRATO_INESPERADO" | "NAO_VERIFICADA";
export type RegistryFreshnessState = "VERSAO_CORRENTE_OBSERVADA" | "VERSAO_SUPERADA" | "NAO_CONFIRMADA";
export type RegistryFailure = "RPC_INDISPONIVEL" | "REDE_INCORRETA" | "PROVEDORES_DIVERGENTES";

export interface RegistryFreshnessResult {
  label: typeof REGISTRY_FRESHNESS_LABEL;
  /** Sempre "VALIDO": esta função só é chamada com registro autenticado e válido pelo Trust Core. */
  signedRegistry: "VALIDO";
  anchor: RegistryAnchorState;
  freshness: RegistryFreshnessState;
  failure?: RegistryFailure;
  reasons: string[];
  observed?: { chainId: bigint; contract: Address; block: bigint; finality: FinalityPolicy; currentVersion: number; currentDigest: Hex; providers: string[] };
}

const call = async <T>(r: RegistryRpc, to: Address, fn: string, args: readonly unknown[], block: bigint): Promise<T> => {
  const data = encodeFunctionData({ abi: TRUST_REGISTRY_VIEW_ABI, functionName: fn as never, args: args as never });
  const out = await r.call(to, data, block);
  return decodeFunctionResult({ abi: TRUST_REGISTRY_VIEW_ABI, functionName: fn as never, data: out }) as T;
};

export async function verifyRegistryFreshness(reg: VerifiedRegistry, policy: RegistryContractPolicy, rpcs: RegistryRpc[]): Promise<RegistryFreshnessResult> {
  const reasons: string[] = [];
  const out = (anchor: RegistryAnchorState, freshness: RegistryFreshnessState, extra: Partial<RegistryFreshnessResult> = {}): RegistryFreshnessResult => ({
    label: REGISTRY_FRESHNESS_LABEL,
    signedRegistry: "VALIDO",
    anchor,
    freshness,
    reasons,
    ...extra,
  });
  if (rpcs.length === 0) {
    reasons.push("nenhum provedor RPC configurado (modo offline)");
    return out("NAO_VERIFICADA", "NAO_CONFIRMADA", { failure: "RPC_INDISPONIVEL" });
  }
  try {
    const net = await agree(rpcs, (r) => r.chainId(), "a rede");
    if (BigInt(net) !== policy.chainId) {
      reasons.push(`rede consultada (${net}) diferente da rede do contrato (${policy.chainId})`);
      return out("NAO_VERIFICADA", "NAO_CONFIRMADA", { failure: "REDE_INCORRETA" });
    }
    const head = await agree(rpcs, (r) => r.blockNumber("latest"), "o bloco atual");
    const cut = policy.finality.mode === "finalized" ? await agree(rpcs, (r) => r.blockNumber("finalized"), "o bloco finalizado") : head - BigInt(Math.max(1, policy.finality.confirmations) - 1);
    if (cut < 0n) {
      reasons.push("nenhum bloco atende à política de finalidade");
      return out("NAO_VERIFICADA", "NAO_CONFIRMADA");
    }
    const code = await agree(rpcs, (r) => r.code(policy.address, cut), "o código do contrato");
    if (keccak256(code).toLowerCase() !== policy.runtimeCodeHash.toLowerCase()) {
      reasons.push("o código no endereço não é o do contrato fixado (ou ainda não existe no bloco de corte)");
      return out("CONTRATO_INESPERADO", "NAO_CONFIRMADA");
    }
    const institution = await agree(rpcs, (r) => call<Address>(r, policy.address, "institution", [], cut), "a autoridade institucional");
    if (getAddress(institution) !== getAddress(policy.institution)) {
      reasons.push("a autoridade institucional do contrato não é a raiz de confiança fixada");
      return out("CONTRATO_INESPERADO", "NAO_CONFIRMADA");
    }
    const currentVersion = Number(await agree(rpcs, (r) => call<bigint>(r, policy.address, "currentVersion", [], cut), "a versão corrente"));
    const currentDigest = await agree(rpcs, (r) => call<Hex>(r, policy.address, "currentDigest", [], cut), "o digest corrente");
    const rec = await agree(rpcs, (r) => call<{ manifestHash: Hex; blockNumber: bigint }>(r, policy.address, "recordOf", [BigInt(reg.registryVersion)], cut), "o registro da versão");
    const observed = { chainId: policy.chainId, contract: getAddress(policy.address), block: cut, finality: policy.finality, currentVersion, currentDigest, providers: rpcs.map((r) => r.label) };

    let anchor: RegistryAnchorState;
    if (/^0x0{64}$/i.test(rec.manifestHash)) {
      // Pode existir acima do bloco de corte (ainda sem finalidade).
      const recHead = await agree(rpcs, (r) => call<{ manifestHash: Hex }>(r, policy.address, "recordOf", [BigInt(reg.registryVersion)], head), "o registro no topo");
      anchor = /^0x0{64}$/i.test(recHead.manifestHash) ? "NAO_ENCONTRADA" : recHead.manifestHash.toLowerCase() === reg.manifestHash.toLowerCase() ? "AGUARDANDO_FINALIDADE" : "DIGEST_DIVERGENTE";
    } else {
      anchor = rec.manifestHash.toLowerCase() === reg.manifestHash.toLowerCase() ? "CONFIRMADA" : "DIGEST_DIVERGENTE";
    }
    if (anchor === "DIGEST_DIVERGENTE") reasons.push(`a versão ${reg.registryVersion} foi ancorada com outro digest`);
    if (anchor === "NAO_ENCONTRADA") reasons.push(`a versão ${reg.registryVersion} não está ancorada no contrato`);
    if (anchor === "AGUARDANDO_FINALIDADE") reasons.push("ancoragem presente, mas ainda sem a finalidade exigida");

    if (currentVersion > reg.registryVersion) {
      reasons.push(`a versão corrente no contrato é ${currentVersion}: a versão ${reg.registryVersion} está superada`);
      return out(anchor, "VERSAO_SUPERADA", { observed });
    }
    if (anchor === "CONFIRMADA" && currentVersion === reg.registryVersion && currentDigest.toLowerCase() === reg.manifestHash.toLowerCase()) {
      return out(anchor, "VERSAO_CORRENTE_OBSERVADA", { observed });
    }
    return out(anchor, "NAO_CONFIRMADA", { observed });
  } catch (e) {
    if (e instanceof RpcFailure) {
      reasons.push(e.message);
      return out("NAO_VERIFICADA", "NAO_CONFIRMADA", { failure: /divergem/.test(e.message) ? "PROVEDORES_DIVERGENTES" : "RPC_INDISPONIVEL" });
    }
    reasons.push("resposta do contrato não decodificável");
    return out("NAO_VERIFICADA", "NAO_CONFIRMADA");
  }
}

/** Adaptador sobre um cliente viem já criado (não abre conexão por conta própria). */
export function viemRegistryRpc(client: PublicClient, label: string): RegistryRpc {
  return {
    label,
    chainId: () => client.getChainId(),
    blockNumber: async (tag) => (tag === "latest" ? client.getBlockNumber({ cacheTime: 0 }) : (await client.getBlock({ blockTag: "finalized" })).number),
    code: async (address, block) => (await client.getCode({ address, blockNumber: block })) ?? "0x",
    call: async (to, data, block) => (await client.call({ to, data, blockNumber: block })).data ?? "0x",
  };
}

/** Transporte HTTP de leitura para um provedor aprovado (usado pela consulta opcional da interface). */
export function httpRegistryRpc(url: string, label: string): RegistryRpc {
  return viemRegistryRpc(createPublicClient({ transport: http(url, { retryCount: 1, timeout: 10_000 }) }) as never, label);
}
