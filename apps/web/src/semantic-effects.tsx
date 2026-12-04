/**
 * EP-04A — Antes e depois segundo o MODELO SEMÂNTICO do ERC-20 (não é execução EVM).
 * Estado inicial fictício declarado na tela; valores calculados pelo núcleo (effectsFromAnalysis).
 */
import { EFFECTS_MODEL_LABEL, effectsFromAnalysis, formatUnitsPtBr, MAX_UINT256, REFERENCE_TOKEN_ASSUMPTIONS, type TokenState, type TxAnalysis } from "@aegis/core";
import { Icon } from "./icons.tsx";
import { shortAddr } from "./tx-effect.tsx";

/** Estado inicial FICTÍCIO usado na demonstração (explicitado na interface). */
export function fictitiousState(tx: TxAnalysis): TokenState {
  const d = BigInt(tx.contract.decimals ?? 18);
  const unit = 10n ** d;
  const s: TokenState = { balances: { [tx.sender.toLowerCase()]: 5_000n * unit }, allowances: {} };
  if (tx.functionName === "transferFrom" && tx.params.from) {
    s.balances[tx.params.from.toLowerCase()] = 5_000n * unit;
    s.allowances[`${tx.params.from.toLowerCase()}:${tx.sender.toLowerCase()}`] = 1_000n * unit;
  }
  return s;
}

export function SemanticEffects({ tx }: { tx: TxAnalysis }) {
  const decimals = tx.contract.decimals ?? 18;
  const sym = tx.contract.symbol ?? "tokens";
  const fmt = (v: bigint) => (v === MAX_UINT256 ? "ilimitada (2^256-1)" : `${formatUnitsPtBr(v, decimals)} ${sym}`);
  const who = (a: string) => (a.toLowerCase() === tx.sender.toLowerCase() ? `você (${shortAddr(a)})` : shortAddr(a));
  const r = effectsFromAnalysis(tx, fictitiousState(tx));
  return (
    <section className="semantic-effects" aria-labelledby="sem-title" data-status={r.status}>
      <h4 id="sem-title">
        <Icon name="hash" size={16} /> Camada 2 · Antes e depois (modelo)
      </h4>
      <p className="model-label">
        <Icon name="inconclusive" size={14} /> {EFFECTS_MODEL_LABEL}
      </p>
      {r.status === "NAO_MODELADO" || r.status === "INVALIDO" ? (
        <p>
          <strong>{r.immediate}</strong> {r.reasons.join(" ")} {r.future}
        </p>
      ) : (
        <>
          <p className="meta">
            Estado inicial fictício: {who(tx.sender)} com {fmt(fictitiousState(tx).balances[tx.sender.toLowerCase()] ?? 0n)}
            {tx.functionName === "transferFrom" ? "; o dono dos fundos com saldo e permissão fictícios" : ""}.
          </p>
          <div className="table-wrap">
            <table>
              <caption>{r.status === "REJEITADO" ? "Rejeitada pelo modelo: nada muda" : "Efeito calculado pelo modelo"}</caption>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Antes</th>
                  <th scope="col">Depois</th>
                </tr>
              </thead>
              <tbody>
                {r.balances.map((b) => (
                  <tr key={`b-${b.address}`}>
                    <th scope="row">Saldo de {who(b.address)}</th>
                    <td>{fmt(b.before)}</td>
                    <td>{fmt(b.after)}</td>
                  </tr>
                ))}
                {r.allowances.map((a) => (
                  <tr key={`a-${a.owner}-${a.spender}`}>
                    <th scope="row">
                      Permissão de {who(a.spender)} sobre os {sym} de {who(a.owner)}
                    </th>
                    <td>{fmt(a.before)}</td>
                    <td>{fmt(a.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="kv">
            {r.authorized && (
              <>
                <dt>Entidade autorizada</dt>
                <dd className="mono">{r.authorized}</dd>
              </>
            )}
            <dt>Consequência imediata</dt>
            <dd>{r.immediate}</dd>
            <dt>Consequência futura</dt>
            <dd>{r.future}</dd>
          </dl>
        </>
      )}
      <details className="tech">
        <summary>Pressupostos e limitações do modelo</summary>
        <ul className="limits">
          {REFERENCE_TOKEN_ASSUMPTIONS.map((a) => (
            <li key={a}>{a}</li>
          ))}
          {r.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
