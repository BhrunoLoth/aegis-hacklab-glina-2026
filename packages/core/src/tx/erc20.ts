/**
 * Transaction Guard (D04): decodificação de chamadas ERC-20 fictícias e classificação de risco.
 * - Somente decodifica: NÃO executa, NÃO simula EVM e NÃO transmite nada.
 * - Metadados (símbolo, decimais, carteiras e spenders conhecidos) vêm EXCLUSIVAMENTE do
 *   registro assinado e já verificado; nada declarado pela entrada é tratado como confiável.
 * - Reconhecer um seletor não comprova o comportamento de um contrato desconhecido.
 * - Desconhecido, ambíguo ou inválido nunca recebe risco baixo.
 * rules-v1.1: envenenamento de endereço no destinatário/spender (S1) e transferFrom para o
 *   próprio remetente (S2). Regras documentadas em docs/transaction-guard/REGRAS.md.
 */
import { getAddress, isAddress } from "viem";
import type { Manifest, SpenderEntry, TokenEntry, WalletEntry } from "../trust/schema.ts";
import { isLookalikeAddress } from "./lookalike.ts";

export type TxRisk = "BAIXO" | "ATENCAO" | "PERIGO" | "INDETERMINADO";
export type TxOperation =
  | "TRANSFERENCIA_IMEDIATA"
  | "CONCESSAO_AUTORIZACAO"
  | "REVOGACAO_AUTORIZACAO"
  | "USO_AUTORIZACAO_EXISTENTE"
  | "INDETERMINADA";

export interface TxInput {
  chainId: number;
  /** Quem assina e envia a transação. */
  from: string;
  /** Contrato chamado. */
  to: string;
  /** Valor nativo (wei) em decimal. */
  value: string;
  /** Calldata hexadecimal. */
  data: string;
}

export interface TxParty {
  address: string;
  known: boolean;
  label?: string;
  status?: "ACTIVE" | "REVOKED";
}

export interface TxAnalysis {
  risk: TxRisk;
  operation: TxOperation;
  network: { chainId: number; name: string };
  contract: TxParty & { symbol?: string; tokenName?: string; decimals?: number };
  functionName: "transfer" | "approve" | "transferFrom" | null;
  selector: string;
  params: Record<string, string>;
  sender: string;
  counterparty?: TxParty & { role: "destinatario" | "spender" };
  source?: TxParty;
  amount?: { raw: string; formatted: string; unit: string; unlimited: boolean };
  permission?: "CONCEDIDA" | "REVOGADA" | "UTILIZADA";
  effect: string;
  summary: string;
  reasons: string[];
  guidance: string;
}

export const MAX_CALLDATA_BYTES = 4 + 32 * 8;
export const MAX_UINT256 = 2n ** 256n - 1n;
/** A partir deste valor a permissão é tratada como ilimitada (convenção de mercado: 2^255). */
export const UNLIMITED_THRESHOLD = 2n ** 255n;

export const NETWORK_NAMES: Record<number, string> = {
  1: "Ethereum (rede principal)",
  11155111: "Sepolia (rede de teste)",
  17000: "Holesky (rede de teste)",
  137: "Polygon",
  31337: "Rede local de desenvolvimento",
};

const SELECTORS = {
  "0xa9059cbb": { name: "transfer", words: 2 },
  "0x095ea7b3": { name: "approve", words: 2 },
  "0x23b872dd": { name: "transferFrom", words: 3 },
} as const;

/** Formata unidades mínimas em pt-BR (separador de milhar ".", decimal ","), mínimo 2 casas. */
export function formatUnitsPtBr(raw: bigint, decimals: number): string {
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const base = 10n ** BigInt(decimals);
  const int = (abs / base).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  let frac = decimals > 0 ? (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "") : "";
  if (frac.length < 2) frac = frac.padEnd(2, "0");
  return `${neg ? "-" : ""}${int},${frac}`;
}

interface Trusted {
  tokens: TokenEntry[];
  spenders: SpenderEntry[];
  wallets: WalletEntry[];
}

