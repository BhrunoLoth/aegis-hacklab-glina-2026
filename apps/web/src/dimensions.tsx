/**
 * Seletor das quatro dimensões + inspetor unificado (Quiet Intelligence, nível 2).
 * Padrão de abas do WAI-ARIA: setas, Home e End movem o foco e selecionam; o foco nunca se perde.
 * Só APRESENTA o resultado real do núcleo (facesOf): nenhuma pontuação agregada, nenhuma contagem inventada.
 * Os trechos destacados no inspetor da dimensão 3 são as evidências que as próprias regras devolveram,
 * localizadas no texto que a pessoa colou (React monta os nós: nada de HTML a partir da entrada).
 */
import type { AssessInput, Indicator, Synthesis } from "@aegis/core";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { type Face, hadText } from "./assessment-view.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { Term } from "./glossary.tsx";
import { presentReason, STATE_UI } from "./result-view.tsx";

const TONE_ICON: Record<Face["tone"], IconName> = { ok: "check", clear: "shield", warn: "alert", time: "stale", bad: "revoked", neutral: "inconclusive", none: "none" };
/** Severidade em TEXTO (o significado nunca depende só da cor). */
export const TONE_TEXT: Record<Face["tone"], string> = {
  bad: "Crítico",
  warn: "Atenção",
  time: "Ressalva",
  neutral: "Indeterminado",
  clear: "Informativo",
  ok: "Confere",
  none: "Sem dado",
};
const RANK: Record<Face["tone"], number> = { bad: 6, warn: 5, time: 4, neutral: 3, clear: 2, ok: 1, none: 0 };

/** A dimensão mais grave abre selecionada (empate: a primeira, na ordem 1→4). */
export function defaultFace(faces: Face[]): number {
  let best = 0;
  faces.forEach((f, i) => {
    if (RANK[f.tone] > RANK[(faces[best] as Face).tone]) best = i;
  });
  return best;
}

const SEV_TEXT: Record<string, string> = { alta: "Sinal forte", media: "Sinal de atenção", baixa: "Sinal fraco", informativa: "Informativo" };

/** Trecho literal que a regra encontrou: “…trecho…” → trecho. Outras evidências (link, remetente) não são destacadas. */
export function quotedFragment(evidence: string): string | null {
  const m = /^“…([\s\S]+)…”$/.exec(evidence);
  return m?.[1] ? m[1] : null;
}

