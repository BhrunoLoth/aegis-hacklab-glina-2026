/**
 * EP-04A — Modelo semântico do ERC-20 (NÃO é execução EVM).
 *
 * Calcula o efeito esperado de uma chamada ERC-20 sobre um estado FICTÍCIO de saldos e permissões,
 * segundo um token de REFERÊNCIA com pressupostos explícitos (abaixo). Contratos reais podem se
 * comportar de forma diferente (taxas, bloqueios, hooks, upgrades, retorno sem revert etc.); por isso o
 * resultado nunca é apresentado como execução nem generalizado para qualquer contrato.
 * Fora das regras congeladas: não altera a classificação de risco do Transaction Guard.
 */
import { MAX_UINT256, type TxAnalysis } from "./erc20.ts";
import { ADDRESS_RE } from "./lookalike.ts";

export const EFFECTS_MODEL_LABEL = "Modelo semântico do ERC-20 — não constitui execução EVM.";

/** Pressupostos do token de referência (comportamento usual de implementações abertas do padrão). */
export const REFERENCE_TOKEN_ASSUMPTIONS = [
  "transfer move o valor do remetente ao destinatário se houver saldo; caso contrário a chamada é rejeitada e nada muda.",
  "approve SUBSTITUI a permissão anterior pelo novo valor (não soma); approve(0) zera a permissão.",
  "transferFrom exige permissão do dono para o remetente da chamada e saldo do dono; consome a permissão usada.",
  "Permissão igual ao máximo de 256 bits (2^256-1) é tratada como ilimitada e NÃO diminui com o uso.",
  "Destinatário e spender não podem ser o endereço zero; valores fora de 0..2^256-1 são inválidos.",
  "Sem taxas, bloqueios, listas de restrição, hooks, eventos externos ou atualização do contrato.",
] as const;

const ZERO = `0x${"0".repeat(40)}`;
const key = (a: string) => a.toLowerCase();
const allowanceKey = (owner: string, spender: string) => `${key(owner)}:${key(spender)}`;

export interface TokenState {
  /** Saldos por endereço (minúsculas), em unidades inteiras do token. */
  balances: Record<string, bigint>;
  /** Permissões por "dono:spender" (minúsculas). */
  allowances: Record<string, bigint>;
}

export type EffectCall =
  | { functionName: "transfer"; sender: string; to: string; amount: bigint }
  | { functionName: "approve"; sender: string; spender: string; amount: bigint }
  | { functionName: "transferFrom"; sender: string; from: string; to: string; amount: bigint };

export type EffectStatus = "APLICADO" | "REJEITADO" | "INVALIDO" | "NAO_MODELADO";

export interface BalanceDelta {
  address: string;
  before: bigint;
  after: bigint;
}
export interface AllowanceDelta {
  owner: string;
  spender: string;
  before: bigint;
  after: bigint;
  unlimitedAfter: boolean;
}

export interface EffectResult {
  label: typeof EFFECTS_MODEL_LABEL;
  status: EffectStatus;
  functionName: EffectCall["functionName"] | null;
  before: TokenState;
  after: TokenState;
  balances: BalanceDelta[];
  allowances: AllowanceDelta[];
  /** Quem passa a poder gastar (approve) ou quem gastou permissão (transferFrom). */
  authorized?: string;
  immediate: string;
  future: string;
  reasons: string[];
  limitations: string[];
}

export function emptyState(): TokenState {
  return { balances: {}, allowances: {} };
}

export function cloneState(s: TokenState): TokenState {
  return { balances: { ...s.balances }, allowances: { ...s.allowances } };
}

const bal = (s: TokenState, a: string) => s.balances[key(a)] ?? 0n;
const alw = (s: TokenState, o: string, sp: string) => s.allowances[allowanceKey(o, sp)] ?? 0n;

const LIMITS = [
  "Estado inicial fictício; não reflete saldos ou permissões reais.",
  "Token de referência: contratos reais podem divergir (taxas, bloqueios, hooks, atualização, retorno sem erro).",
];

function result(base: Omit<EffectResult, "label" | "limitations">): EffectResult {
  return { label: EFFECTS_MODEL_LABEL, limitations: LIMITS, ...base };
}

function deltas(before: TokenState, after: TokenState, addresses: string[], pairs: Array<[string, string]>) {
  const balances = [...new Set(addresses.map(key))].map((a) => ({ address: a, before: bal(before, a), after: bal(after, a) }));
  const allowances = pairs.map(([o, sp]) => ({ owner: key(o), spender: key(sp), before: alw(before, o, sp), after: alw(after, o, sp), unlimitedAfter: alw(after, o, sp) === MAX_UINT256 }));
  return { balances, allowances };
}

function invalid(call: EffectCall | null, state: TokenState, reasons: string[]): EffectResult {
  return result({
    status: "INVALIDO",
    functionName: call?.functionName ?? null,
    before: cloneState(state),
    after: cloneState(state),
    balances: [],
    allowances: [],
    immediate: "Nenhum efeito: a chamada é inválida para o modelo.",
    future: "Nenhum.",
    reasons,
  });
}