export function trustedMetadata(manifest: Manifest): Trusted {
  return {
    tokens: manifest.entries.filter((e): e is TokenEntry => e.kind === "token" && e.status === "ACTIVE"),
    spenders: manifest.entries.filter((e): e is SpenderEntry => e.kind === "spender"),
    wallets: manifest.entries.filter((e): e is WalletEntry => e.kind === "wallet"),
  };
}

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function baseResult(input: TxInput, selector: string): Omit<TxAnalysis, "risk" | "operation" | "effect" | "summary" | "reasons" | "guidance"> {
  return {
    network: { chainId: input.chainId, name: NETWORK_NAMES[input.chainId] ?? `rede ${input.chainId} (não catalogada)` },
    contract: { address: input.to, known: false },
    functionName: null,
    selector,
    params: {},
    sender: input.from,
  };
}

const INDET_GUIDANCE =
  "Não assine. Sem identificar com segurança o que esta transação faz, o risco não pode ser avaliado. Confirme com a empresa por um canal oficial conhecido.";

function indeterminate(input: TxInput, selector: string, reasons: string[], extra: Partial<TxAnalysis> = {}): TxAnalysis {
  return {
    ...baseResult(input, selector),
    risk: "INDETERMINADO",
    operation: "INDETERMINADA",
    effect: "Efeito não determinado.",
    summary: "Não foi possível identificar com segurança o que esta transação faz.",
    reasons,
    guidance: INDET_GUIDANCE,
    ...extra,
  };
}

