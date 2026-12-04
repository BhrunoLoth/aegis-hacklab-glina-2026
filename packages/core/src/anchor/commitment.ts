/**
 * EP-04B — Formato versionado do compromisso de ancoragem (EOA + viem, sem contrato).
 *
 * Fora das regras congeladas e fora do verificador do registro: esta camada NÃO altera a raiz de
 * confiança (registryAuthority continua sendo a única chave que assina o registro). A carteira de
 * ancoragem só publica compromissos; ela é vinculada ao emissor por uma DELEGAÇÃO EIP-712 assinada pela
 * própria raiz de confiança, com rede, escopo de versões, primeiro nonce e validade explícitos.
 *
 * Calldata da transação de ancoragem (valor zero, enviada pela carteira dedicada para ela mesma):
 *   "AEGIS-ANCHOR/1" (14 bytes ASCII) ‖ abi.encode(AnchorCommitment)
 */
import {
  type Address,
  bytesToHex,
  concat,
  decodeAbiParameters,
  encodeAbiParameters,
  getAddress,
  type Hex,
  hashTypedData,
  hexToBytes,
  isAddress,
  keccak256,
  recoverTypedDataAddress,
  stringToBytes,
  stringToHex,
} from "viem";

export const ANCHOR_FORMAT = "AEGIS-ANCHOR/1" as const;
export const ANCHOR_MAGIC: Hex = stringToHex(ANCHOR_FORMAT);
/** Identificador de domínio do protocolo (separa estes compromissos de qualquer outro uso do campo data). */
export const ANCHOR_PROTOCOL_DOMAIN: Hex = keccak256(stringToBytes("AEGIS anchoring protocol v1"));
/** Tamanho máximo aceito para o calldata (limite defensivo contra entradas abusivas). */
export const ANCHOR_MAX_CALLDATA_BYTES = 1024;
export const ZERO_HASH: Hex = `0x${"0".repeat(64)}`;

const COMMITMENT_ABI = [
  { name: "protocolDomain", type: "bytes32" },
  { name: "chainId", type: "uint256" },
  { name: "registryEnvironment", type: "string" },
  { name: "issuerId", type: "string" },
  { name: "registryVersion", type: "uint64" },
  { name: "manifestHash", type: "bytes32" },
  { name: "prevManifestHash", type: "bytes32" },
  { name: "delegationHash", type: "bytes32" },
] as const;

export interface AnchorCommitment {
  protocolDomain: Hex;
  /** Rede onde a ancoragem vale (impede reaproveitar o compromisso em outra rede). */
  chainId: bigint;
  /** Ambiente do registro (ex.: "local-preview"); não confundir com a rede da ancoragem. */
  registryEnvironment: string;
  issuerId: string;
  registryVersion: bigint;
  /** keccak-256 do manifesto canônico, o mesmo conferido pelo verificador do registro. */
  manifestHash: Hex;
  /** Hash do manifesto ancorado anteriormente (encadeamento); zero na primeira ancoragem. */
  prevManifestHash: Hex;
  /** Hash EIP-712 da delegação que autoriza a carteira de ancoragem. */
  delegationHash: Hex;
}

export function encodeCommitment(c: AnchorCommitment): Hex {
  return concat([ANCHOR_MAGIC, encodeAbiParameters(COMMITMENT_ABI, [c.protocolDomain, c.chainId, c.registryEnvironment, c.issuerId, c.registryVersion, c.manifestHash, c.prevManifestHash, c.delegationHash])]);
}

export type DecodeResult = { ok: true; commitment: AnchorCommitment } | { ok: false; reason: string };

/** Decodificação estrita: prefixo exato, domínio do protocolo, codificação canônica (sem bytes extras). */
export function decodeCommitment(data: Hex): DecodeResult {
  if (typeof data !== "string" || !/^0x([0-9a-fA-F]{2})*$/.test(data)) return { ok: false, reason: "calldata não é hexadecimal" };
  const bytes = hexToBytes(data);
  if (bytes.byteLength > ANCHOR_MAX_CALLDATA_BYTES) return { ok: false, reason: "calldata acima do limite" };
  const magic = hexToBytes(ANCHOR_MAGIC);
  if (bytes.byteLength <= magic.byteLength || magic.some((b, i) => bytes[i] !== b)) return { ok: false, reason: "prefixo AEGIS-ANCHOR/1 ausente" };
  const body = bytesToHex(bytes.slice(magic.byteLength));
  let c: AnchorCommitment;
  try {
    const [protocolDomain, chainId, registryEnvironment, issuerId, registryVersion, manifestHash, prevManifestHash, delegationHash] = decodeAbiParameters(COMMITMENT_ABI, body);
    c = { protocolDomain, chainId, registryEnvironment, issuerId, registryVersion, manifestHash, prevManifestHash, delegationHash };
  } catch {
    return { ok: false, reason: "codificação ABI inválida" };
  }
  if (encodeCommitment(c).toLowerCase() !== data.toLowerCase()) return { ok: false, reason: "codificação não canônica" };
  if (c.protocolDomain.toLowerCase() !== ANCHOR_PROTOCOL_DOMAIN.toLowerCase()) return { ok: false, reason: "domínio de protocolo diferente" };
  return { ok: true, commitment: c };
}

