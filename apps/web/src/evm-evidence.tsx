/**
 * Camadas 3–5 do Transaction Guard: execução EVM no laboratório, evidência registrada e limites.
 * A demonstração pública NÃO executa EVM (o motor é ferramenta local e não é distribuído): ela exibe o
 * REGISTRO de uma execução local anterior (dist/evidence/evm-observations.json, gerado no build a partir de
 * evidence/ep04-evm/observations.json). Nada aqui é apresentado como execução ao vivo.
 */
import { formatUnitsPtBr, MAX_UINT256, type TxAnalysis } from "@aegis/core";
import { useEffect, useState } from "react";
import { fmtDate } from "./evidence.ts";
import { Icon } from "./icons.tsx";
import { shortAddr } from "./tx-effect.tsx";

interface EvmCase {
  id: string;
  title: string;
  call: Record<string, string>;
  setup: string[];
  receipt: { txHash: string; status: "success" | "reverted"; blockNumber: string; gasUsed: string; revertError: string | null };
  before: { balances: Record<string, string>; allowances: Record<string, string> };
  after: { balances: Record<string, string>; allowances: Record<string, string> };
  model: { status: string };
  agrees: boolean;
  divergences: string[];
}
export interface EvmObservations {
  schema: "aegis.evm-observations/v1";
  label: string;
  commit: string;
  timestamp: string;
  engine: { runtime: string; hardhat: string; edr: string; chainId: number };
  compiler: { longVersion: string };
  contract: { name: string; runtimeBytecodeKeccak256: string; runtimeMatchesArtifact: boolean };
  cases: EvmCase[];
  summary: { cases: number; agreements: number; divergences: string[] };
  limitations: string[];
}

let cache: Promise<EvmObservations> | null = null;
export function useEvmObservations() {
  const [data, setData] = useState<EvmObservations | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    cache ??= fetch("./evidence/evm-observations.json", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<EvmObservations>) : Promise.reject(new Error(String(r.status)))));
    cache
      .then((j) => alive && setData(j))
      .catch(() => {
        cache = null;
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

/** Casos registrados relevantes para a operação decodificada (principal primeiro). */
export function casesFor(tx: TxAnalysis): string[] {
  const amount = (() => {
    try {
      return BigInt(tx.params.amount ?? "x");
    } catch {
      return null;
    }
  })();
  switch (tx.functionName) {
    case "approve":
      if (amount === MAX_UINT256) return ["C08", "C11", "C09"];
      if (amount === 0n) return ["C09"];
      return ["C06", "C07", "C12"];
    case "transfer":
      return ["C01", "C02"];
    case "transferFrom":
      return ["C12", "C11", "C13"];
    default:
      return [];
  }
}

const SYM = "aBRL-REF";
const fmt = (raw: string) => {
  const v = BigInt(raw);
  return v === MAX_UINT256 ? "ilimitada (2^256-1)" : `${formatUnitsPtBr(v, 6)} ${SYM}`;
};

function CaseTable({ c }: { c: EvmCase }) {
  const rows = [
    ...Object.keys(c.before.balances).map((k) => ({ k: `Saldo de ${k}`, b: c.before.balances[k] as string, a: c.after.balances[k] as string })),
    ...Object.keys(c.before.allowances).map((k) => ({ k: `Permissão ${k.replace("→", " → ")}`, b: c.before.allowances[k] as string, a: c.after.allowances[k] as string })),
  ];
  return (
    <div className="evm-case" data-case={c.id}>
      <p className="evm-case-title">
        <strong>{c.id}</strong> {c.title}
        {c.setup.length > 0 && <span className="meta"> (preparação: {c.setup.join("; ")})</span>}
      </p>
      <div className="table-wrap">
        <table>
          <caption>
            {c.receipt.status === "success" ? "Transação confirmada no laboratório" : `Transação revertida no laboratório (${c.receipt.revertError ?? "sem motivo"}): nada mudou`}
          </caption>
          <thead>
            <tr>
              <th scope="col">Item (conta de teste)</th>
              <th scope="col">Antes</th>
              <th scope="col">Depois (observado)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <th scope="row">{r.k}</th>
                <td>{fmt(r.b)}</td>
                <td>{fmt(r.a)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="meta">
        <Icon name={c.agrees ? "check" : "alert"} size={14} /> {c.agrees ? `O modelo semântico (camada 2) previu o mesmo resultado (${c.model.status}).` : `Divergência com o modelo: ${c.divergences.join("; ")}`} Recibo: bloco{" "}
        {c.receipt.blockNumber}, gás {c.receipt.gasUsed}, transação <span className="mono">{shortAddr(c.receipt.txHash)}</span>.
      </p>
    </div>
  );
}

export function EvmEvidence({ tx }: { tx: TxAnalysis }) {
  const { data, error } = useEvmObservations();
  const ids = casesFor(tx);
  return (
    <section className="evm-evidence" aria-labelledby="evm-title">
      <h4 id="evm-title">
        <Icon name="hash" size={16} /> Camadas 3 a 5 · Execução EVM do token de referência
      </h4>
      <p className="model-label">
        <Icon name="inconclusive" size={14} /> Camada 3 · Execução ao vivo: <strong>não disponível nesta demonstração</strong>. O motor EVM é ferramenta local de testes e não é
        distribuído com a aplicação.
      </p>
      {error && <p className="meta">Evidência registrada indisponível neste ambiente.</p>}
      {!data && !error && <p className="meta">Carregando evidência registrada…</p>}
      {data && ids.length === 0 && <p>Camada 4 · Não há execução registrada para esta operação: o efeito permanece não comprovado.</p>}
      {data && ids.length > 0 && (
        <>
          <p className="evm-badge">
            <Icon name="file" size={14} /> Camada 4 · Evidência registrada de execução local anterior ({fmtDate(data.timestamp)}) — não é execução ao vivo
          </p>
          {ids.map((id) => {
            const c = data.cases.find((x) => x.id === id);
            return c ? <CaseTable key={id} c={c} /> : null;
          })}
          <p className="meta">
            {data.engine.runtime}; Hardhat {data.engine.hardhat}, EDR {data.engine.edr}, rede local {data.engine.chainId}; solc {data.compiler.longVersion}; código implantado{" "}
            <span className="mono">{data.contract.runtimeBytecodeKeccak256.slice(0, 18)}…</span> {data.contract.runtimeMatchesArtifact ? "(confere com o artefato compilado)" : "(NÃO confere com o artefato)"};{" "}
            {data.summary.agreements}/{data.summary.cases} casos concordam com o modelo; commit {data.commit.slice(0, 7)}.
          </p>
        </>
      )}
      <details className="tech" open>
        <summary>Camada 5 · Limites deste resultado</summary>
        <ul className="limits">
          <li>
            O registro mostra o token de referência AEGIS ({SYM}, código próprio), não o contrato desta solicitação (<span className="mono">{shortAddr(tx.contract.address)}</span>): ele não
            comprova como esse contrato se comporta.
          </li>
          <li>Contas e saldos são fictícios, numa rede local simulada. Não é o estado atual de nenhuma blockchain pública.</li>
          {data?.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