/** Decodifica e classifica uma transação contra metadados confiáveis (registro verificado). */
export function analyzeErc20(input: TxInput, trusted: Trusted): TxAnalysis {
  const data = typeof input.data === "string" ? input.data : "";
  const selector = /^0x[0-9a-fA-F]{8}/.test(data) ? data.slice(0, 10).toLowerCase() : "(ausente)";

  // ---- validação de formato (falha → INDETERMINADO, nunca baixo) ----
  const formatErrors: string[] = [];
  if (!Number.isSafeInteger(input.chainId) || input.chainId <= 0) formatErrors.push("Rede (chainId) inválida.");
  for (const [k, v] of [["remetente", input.from], ["contrato", input.to]] as const) {
    if (typeof v !== "string" || !isAddress(v, { strict: false })) formatErrors.push(`Endereço do ${k} inválido.`);
    else if (/[a-f]/.test(v.slice(2)) && /[A-F]/.test(v.slice(2)) && !isAddress(v, { strict: true })) {
      formatErrors.push(`Endereço do ${k} com checksum EIP-55 inválido.`);
    }
  }
  if (typeof input.value !== "string" || !/^[0-9]{1,78}$/.test(input.value)) formatErrors.push("Valor nativo inválido.");
  if (data.length > 2 + MAX_CALLDATA_BYTES * 2) formatErrors.push(`Dados da transação acima de ${MAX_CALLDATA_BYTES} bytes.`);
  else if (!/^0x([0-9a-fA-F]{2})*$/.test(data)) formatErrors.push("Dados da transação não são hexadecimais válidos.");
  else if (data.length < 10) formatErrors.push("Dados sem seletor de função (4 bytes).");
  if (formatErrors.length > 0) return indeterminate(input, selector, formatErrors);

  const base = baseResult(input, selector);
  const nativeValue = BigInt(input.value);

  // ---- contrato: precisa ser token registrado NA MESMA rede ----
  const token = trusted.tokens.find((t) => eq(t.address, input.to) && t.chainId === input.chainId);
  const otherChain = trusted.tokens.find((t) => eq(t.address, input.to) && t.chainId !== input.chainId);
  const spec = SELECTORS[selector as keyof typeof SELECTORS];

  if (!spec) {
    return indeterminate(input, selector, [
      `Função com seletor ${selector} não reconhecida (fora do escopo ERC-20 suportado: transfer, approve, transferFrom).`,
      token ? `O contrato é o token registrado ${token.symbol}, mas a função é desconhecida.` : "O contrato não consta no registro autenticado.",
    ], { contract: token ? { address: input.to, known: true, symbol: token.symbol, tokenName: token.name, decimals: token.decimals } : base.contract });
  }

  // ---- decodificação estrita dos parâmetros ----
  const body = data.slice(10);
  if (body.length !== spec.words * 64) {
    return indeterminate(input, selector, [`Parâmetros inválidos para ${spec.name}: esperados ${spec.words} campos de 32 bytes.`]);
  }
  const words = Array.from({ length: spec.words }, (_, i) => body.slice(i * 64, (i + 1) * 64));
  const asAddress = (w: string) => (/^0{24}[0-9a-fA-F]{40}$/.test(w) ? getAddress(`0x${w.slice(24)}`) : null);
  const asUint = (w: string) => BigInt(`0x${w}`);

  let target: string | null;
  let owner: string | null = null;
  let amountRaw: bigint;
  if (spec.name === "transferFrom") {
    owner = asAddress(words[0] as string);
    target = asAddress(words[1] as string);
    amountRaw = asUint(words[2] as string);
  } else {
    target = asAddress(words[0] as string);
    amountRaw = asUint(words[1] as string);
  }
  if (!target || (spec.name === "transferFrom" && !owner)) {
    return indeterminate(input, selector, ["Parâmetro de endereço malformado (bytes superiores não nulos)."]);
  }

  const params: Record<string, string> =
    spec.name === "transferFrom"
      ? { from: owner as string, to: target, amount: amountRaw.toString() }
      : spec.name === "approve"
        ? { spender: target, amount: amountRaw.toString() }
        : { to: target, amount: amountRaw.toString() };

  if (!token) {
    return indeterminate(
      input,
      selector,
      [
        otherChain
          ? `O endereço corresponde ao token ${otherChain.symbol} registrado em outra rede (chainId ${otherChain.chainId}), não na rede ${input.chainId}.`
          : "O contrato chamado não consta no registro autenticado de tokens.",
        `O seletor coincide com ${spec.name} do padrão ERC-20, mas isso não comprova o comportamento de um contrato desconhecido.`,
        "Símbolo e casas decimais não podem ser confirmados; o valor exibido seria apenas o número bruto.",
      ],
      { functionName: spec.name, params },
    );
  }

  const unit = token.symbol;
  const unlimited = amountRaw >= UNLIMITED_THRESHOLD;
  const formatted = unlimited
    ? amountRaw === MAX_UINT256
      ? "ilimitado (2^256-1)"
      : "praticamente ilimitado"
    : `${formatUnitsPtBr(amountRaw, token.decimals)} ${unit}`;
  const amount = { raw: amountRaw.toString(), formatted, unit, unlimited };
  const contract = { address: getAddress(input.to), known: true, symbol: token.symbol, tokenName: token.name, decimals: token.decimals, label: token.label };
  const reasons: string[] = [
    `Token ${token.symbol} (${token.name}) identificado pelo registro autenticado na rede ${base.network.name}.`,
  ];
  if (nativeValue > 0n) reasons.push(`A transação também envia ${input.value} wei de moeda nativa, o que não é esperado numa chamada ERC-20.`);

  const walletOf = (addr: string) => trusted.wallets.find((w) => eq(w.address, addr) && w.chainId === input.chainId);
  const spenderOf = (addr: string) => trusted.spenders.find((s) => eq(s.address, addr) && s.chainId === input.chainId);
  const nativeBump = (r: TxRisk): TxRisk => (nativeValue > 0n && r === "BAIXO" ? "ATENCAO" : r);
  /** S1: endereço não registrado que imita uma carteira ou contrato registrado (qualquer rede). */
  const lookalikeOf = (addr: string) =>
    [
      ...trusted.wallets.map((x) => ({ address: x.address, label: x.label, what: "carteira registrada" })),
      ...trusted.spenders.map((x) => ({ address: x.address, label: x.label, what: "contrato registrado" })),
    ].find((r) => isLookalikeAddress(addr, r.address));
  const lookalikeReason = (r: { address: string; label: string; what: string }) =>
    `O endereço começa e termina como a ${r.what} “${r.label}” (${r.address}), mas é DIFERENTE: padrão de envenenamento de endereço. A semelhança não prova fraude, mas não é o endereço oficial.`;

  // ---- transfer: transferência imediata ----
  if (spec.name === "transfer") {
    const w = walletOf(target);
    const party: TxParty & { role: "destinatario" } = { role: "destinatario", address: target, known: Boolean(w), ...(w ? { label: w.label, status: w.status } : {}) };
    let risk: TxRisk;
    if (w?.status === "REVOKED") {
      risk = "PERIGO";
      reasons.push(`O destinatário é uma carteira que a empresa CANCELOU (${w.revocationReason ?? "sem motivo informado"}).`);
    } else if (w) {
      risk = "BAIXO";
      reasons.push(`O destinatário é a carteira registrada “${w.label}”.`);
    } else {
      risk = "ATENCAO";
      reasons.push("O destinatário não consta no registro da empresa.");
      const look = lookalikeOf(target);
      if (look) {
        risk = "PERIGO";
        reasons.push(lookalikeReason(look));
      }
    }
    if (amountRaw === 0n) {
      risk = risk === "BAIXO" ? "ATENCAO" : risk;
      reasons.push("Transferência de valor zero: padrão usado em golpes de envenenamento de endereço.");
    }
    risk = nativeBump(risk);
    return {
      ...base,
      contract,
      risk,
      operation: "TRANSFERENCIA_IMEDIATA",
      functionName: "transfer",
      params,
      counterparty: party,
      amount,
      effect: `Move ${formatted} da sua carteira agora. Transferências em blockchain normalmente não podem ser desfeitas.`,
      summary: w && w.status === "ACTIVE"
        ? `Envia ${formatted} da sua carteira para a carteira registrada “${w.label}”.`
        : `Envia ${formatted} da sua carteira para um endereço ${w ? "cancelado pela empresa" : "não registrado"}. A transferência é imediata e normalmente irreversível.`,
      reasons,
      guidance:
        risk === "BAIXO"
          ? "Confira valor e finalidade antes de assinar. O destino registrado confirma a origem, não que a operação seja adequada para você."
          : "Não assine sem confirmar o destino por um canal oficial conhecido. Valores enviados por engano normalmente não voltam.",
    };
  }

  // ---- approve: concessão ou revogação de autorização ----
  if (spec.name === "approve") {
    const s = spenderOf(target);
    const party: TxParty & { role: "spender" } = { role: "spender", address: target, known: Boolean(s), ...(s ? { label: s.label, status: s.status } : {}) };
    if (amountRaw === 0n) {
      const risk: TxRisk = s && s.status === "ACTIVE" ? "BAIXO" : "ATENCAO";
      reasons.push(
        s ? `Remove a permissão do contrato registrado “${s.label}”.` : "Remove a permissão de um endereço que não consta no registro; confirme que é isso que você pretende.",
      );
      // Revogação não move fundos nem amplia permissão: a semelhança é informada sem elevar o risco.
      const lookRevoke = s ? undefined : lookalikeOf(target);
      if (lookRevoke) reasons.push(lookalikeReason(lookRevoke));
      return {
        ...base,
        contract,
        risk: nativeBump(risk),
        operation: "REVOGACAO_AUTORIZACAO",
        functionName: "approve",
        params,
        counterparty: party,
        amount,
        permission: "REVOGADA",
        effect: `Zera a permissão de gasto de ${unit} concedida a este endereço. Não move fundos.`,
        summary: s
          ? `Remove a permissão do contrato “${s.label}” de gastar seus ${unit}.`
          : `Remove a permissão de um endereço não registrado de gastar seus ${unit}.`,
        reasons,
        guidance: "Revogar permissões costuma reduzir risco, mas confira a rede e o contrato do token antes de assinar.",
      };
    }
    const ceiling = s ? s.allowanceCeilings[token.entryId] : undefined;
    let risk: TxRisk;
    if (unlimited) {
      risk = s && s.status === "ACTIVE" ? "ATENCAO" : "PERIGO";
      reasons.push(
        s
          ? `Permissão ilimitada para o contrato registrado “${s.label}”: mesmo conhecido, um limite ilimitado amplia o prejuízo em caso de falha ou comprometimento.`
          : "Permissão ILIMITADA para um endereço que não consta no registro: ele poderá gastar todo o seu saldo deste token, agora e no futuro.",
      );
    } else if (!s || s.status !== "ACTIVE") {
      risk = "ATENCAO";
      reasons.push(s ? "O contrato autorizado foi cancelado pela empresa." : "O endereço autorizado (spender) não consta no registro da empresa.");
      if (s?.status === "REVOKED") risk = "PERIGO";
    } else if (ceiling === undefined) {
      risk = "ATENCAO";
      reasons.push(`O contrato “${s.label}” não tem teto registrado para ${unit}.`);
    } else if (amountRaw > BigInt(ceiling)) {
      risk = "ATENCAO";
      reasons.push(`O valor excede o teto registrado para este contrato (${formatUnitsPtBr(BigInt(ceiling), token.decimals)} ${unit}).`);
    } else {
      risk = "BAIXO";
      reasons.push(`Valor finito dentro do teto registrado para o contrato “${s.label}” (${formatUnitsPtBr(BigInt(ceiling), token.decimals)} ${unit}).`);
    }
    // S1: conceder permissão a um endereço que imita uma carteira/contrato oficial.
    const lookSpender = s ? undefined : lookalikeOf(target);
    if (lookSpender) {
      risk = "PERIGO";
      reasons.push(lookalikeReason(lookSpender));
    }
    return {
      ...base,
      contract,
      risk: nativeBump(risk),
      operation: "CONCESSAO_AUTORIZACAO",
      functionName: "approve",
      params,
      counterparty: party,
      amount,
      permission: "CONCEDIDA",
      effect: `Não move fundos agora, mas permite que o endereço autorizado gaste até ${formatted} seus no futuro, sem nova confirmação.`,
      summary: unlimited
        ? `Autoriza ${s ? `o contrato “${s.label}”` : "um endereço desconhecido"} a gastar todos os seus ${unit}, agora e no futuro. Não move fundos agora, mas permite gasto posterior.`
        : `Permite que ${s ? `o contrato “${s.label}”` : "um endereço não registrado"} gaste até ${formatted} seus.`,
      reasons,
      guidance:
        risk === "BAIXO"
          ? "Autorize apenas o necessário. Você pode revogar depois com approve(0)."
          : "Não assine sem entender por que esse endereço precisa gastar seus tokens. Prefira valores limitados e revogue permissões que não usa.",
    };
  }

  // ---- transferFrom: uso de autorização existente ----
  const ownerAddr = owner as string;
  const w = walletOf(target);
  const selfOwned = eq(ownerAddr, input.from);
  const toSender = eq(target, input.from);
  const lookTarget = w ? undefined : lookalikeOf(target);
  let risk: TxRisk = "ATENCAO";
  reasons.push(
    selfOwned
      ? "A transação usa uma permissão previamente concedida para mover tokens da própria carteira do remetente."
      : "A transação move tokens de OUTRA carteira usando uma permissão concedida anteriormente.",
  );
  if (w?.status === "REVOKED") {
    risk = "PERIGO";
    reasons.push("O destino é uma carteira cancelada pela empresa.");
  } else if (lookTarget) {
    risk = "PERIGO";
    reasons.push(lookalikeReason(lookTarget));
  } else if (!w) {
    if (!selfOwned && toSender) {
      // S2: fundos de terceiro para a própria carteira do remetente. Não é seguro por si só
      // (exige permissão prévia do terceiro e pode fazer parte de golpe de "reembolso"),
      // mas não há destino desconhecido recebendo os fundos.
      reasons.push(
        "Os tokens iriam para a SUA própria carteira (o remetente), vindos de outra carteira. Isso só funciona se essa carteira autorizou você antes. Confirme o acordo com o dono dos fundos: valores recebidos assim podem ser cobrados de volta ou fazer parte de golpes de “reembolso”.",
      );
    } else {
      reasons.push("O destino não consta no registro da empresa.");
      if (!selfOwned) risk = "PERIGO";
    }
  } else {
    reasons.push(`O destino é a carteira registrada “${w.label}”.`);
  }
  return {
    ...base,
    contract,
    risk: nativeBump(risk),
    operation: "USO_AUTORIZACAO_EXISTENTE",
    functionName: "transferFrom",
    params,
    source: { address: ownerAddr, known: Boolean(walletOf(ownerAddr)) },
    counterparty: { role: "destinatario", address: target, known: Boolean(w), ...(w ? { label: w.label, status: w.status } : {}) },
    amount,
    permission: "UTILIZADA",
    effect: `Move ${formatted} da carteira ${ownerAddr} para ${target} usando uma permissão existente.`,
    summary: `Tenta mover ${formatted} ${selfOwned ? "da sua carteira" : "de outra carteira"} para ${w ? `a carteira registrada “${w.label}”` : "um endereço não registrado"} usando uma permissão prévia.`,
    reasons,
    guidance: "Confirme quem concedeu a permissão e por quê. Se não reconhece a operação, não assine e revogue permissões antigas.",
  };
}