/** Aplica uma chamada ao estado fictício. O estado de entrada nunca é alterado (imutável). */
export function simulateErc20(state: TokenState, call: EffectCall): EffectResult {
  const errors: string[] = [];
  const addrs = call.functionName === "transferFrom" ? [call.sender, call.from, call.to] : call.functionName === "transfer" ? [call.sender, call.to] : [call.sender, call.spender];
  for (const a of addrs) if (typeof a !== "string" || !ADDRESS_RE.test(a)) errors.push(`Endereço inválido: ${String(a)}.`);
  if (typeof call.amount !== "bigint" || call.amount < 0n || call.amount > MAX_UINT256) errors.push("Valor fora do intervalo 0..2^256-1.");
  if (errors.length > 0) return invalid(call, state, errors);

  const before = cloneState(state);
  const after = cloneState(state);

  if (call.functionName === "transfer") {
    if (key(call.to) === ZERO) return invalid(call, state, ["Destinatário é o endereço zero."]);
    const b = bal(before, call.sender);
    const d = deltas(before, before, [call.sender, call.to], []);
    if (b < call.amount) {
      return result({ status: "REJEITADO", functionName: "transfer", before, after: cloneState(state), ...d, immediate: "Rejeitada: saldo insuficiente. Nada muda.", future: "Nenhum.", reasons: ["Saldo do remetente menor que o valor."] });
    }
    after.balances[key(call.sender)] = b - call.amount;
    after.balances[key(call.to)] = bal(after, call.to) + call.amount;
    return result({
      status: "APLICADO",
      functionName: "transfer",
      before,
      after,
      ...deltas(before, after, [call.sender, call.to], []),
      immediate: "Os tokens saem da carteira do remetente agora.",
      future: "Nenhuma permissão é criada; a transferência normalmente não pode ser desfeita.",
      reasons: [],
    });
  }

  if (call.functionName === "approve") {
    if (key(call.spender) === ZERO) return invalid(call, state, ["Spender é o endereço zero."]);
    after.allowances[allowanceKey(call.sender, call.spender)] = call.amount;
    const d = deltas(before, after, [call.sender], [[call.sender, call.spender]]);
    const unlimited = call.amount === MAX_UINT256;
    return result({
      status: "APLICADO",
      functionName: "approve",
      before,
      after,
      ...d,
      authorized: key(call.spender),
      immediate: "Nenhum token se move agora.",
      future:
        call.amount === 0n
          ? "A permissão deste endereço passa a ser zero: ele deixa de poder gastar seus tokens."
          : unlimited
            ? "Este endereço poderá mover TODO o seu saldo deste token, agora e no futuro, sem nova assinatura, até você revogar."
            : "Este endereço poderá mover até o valor autorizado, sem nova assinatura, até usar ou você revogar.",
      reasons: [],
    });
  }

  // transferFrom
  if (key(call.to) === ZERO) return invalid(call, state, ["Destinatário é o endereço zero."]);
  const allowance = alw(before, call.from, call.sender);
  const ownerBal = bal(before, call.from);
  const d0 = deltas(before, before, [call.from, call.to], [[call.from, call.sender]]);
  if (allowance < call.amount) {
    return result({ status: "REJEITADO", functionName: "transferFrom", before, after: cloneState(state), ...d0, authorized: key(call.sender), immediate: "Rejeitada: permissão insuficiente. Nada muda.", future: "Nenhum.", reasons: ["Permissão do dono para o remetente menor que o valor."] });
  }
  if (ownerBal < call.amount) {
    return result({ status: "REJEITADO", functionName: "transferFrom", before, after: cloneState(state), ...d0, authorized: key(call.sender), immediate: "Rejeitada: saldo insuficiente do dono. Nada muda.", future: "Nenhum.", reasons: ["Saldo do dono menor que o valor."] });
  }
  after.balances[key(call.from)] = ownerBal - call.amount;
  after.balances[key(call.to)] = bal(after, call.to) + call.amount;
  if (allowance !== MAX_UINT256) after.allowances[allowanceKey(call.from, call.sender)] = allowance - call.amount;
  return result({
    status: "APLICADO",
    functionName: "transferFrom",
    before,
    after,
    ...deltas(before, after, [call.from, call.to], [[call.from, call.sender]]),
    authorized: key(call.sender),
    immediate: "Os tokens saem da carteira do dono agora, usando uma permissão concedida antes.",
    future: allowance === MAX_UINT256 ? "A permissão ilimitada continua valendo: novos débitos são possíveis sem nova assinatura." : "A permissão restante diminui pelo valor usado.",
    reasons: [],
  });
}

/**
 * Converte a decodificação do Transaction Guard numa chamada do modelo. Operações não decodificadas
 * (INDETERMINADO) ou contratos desconhecidos não são modelados: o desconhecido não vira efeito inventado.
 */
export function effectsFromAnalysis(tx: TxAnalysis, state: TokenState): EffectResult {
  const p = tx.params;
  const notModeled = (why: string): EffectResult =>
    result({ status: "NAO_MODELADO", functionName: null, before: cloneState(state), after: cloneState(state), balances: [], allowances: [], immediate: "Efeito não modelado.", future: "Desconhecido: não assine sem confirmar.", reasons: [why] });
  if (tx.risk === "INDETERMINADO" || !tx.functionName) return notModeled("Operação não identificada com segurança pelo Transaction Guard.");
  if (!tx.contract.known) return notModeled("Contrato fora do registro: o comportamento do token de referência não pode ser presumido.");
  const amount = (() => {
    try {
      return BigInt(p.amount ?? "x");
    } catch {
      return -1n;
    }
  })();
  switch (tx.functionName) {
    case "transfer":
      return simulateErc20(state, { functionName: "transfer", sender: tx.sender, to: p.to ?? "", amount });
    case "approve":
      return simulateErc20(state, { functionName: "approve", sender: tx.sender, spender: p.spender ?? "", amount });
    case "transferFrom":
      return simulateErc20(state, { functionName: "transferFrom", sender: tx.sender, from: p.from ?? "", to: p.to ?? "", amount });
  }
}