// ---------------------------------------------------------------------------------------------
// Delegação: a raiz de confiança autoriza explicitamente a carteira de ancoragem.
// ---------------------------------------------------------------------------------------------

export const ANCHORING_DELEGATION_TYPES = {
  AnchoringDelegation: [
    { name: "issuerId", type: "string" },
    { name: "registryAuthority", type: "address" },
    { name: "anchorer", type: "address" },
    { name: "anchorChainId", type: "uint256" },
    { name: "firstNonce", type: "uint64" },
    { name: "fromVersion", type: "uint64" },
    { name: "notAfter", type: "uint64" },
  ],
} as const;

export interface AnchoringDelegation {
  issuerId: string;
  registryAuthority: Address;
  /** Carteira DEDICADA: só envia transações de ancoragem (premissa usada na descoberta por nonce). */
  anchorer: Address;
  anchorChainId: bigint;
  /** Primeiro nonce da carteira coberto pela delegação: o histórico é conferido a partir dele. */
  firstNonce: bigint;
  /** Menor versão do registro que esta carteira pode ancorar. */
  fromVersion: bigint;
  /** Validade (segundos Unix). Depois disso, novas ancoragens não são aceitas. */
  notAfter: bigint;
}

export interface SignedDelegation {
  delegation: AnchoringDelegation;
  signature: Hex;
}

export const anchoringDomain = (chainId: bigint) =>
  ({ name: "AEGIS-Anchoring", version: "1", chainId, salt: keccak256(stringToBytes("AEGIS anchoring domain v1")) }) as const;

export function delegationTypedData(d: AnchoringDelegation) {
  return { domain: anchoringDomain(d.anchorChainId), types: ANCHORING_DELEGATION_TYPES, primaryType: "AnchoringDelegation" as const, message: d };
}

export const delegationHash = (d: AnchoringDelegation): Hex => hashTypedData(delegationTypedData(d));

export interface DelegationCheck {
  ok: boolean;
  reasons: string[];
}

/**
 * A delegação só vale se foi assinada pela raiz de confiança FIXADA na distribuição (não pela que a
 * própria delegação declara), para o emissor esperado e para a rede consultada.
 */
export async function checkDelegation(sd: SignedDelegation, expected: { issuerId: string; registryAuthority: Address; chainId: bigint }): Promise<DelegationCheck> {
  const d = sd.delegation;
  const reasons: string[] = [];
  if (!isAddress(d.anchorer) || !isAddress(d.registryAuthority)) return { ok: false, reasons: ["endereço inválido na delegação"] };
  if (d.issuerId !== expected.issuerId) reasons.push("delegação de outro emissor");
  if (getAddress(d.registryAuthority) !== getAddress(expected.registryAuthority)) reasons.push("delegação declara outra raiz de confiança");
  if (d.anchorChainId !== expected.chainId) reasons.push("delegação para outra rede");
  if (getAddress(d.anchorer) === getAddress(expected.registryAuthority)) reasons.push("a raiz de confiança não pode ser a carteira de ancoragem (separação de chaves)");
  let signer: Address | null = null;
  try {
    signer = await recoverTypedDataAddress({ ...delegationTypedData(d), signature: sd.signature });
  } catch {
    reasons.push("assinatura da delegação ilegível");
  }
  if (signer && getAddress(signer) !== getAddress(expected.registryAuthority)) reasons.push("delegação não assinada pela raiz de confiança");
  return { ok: reasons.length === 0, reasons };
}

/** Requisição (não assinada) da transação de ancoragem: valor zero, da carteira dedicada para ela mesma. */
export function anchorTransactionRequest(args: {
  delegation: AnchoringDelegation;
  registryEnvironment: string;
  registryVersion: number;
  manifestHash: Hex;
  prevManifestHash?: Hex;
}): { to: Address; value: 0n; data: Hex; chainId: bigint; commitment: AnchorCommitment } {
  const commitment: AnchorCommitment = {
    protocolDomain: ANCHOR_PROTOCOL_DOMAIN,
    chainId: args.delegation.anchorChainId,
    registryEnvironment: args.registryEnvironment,
    issuerId: args.delegation.issuerId,
    registryVersion: BigInt(args.registryVersion),
    manifestHash: args.manifestHash,
    prevManifestHash: args.prevManifestHash ?? ZERO_HASH,
    delegationHash: delegationHash(args.delegation),
  };
  return { to: getAddress(args.delegation.anchorer), value: 0n, data: encodeCommitment(commitment), chainId: args.delegation.anchorChainId, commitment };
}