/** Divide o texto em partes, marcando cada trecho encontrado pelas regras (sem regex montada a partir da entrada). */
export function highlight(text: string, fragments: string[]): ReactNode[] {
  const lower = text.toLowerCase();
  const ranges: Array<[number, number]> = [];
  for (const f of fragments) {
    const needle = f.toLowerCase();
    if (!needle.trim()) continue;
    let at = lower.indexOf(needle);
    while (at >= 0) {
      ranges.push([at, at + needle.length]);
      at = lower.indexOf(needle, at + needle.length);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  const out: ReactNode[] = [];
  let pos = 0;
  merged.forEach(([a, b], i) => {
    if (a > pos) out.push(text.slice(pos, a));
    out.push(<mark key={`m${i}`}>{text.slice(a, b)}</mark>);
    pos = b;
  });
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}

function textOf(input?: AssessInput): string {
  if (!input) return "";
  if (input.kind === "message") return input.text;
  if (input.kind === "code_message") return input.text;
  if (input.kind === "wallet" || input.kind === "tx") return input.contextText ?? "";
  return "";
}

function SocialInspector({ s, input }: { s: Synthesis; input?: AssessInput | undefined }) {
  const ind = s.indicators.filter((i: Indicator) => i.severity !== "informativa");
  const text = textOf(input);
  const fragments = ind.map((i) => quotedFragment(i.evidence)).filter((x): x is string => Boolean(x));
  return (
    <>
      {text && fragments.length > 0 && (
        <figure className="se-text">
          <figcaption>Texto recebido, com os trechos que as regras apontaram</figcaption>
          <p>{highlight(text.length > 1200 ? `${text.slice(0, 1200)}…` : text, fragments)}</p>
        </figure>
      )}
      {ind.length > 0 ? (
        <ul className="inspector-list">
          {ind.map((i) => (
            <li key={`${i.ruleId}-${i.evidence}`} className={`sev-${i.severity}`}>
              <p className="inspector-sev">{SEV_TEXT[i.severity] ?? i.severity}</p>
              <p>
                <strong>{i.explanation}</strong>
              </p>
              <p className="meta">{i.guidance}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="meta">{hadText(input) ? "As regras não encontraram sinais. Isso não prova que a comunicação seja segura." : "Nenhum texto recebido: esta dimensão não foi avaliada (o que é diferente de “sem sinais”)."}</p>
      )}
    </>
  );
}

function ProvenanceInspector({ s }: { s: Synthesis }) {
  const links = s.linkVerifications ?? [];
  const v = s.verification;
  return (
    <>
      {v && v.reasons.length > 0 && (
        <ul className="inspector-list plain">
          {v.reasons.slice(0, 3).map((r) => (
            <li key={r}>{presentReason(r)}</li>
          ))}
        </ul>
      )}
      {links.length > 0 && (
        <ul className="inspector-list plain">
          {links.map((l) => (
            <li key={l.canonical ?? l.checkedAt}>
              <Icon name={STATE_UI[l.state].icon} size={16} /> <span className="mono break">{l.canonical ?? "link inválido"}</span> · {STATE_UI[l.state].label}
            </li>
          ))}
        </ul>
      )}
      {s.tx && (
        <p className="meta">
          Contrato chamado: <span className="mono break">{s.tx.contract.address}</span>
        </p>
      )}
    </>
  );
}

function FinancialInspector({ s }: { s: Synthesis }) {
  if (!s.tx) return <p className="meta">Nenhuma transação foi analisada nesta consulta.</p>;
  return (
    <ul className="inspector-list plain">
      {s.tx.reasons.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}

export function DimensionSelector({ faces, s, input }: { faces: Face[]; s: Synthesis; input?: AssessInput | undefined }) {
  const [sel, setSel] = useState(() => defaultFace(faces));
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const face = faces[sel] as Face;
  const move = (i: number) => {
    const n = (i + faces.length) % faces.length;
    setSel(n);
    refs.current[n]?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const k = e.key;
    if (k === "ArrowRight" || k === "ArrowDown") move(sel + 1);
    else if (k === "ArrowLeft" || k === "ArrowUp") move(sel - 1);
    else if (k === "Home") move(0);
    else if (k === "End") move(faces.length - 1);
    else return;
    e.preventDefault();
  };
  return (
    <section className="faces dims" aria-labelledby="faces-title">
      <h3 id="faces-title" className="faces-title">
        <span className="aegis-mark" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        Quatro dimensões de segurança. Nenhuma compensa a outra.
      </h3>
      <div className="dim-tabs" role="tablist" aria-label="Dimensões da análise">
        {faces.map((f, i) => (
          <button
            key={f.n}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`dim-tab-${f.n}`}
            aria-selected={i === sel}
            aria-controls="dim-panel"
            tabIndex={i === sel ? 0 : -1}
            className={`dim-tab face tone-${f.tone}${i === sel ? " is-on" : ""}`}
            data-face={f.n}
            data-tone={f.tone}
            onClick={() => setSel(i)}
            onKeyDown={onKey}
          >
            <span className="face-name">
              <span className="face-n">{f.n}</span> {f.title}
            </span>
            <span className="face-status">
              <Icon name={TONE_ICON[f.tone]} size={18} /> <span>{f.status}</span>
            </span>
            <span className="dim-sev">
              <span className="dim-dot" aria-hidden="true" /> {TONE_TEXT[f.tone]}
            </span>
          </button>
        ))}
      </div>
      <div className={`dim-panel tone-${face.tone}`} role="tabpanel" id="dim-panel" aria-labelledby={`dim-tab-${face.n}`} tabIndex={0}>
        <p className="dim-panel-head">
          <Icon name={face.icon} size={18} /> <strong>{face.title}</strong> · <span className="dim-sev">{TONE_TEXT[face.tone]}</span> · {face.status}
          <span className="dim-hint" aria-hidden="true">
            Dimensão {face.n} de 4 · use ← →
          </span>
        </p>
        <p>{face.detail}</p>
        {face.rows && (
          <ul className="face-rows">
            {face.rows.map((r) => (
              <li key={r.text} className={`tone-${r.tone}`}>
                <Icon name={r.icon} size={16} /> {r.text}
              </li>
            ))}
          </ul>
        )}
        <p className="dim-terms">
          Em linguagem simples:{" "}
          {face.n === 1 && (
            <>
              <Term k="procedencia" /> · <Term k="revogacao-registro" />
            </>
          )}
          {face.n === 2 && (
            <>
              <Term k="atualidade" /> · <Term k="sepolia" />
            </>
          )}
          {face.n === 3 && <Term k="engenharia-social" />}
          {face.n === 4 && (
            <>
              <Term k="approve" /> · <Term k="spender" /> · <Term k="revogacao-permissao" />
            </>
          )}
        </p>
        {face.n === 1 && <ProvenanceInspector s={s} />}
        {face.n === 2 && <p className="meta">Assinatura válida mostra que o registro é íntegro e veio da autoridade; atualidade é outra pergunta: se ainda é a versão corrente. A consulta à rede é opcional e aparece abaixo, em “Atualidade do registro”.</p>}
        {face.n === 3 && <SocialInspector s={s} input={input} />}
        {face.n === 4 && <FinancialInspector s={s} />}
      </div>
    </section>
  );
}
