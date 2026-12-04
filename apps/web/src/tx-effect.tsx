/**
 * Efeito esperado de uma autorização financeira, em linguagem visual de causa e efeito:
 * DE QUEM sai → O QUE é concedido/movido → PARA QUEM → QUANDO / por quanto tempo.
 * Só apresenta o resultado real do Transaction Guard (decodificação local, nada executado).
 */
import type { TxAnalysis } from "@aegis/core";
import { Term } from "./glossary.tsx";
import { Icon, type IconName } from "./icons.tsx";

export const shortAddr = (a: string) => (/^0x[0-9a-fA-F]{40}$/.test(a) ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

interface Node {
  title: string;
  sub: string;
  icon: IconName;
  flag?: { tone: "ok" | "warn" | "bad" | "neutral"; text: string } | undefined;
}

function partyFlag(tx: TxAnalysis): Node["flag"] {
  const poisoned = tx.reasons.some((r) => /envenenamento/.test(r));
  const c = tx.counterparty;
  if (!c) return undefined;
  if (poisoned && !c.known) return { tone: "bad", text: "Imita endereço oficial" };
  if (c.known && c.status === "REVOKED") return { tone: "bad", text: "Cancelado pela empresa" };
  if (c.known) return { tone: "ok", text: "Registrado" };
  return { tone: "warn", text: "Não registrado" };
}

export function TxEffect({ tx }: { tx: TxAnalysis }) {
  const unit = tx.contract.symbol ?? "tokens";
  const amount = tx.amount?.formatted ?? "valor desconhecido";
  let from: Node = { title: "Sua carteira", sub: shortAddr(tx.sender), icon: "wallet" };
  let action: { verb: string; icon: IconName };
  let when: { tone: "bad" | "warn" | "ok" | "neutral"; text: string };
  let to: Node | null = tx.counterparty
    ? {
        title: tx.counterparty.known ? (tx.counterparty.label ?? "Registrado") : tx.counterparty.role === "spender" ? "Quem poderá gastar" : "Quem recebe",
        sub: shortAddr(tx.counterparty.address),
        icon: tx.counterparty.role === "spender" ? "key" : "wallet",
        flag: partyFlag(tx),
      }
    : null;

  switch (tx.operation) {
    case "TRANSFERENCIA_IMEDIATA":
      action = { verb: `Envia ${amount}`, icon: "arrow" };
      when = { tone: "bad", text: "Agora · normalmente irreversível" };
      break;
    case "CONCESSAO_AUTORIZACAO":
      action = { verb: tx.amount?.unlimited ? `Permite gastar TODO o seu ${unit}` : `Permite gastar até ${amount}`, icon: "key" };
      when = { tone: tx.amount?.unlimited ? "bad" : "warn", text: "No futuro · sem nova confirmação sua" };
      break;
    case "REVOGACAO_AUTORIZACAO":
      action = { verb: `Zera a permissão de gastar ${unit}`, icon: "revoked" };
      when = { tone: "ok", text: "Não move fundos" };
      break;
    case "USO_AUTORIZACAO_EXISTENTE":
      from = { title: tx.source && tx.source.address.toLowerCase() === tx.sender.toLowerCase() ? "Sua carteira" : "Carteira de terceiro", sub: shortAddr(tx.source?.address ?? ""), icon: "wallet" };
      action = { verb: `Move ${amount} com permissão anterior`, icon: "arrow" };
      when = { tone: "warn", text: "Agora · usa autorização já concedida" };
      break;
    default:
      action = { verb: "Efeito não identificado", icon: "inconclusive" };
      when = { tone: "neutral", text: "Não assine sem confirmar" };
      to = { title: "Contrato chamado", sub: shortAddr(tx.contract.address), icon: "inconclusive", flag: { tone: tx.contract.known ? "ok" : "warn", text: tx.contract.known ? "Registrado" : "Não registrado" } };
  }

  return (
    <figure className="tx-effect" aria-label={`Efeito esperado: ${tx.summary}`}>
      <ol className="flow">
        <li className="flow-node">
          <Icon name={from.icon} size={22} />
          <span className="flow-title">{from.title}</span>
          <span className="flow-sub mono">{from.sub}</span>
        </li>
        <li className="flow-edge">
          <span className="flow-verb">
            <Icon name={action.icon} size={18} /> {action.verb}
          </span>
          <span className={`flow-when tone-${when.tone}`}>{when.text}</span>
        </li>
        {to && (
          <li className="flow-node">
            <Icon name={to.icon} size={22} />
            <span className="flow-title">{to.title}</span>
            <span className="flow-sub mono">{to.sub}</span>
            {to.flag && <span className={`flow-flag tone-${to.flag.tone}`}>{to.flag.text}</span>}
          </li>
        )}
      </ol>
      <figcaption>{tx.effect}</figcaption>
      <AuthorizationFacts tx={tx} />
    </figure>
  );
}

/** Efeito imediato × efeito futuro, por operação decodificada (approve NÃO é movimentação imediata). */
export function effectsByTime(tx: TxAnalysis): { now: string; later: string } {
  const unit = tx.contract.symbol ?? "tokens";
  switch (tx.operation) {
    case "TRANSFERENCIA_IMEDIATA":
      return { now: `${tx.amount?.formatted ?? "O valor"} sai da sua carteira ao confirmar.`, later: "Nenhuma permissão nova é criada; a transferência normalmente não pode ser desfeita." };
    case "CONCESSAO_AUTORIZACAO":
      return {
        now: "Nenhum token sai agora: approve registra uma permissão, não uma transferência.",
        later: tx.amount?.unlimited ? `Quem recebe a permissão poderá transferir todo o seu ${unit}, a qualquer momento, sem nova confirmação sua, até você revogar.` : `Quem recebe a permissão poderá transferir até ${tx.amount?.formatted ?? "o limite"}, sem nova confirmação sua, até usar ou você revogar.`,
      };
    case "REVOGACAO_AUTORIZACAO":
      return { now: "Nenhum token se move.", later: "A permissão anterior desse endereço passa a ser zero." };
    case "USO_AUTORIZACAO_EXISTENTE":
      return { now: `${tx.amount?.formatted ?? "O valor"} é movido usando uma permissão concedida antes.`, later: "A permissão restante diminui no valor usado." };
    default:
      return { now: "Não identificado: a função não foi reconhecida.", later: "Não identificado. Não assine sem confirmar pelo canal oficial." };
  }
}

function AuthorizationFacts({ tx }: { tx: TxAnalysis }) {
  const t = effectsByTime(tx);
  const c = tx.counterparty;
  const role = c?.role === "spender" ? "Quem poderá gastar" : "Quem recebe";
  return (
    <>
      <dl className="auth-facts">
        <div>
          <dt>Quem autoriza</dt>
          <dd>
            Sua carteira <span className="mono">{shortAddr(tx.sender)}</span>
          </dd>
        </div>
        {c && (
          <div>
            <dt>{c.role === "spender" ? <Term k="spender">{role}</Term> : role}</dt>
            <dd>
              {c.known ? (c.label ?? "Endereço registrado") : "Endereço não registrado"} <span className="mono">{shortAddr(c.address)}</span>
            </dd>
          </div>
        )}
        <div>
          <dt>
            <Term k="token">Token</Term> e ação
          </dt>
          <dd>
            {tx.contract.symbol ?? "token desconhecido"} {tx.contract.known ? "(registrado)" : "(não registrado)"} · {tx.functionName ?? "função desconhecida"}
          </dd>
        </div>
        {tx.amount && (
          <div>
            <dt>Limite ou valor</dt>
            <dd>{tx.amount.unlimited ? "Ilimitado (2^256-1): todo o saldo, inclusive o que entrar depois" : tx.amount.formatted}</dd>
          </div>
        )}
        <div>
          <dt>Efeito imediato</dt>
          <dd>{t.now}</dd>
        </div>
        <div>
          <dt>Efeito futuro</dt>
          <dd>{t.later}</dd>
        </div>
      </dl>
      <details className="raw-facts">
        <summary>Dados brutos: endereços completos, seletor e valor em unidades</summary>
        <dl className="kv">
          <dt>Sua carteira</dt>
          <dd className="mono break">{tx.sender}</dd>
          {c && (
            <>
              <dt>{role}</dt>
              <dd className="mono break">{c.address}</dd>
            </>
          )}
          <dt>Contrato chamado</dt>
          <dd className="mono break">{tx.contract.address}</dd>
          <dt>Função</dt>
          <dd>
            {tx.functionName ?? "desconhecida"} <span className="mono">{tx.selector}</span>
          </dd>
          {tx.amount && (
            <>
              <dt>Valor em unidades brutas</dt>
              <dd className="mono break">{tx.amount.raw}</dd>
            </>
          )}
        </dl>
      </details>
    </>
  );
}
