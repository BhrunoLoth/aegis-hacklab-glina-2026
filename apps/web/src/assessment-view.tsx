/**
 * Resultado "Quiet Intelligence" (evolução da direção "Égide em Quatro Faces"), em três níveis:
 * 1 · decidir: recomendação → motivo → o que fazer → ressalvas → sinais fortes (sempre visíveis);
 * 2 · entender: consequência financeira (Transaction Guard), contradição, seletor das quatro dimensões
 *     com inspetor, comparação de mensagem, links e atualidade do registro;
 * 3 · investigar (recolhido): ficha da consulta, ABI, regras, hashes e limitações.
 * - OK é NEUTRO ("nada contradiz o registro"), nunca verde de aprovação.
 * - Validade criptográfica e atualidade aparecem como linhas distintas na face 2.
 * - Sem texto recebido, a face 3 diz "não analisado" (não "sem sinais").
 * Nenhuma face compensa outra. Só APRESENTA resultados reais do núcleo (@aegis/core).
 */
import { type AssessInput, type Indicator, inputFingerprint, type RegistryFreshnessResult, RULES_VERSION, type Synthesis, type SynthesisOutput, type TxAnalysis, type TxRisk, type VerificationResult } from "@aegis/core";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "./icons.tsx";
import { MessageComparison, Result, STATE_UI } from "./result-view.tsx";
import { EvmEvidence } from "./evm-evidence.tsx";
import { NetworkFreshness } from "./network-freshness.tsx";
import trustRoot from "./trust-root.json" with { type: "json" };

const trustRootAuthority = trustRoot.registryAuthority;
import { SemanticEffects } from "./semantic-effects.tsx";
import { TxEffect } from "./tx-effect.tsx";
import { DimensionSelector } from "./dimensions.tsx";
import { Term } from "./glossary.tsx";

export type Tone = "ok" | "clear" | "warn" | "time" | "bad" | "neutral" | "none";

const OUTPUT_UI: Record<SynthesisOutput, { icon: IconName; label: string; tone: Tone; text: string }> = {
  OK: { icon: "shield", label: "Nada contradiz o registro", tone: "clear", text: "Siga com atenção: isso não garante que a operação seja segura ou adequada para você." },
  ALERTA: { icon: "alert", label: "Confirme antes de agir", tone: "warn", text: "Confirme por um canal oficial que você já conhece antes de clicar, pagar, transferir ou assinar." },
  PERIGO: { icon: "revoked", label: "Não aja por esta mensagem", tone: "bad", text: "Não clique, não pague e não assine. Procure a empresa por um canal que você já conhece." },
  ABSTEM: { icon: "inconclusive", label: "Sem elementos para concluir", tone: "neutral", text: "Não há dados verificáveis suficientes. Isso não é aprovação nem acusação: confirme pelo canal oficial." },
};

export const RISK_UI: Record<TxRisk, { icon: IconName; label: string; tone: Tone }> = {
  BAIXO: { icon: "check", label: "Risco baixo", tone: "ok" },
  ATENCAO: { icon: "alert", label: "Atenção", tone: "warn" },
  PERIGO: { icon: "revoked", label: "Perigo", tone: "bad" },
  INDETERMINADO: { icon: "inconclusive", label: "Indeterminado", tone: "neutral" },
};

const TONE_ICON: Record<Tone, IconName> = { ok: "check", clear: "shield", warn: "alert", time: "stale", bad: "revoked", neutral: "inconclusive", none: "none" };
const STATE_TONE: Record<string, Tone> = { ok: "ok", warn: "warn", danger: "bad", neutral: "neutral" };
/** M-02: o registro ESTÁ ancorado na Sepolia; o que não acontece é a consulta à âncora nesta verificação local (ela é opcional). */
export const FRESHNESS_NOTE = "Atualidade não confirmada nesta verificação local: a âncora do registro na Sepolia só é consultada sob demanda (consulta opcional).";

interface FaceRow {
  icon: IconName;
  tone: Tone;
  text: string;
}
export interface Face {
  n: 1 | 2 | 3 | 4;
  title: string;
  icon: IconName;
  tone: Tone;
  status: string;
  detail: string;
  rows?: FaceRow[];
}

const visible = (s: Synthesis) => s.indicators.filter((i) => i.severity !== "informativa");
const isSocial = (i: Indicator) => i.category !== "tecnico_link" && i.category !== "tecnico_carteira";

/** Houve texto humano para analisar? (link/carteira sem contexto: não.) */
export function hadText(input?: AssessInput | undefined): boolean {
  if (!input) return true;
  switch (input.kind) {
    case "url":
      return false;
    case "wallet":
      return Boolean(input.contextText?.trim());
    case "tx":
      return Boolean(input.contextText?.trim());
    case "code_message":
      return Boolean(input.text.trim());
    case "message":
      return Boolean(input.text.trim());
  }
}

function provenanceFace(s: Synthesis): Face {
  const base = { n: 1 as const, title: "Procedência", icon: "shield" as IconName };
  if (s.tx) {
    return s.tx.contract.known
      ? { ...base, tone: "ok", status: `Contrato registrado (${s.tx.contract.symbol ?? "token"})`, detail: "O token chamado consta no registro assinado." }
      : { ...base, tone: "warn", status: "Contrato não registrado", detail: "O contrato chamado não consta no registro assinado." };
  }
  const v = s.verification;
  if (v?.notice?.messageMatch === "NOT_PROVIDED" && v.state === "RECOGNIZED") {
    // Só o código foi conferido: o conteúdo da mensagem NÃO está autenticado.
    return { ...base, tone: "clear", status: "Código encontrado no registro", detail: "O texto da mensagem não foi conferido; compare-o com o oficial." };
  }
  if (v && (v.subject !== "notice" || v.notice || v.state !== "UNRECOGNIZED")) {
    const ui = STATE_UI[v.state];
    if (v.state === "RECOGNIZED" && v.notice && s.output !== "OK") {
      // Autenticidade intacta, mas a recomendação depende de outra dimensão (sem compensação).
      return { ...base, tone: "ok", status: "Comunicado autêntico", detail: "Corresponde ao registro institucional; isso não torna segura a ação que ele pede." };
    }
    return { ...base, tone: STATE_TONE[ui.tone] ?? "neutral", status: ui.label, detail: v.title };
  }
  const links = s.linkVerifications ?? [];
  if (links.length > 0) {
    return links.every((l) => l.state === "RECOGNIZED")
      ? { ...base, tone: "neutral", status: "Links oficiais; texto não autenticado", detail: "Um link oficial não autentica o resto da mensagem." }
      : { ...base, tone: "warn", status: "Link fora do registro", detail: "Ao menos um link não confere com o registro assinado." };
  }
  return { ...base, tone: "neutral", status: "Origem não confirmada", detail: "Sem código nem link verificável." };
}

function validityFace(s: Synthesis): Face {
  const base = { n: 2 as const, title: "Validade e atualidade", icon: "stale" as IconName };
  const c = s.verification?.checks;
  const unavailable = s.tx?.reasons.some((r) => /indisponível/.test(r)) ?? false;
  const local = c ? c.freshness === "NOT_CONFIRMED_LOCAL" : Boolean(s.tx) && !unavailable;
  if (c && (c.authenticity === "INVALID" || c.validity === "EXPIRED" || c.validity === "INVALID" || c.rollback === "REGRESSION_DETECTED")) {
    return {
      ...base,
      tone: "bad",
      status: "Registro não confiável agora",
      detail: "Assinatura, validade ou versão do registro falharam.",
      rows: [
        { icon: c.authenticity === "INVALID" ? "invalid" : "check", tone: c.authenticity === "INVALID" ? "bad" : "ok", text: `Assinatura: ${c.authenticity === "INVALID" ? "falhou" : "válida"}` },
        { icon: c.validity === "WITHIN" ? "check" : "stale", tone: c.validity === "WITHIN" ? "ok" : "bad", text: `Validade: ${c.validity === "WITHIN" ? "dentro do prazo" : "fora do prazo"}` },
      ],
    };
  }
  const signed = c ? c.authenticity === "VALID" && c.validity === "WITHIN" : Boolean(s.tx) && !unavailable;
  if (!signed) {
    return { ...base, tone: s.tx || c ? "neutral" : "none", status: unavailable ? "Registro indisponível" : "Não verificado", detail: "Sem registro verificado, nada é classificado como seguro." };
  }
  return {
    ...base,
    tone: local ? "time" : "ok",
    status: local ? "Válido · atualidade não confirmada" : "Válido e atual",
    detail: local ? FRESHNESS_NOTE : "Assinatura, validade e atualidade conferidas.",
    rows: [
      { icon: "check", tone: "ok", text: "Assinatura e integridade válidas" },
      { icon: "check", tone: "ok", text: "Dentro da validade declarada" },
      local ? { icon: "stale", tone: "time", text: "Atualidade não confirmada na rede" } : { icon: "check", tone: "ok", text: "Atualidade confirmada" },
    ],
  };
}

function socialFace(s: Synthesis, input?: AssessInput | undefined): Face {
  const base = { n: 3 as const, title: "Engenharia social", icon: "pressure" as IconName };
  const ind = visible(s);
  const high = ind.filter((i) => i.severity === "alta").length;
  if (ind.length === 0) {
    return hadText(input)
      ? { ...base, tone: "none", status: "Nenhum sinal pelas regras", detail: "Ausência de sinais não prova que a comunicação seja segura." }
      : { ...base, tone: "none", status: "Não analisado", detail: "Nenhum texto recebido: sinais de manipulação não foram avaliados." };
  }
  const social = ind.filter(isSocial).length;
  const kind = social === 0 ? "imitação técnica" : "manipulação";
  return high > 0
    ? { ...base, tone: "bad", status: `${high} sinal${high > 1 ? "is" : ""} forte${high > 1 ? "s" : ""} de ${kind}`, detail: "Sinais não provam fraude, mas são típicos de golpe." }
    : { ...base, tone: "warn", status: `${ind.length} sinal${ind.length > 1 ? "is" : ""} de atenção`, detail: "Sinais não provam fraude; confira com calma." };
}

function financialFace(s: Synthesis): Face {
  const base = { n: 4 as const, title: "Autorização financeira", icon: "key" as IconName };
  if (!s.tx) return { ...base, tone: "none", status: "Não se aplica", detail: "Nenhuma transação analisada." };
  const ui = RISK_UI[s.tx.risk];
  return { ...base, tone: ui.tone, status: ui.label, detail: s.tx.summary };
}

export function facesOf(s: Synthesis, input?: AssessInput | undefined): Face[] {
  return [provenanceFace(s), validityFace(s), socialFace(s, input), financialFace(s)];
}

export function FacePanel({ faces, compact }: { faces: Face[]; compact?: boolean }) {
  return (
    <section className={`faces${compact ? " is-compact" : ""}`} aria-labelledby="faces-title">
      <h3 id="faces-title" className="faces-title">
        <span className="aegis-mark" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        Quatro dimensões de segurança. Nenhuma compensa a outra.
      </h3>
      <ol className="face-grid">
        {faces.map((f) => (
          <li key={f.n} className={`face tone-${f.tone}`} data-face={f.n} data-tone={f.tone}>
            <p className="face-name">
              <span className="face-n">{f.n}</span> {f.title}
            </p>
            <p className="face-status">
              <Icon name={TONE_ICON[f.tone]} size={18} /> <span>{f.status}</span>
            </p>
            {f.rows ? (
              <ul className="face-rows">
                {f.rows.map((r) => (
                  <li key={r.text} className={`tone-${r.tone}`}>
                    <Icon name={r.icon} size={16} /> {r.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="face-detail">{f.detail}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function IndicatorList({ items, detailed }: { items: Indicator[]; detailed?: boolean }) {
  return (
    <ul className="indicators">
      {items.map((i) => (
        <li key={`${i.ruleId}-${i.evidence}`} className={`indicator sev-${i.severity}`}>
          <p>
            <strong>{i.explanation}</strong>
          </p>
          <p className="indicator-todo">{i.guidance}</p>
          {detailed && (
            <p className="meta">
              Regra {i.ruleId} · evidência {i.evidence} · limitação: {i.limitation}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function TxDetails({ tx }: { tx: TxAnalysis }) {
  return (
    <dl className="kv">
      <dt>Rede</dt>
      <dd>{tx.network.name}</dd>
      <dt>Contrato</dt>
      <dd className="mono">
        {tx.contract.address} {tx.contract.known ? `(${tx.contract.symbol}, registrado)` : "(não registrado)"}
      </dd>
      <dt>Função</dt>
      <dd>
        {tx.functionName ?? "desconhecida"} <span className="mono">{tx.selector}</span>
      </dd>
      <dt>Remetente</dt>
      <dd className="mono">{tx.sender}</dd>
      {Object.entries(tx.params).map(([k, v]) => (
        <div key={k} className="kv-row">
          <dt>Parâmetro {k}</dt>
          <dd className="mono">{v}</dd>
        </div>
      ))}
      <dt>Por quê</dt>
      <dd>
        <ul className="reasons">
          {tx.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </dd>
    </dl>
  );
}

function mainReason(s: Synthesis): string {
  if (codeOnly(s)) return "O código existe e está válido no registro assinado, mas isso não autentica a mensagem que o acompanhou.";
  // rules-v1.2/v1.3: conteúdo autêntico com ação de risco — a explicação da síntese vem primeiro.
  const authRisk = s.reasons.find((r) => /corresponde ao registro institucional|revogação prevalece|hoje consta como cancelado/.test(r));
  if (authRisk) return authRisk;
  const high = visible(s).find((i) => i.severity === "alta");
  if (high) return high.explanation;
  if (s.tx && s.tx.risk !== "BAIXO") return s.tx.reasons[s.tx.reasons.length - 1] ?? s.tx.summary;
  if (s.tx) return s.tx.summary;
  const v = s.verification;
  if (v && (v.notice || v.subject !== "notice")) return v.reasons[0] ?? v.title;
  const medium = visible(s)[0];
  if (medium) return medium.explanation;
  return s.reasons[s.reasons.length - 1] ?? "";
}

function actionText(s: Synthesis): string {
  if (codeOnly(s)) return "Compare palavra por palavra com o texto oficial abaixo. Se for diferente, não siga a mensagem.";
  if (s.tx) return s.tx.guidance;
  const high = visible(s).find((i) => i.severity === "alta");
  if (high) return high.guidance;
  return OUTPUT_UI[s.output].text;
}

/** Código sem texto e encontrado: o escopo do resultado é só o código (não a mensagem). */
export const codeOnly = (s: Synthesis) => s.verification?.notice?.messageMatch === "NOT_PROVIDED" && s.verification.state === "RECOGNIZED" && s.output === "OK";

/** Resumo da recomendação real (mesma redação do veredito), usado pela experiência guiada. */
export function recommendationOf(s: Synthesis): { label: string; action: string; reason: string } {
  const label = codeOnly(s) ? "Código encontrado no registro" : contextualLabel(s, OUTPUT_UI[s.output].label);
  return { label, action: actionText(s), reason: mainReason(s) };
}

/** Recomendação contextual: mesma saída do núcleo, redigida para o tipo de pedido (ex.: assinatura). */
function contextualLabel(s: Synthesis, label: string): string {
  if (!s.tx) return label;
  if (s.output === "PERIGO") return "Não assine esta solicitação";
  if (s.output === "ALERTA") return "Confirme antes de assinar";
  return label;
}

/** Principal risco financeiro em linguagem simples, derivado só da decodificação real (TxAnalysis). */
export function plainRisk(tx: TxAnalysis): string {
  const sym = tx.contract.symbol ?? "token";
  const c = tx.counterparty;
  const who = c ? (c.known ? (c.label ?? "um endereço registrado") : "um endereço não registrado") : "o contrato chamado";
  const amount = tx.amount?.formatted ?? "um valor não identificado";
  switch (tx.operation) {
    case "CONCESSAO_AUTORIZACAO":
      return tx.amount?.unlimited
        ? `Autoriza ${who} a gastar todo o seu ${sym}, a qualquer momento, sem nova confirmação sua.`
        : `Autoriza ${who} a gastar até ${amount} no futuro, sem nova confirmação sua.`;
    case "TRANSFERENCIA_IMEDIATA":
      return `Envia ${amount} para ${who}; uma transferência em blockchain normalmente não pode ser desfeita.`;
    case "REVOGACAO_AUTORIZACAO":
      return `Zera a permissão de ${who} para gastar seu ${sym}; não move fundos.`;
    case "USO_AUTORIZACAO_EXISTENTE":
      return `Move ${amount} usando uma permissão concedida antes.`;
    default:
      return "Não foi possível identificar o que esta assinatura faria.";
  }
}

/** Resultado da consulta OPCIONAL de atualidade em rede, compartilhado por todo o resultado (fonte única). */
export type NetFreshness = RegistryFreshnessResult | null;

/**
 * Aplica a observação em rede à dimensão 2 (só apresentação: a recomendação do núcleo não muda).
 * Corrige a inconsistência em que a ficha mostrava a versão corrente observada enquanto o resumo da
 * dimensão e o chip do veredito continuavam dizendo "atualidade não confirmada".
 */
export function withNetwork(faces: Face[], net: NetFreshness): Face[] {
  const f2 = faces[1];
  if (!net || !f2 || (f2.tone !== "time" && f2.tone !== "ok")) return faces;
  const o = net.observed;
  const rows = (f2.rows ?? []).filter((r) => !/Atualidade/.test(r.text));
  let next: Face;
  if (net.freshness === "VERSAO_CORRENTE_OBSERVADA") {
    next = {
      ...f2,
      tone: "ok",
      status: "Válido · versão corrente observada na rede",
      detail: `Contrato na Sepolia: versão corrente ${o?.currentVersion ?? "?"} no bloco finalizado ${o?.block ?? "?"}. Vale para essa rede e esse bloco; não é frescor absoluto.`,
      rows: [...rows, { icon: "check", tone: "ok", text: `Versão corrente observada (bloco ${o?.block ?? "?"})` }],
    };
  } else if (net.freshness === "VERSAO_SUPERADA") {
    next = {
      ...f2,
      tone: "bad",
      status: "Versão superada: existe registro mais novo",
      detail: "A conclusão usou uma versão antiga do registro. Refaça a verificação com o registro atual antes de agir.",
      rows: [...rows, { icon: "revoked", tone: "bad", text: `Versão corrente na rede: ${o?.currentVersion ?? "?"}` }],
    };
  } else {
    next = { ...f2, rows: [...rows, { icon: "stale", tone: "time", text: "Consulta à rede sem confirmação: atualidade continua não confirmada" }] };
  }
  return [faces[0] as Face, next, ...faces.slice(2)];
}

export function Verdict({ s, input, net = null }: { s: Synthesis; input?: AssessInput | undefined; net?: NetFreshness }) {
  const base = OUTPUT_UI[s.output];
  const ui = codeOnly(s)
    ? { ...base, icon: "hash" as IconName, label: "Código encontrado no registro", text: "Só o código foi conferido. Compare a mensagem que você recebeu com o texto oficial abaixo antes de agir." }
    : { ...base, label: contextualLabel(s, base.label) };
  const faces = withNetwork(facesOf(s, input), net);
  const f2 = faces[1];
  const reason = mainReason(s);
  const high = visible(s).filter((i) => i.severity === "alta");
  const others = high.filter((i) => i.explanation !== reason);
  const superseded = net?.freshness === "VERSAO_SUPERADA";
  const usedVersion = s.verification?.registry?.registryVersion;
  return (
    <div className={`verdict tone-${superseded ? "bad" : ui.tone}${superseded ? " is-superseded" : ""}`} data-superseded={superseded ? "true" : undefined}>
      {superseded && (
        <div className="superseded-alert" role="alert">
          <p className="superseded-title">
            <Icon name="revoked" size={22} /> Pare: o registro usado nesta verificação foi superado
          </p>
          <p>
            A rede mostra a versão corrente {net?.observed?.currentVersion ?? "?"}, mais nova que a versão {usedVersion ?? "?"} usada aqui. Não clique, não pague e não
            assine com base neste resultado.
          </p>
          <p>
            <strong>O que fazer agora:</strong> recarregue a página para obter o registro atual e verifique de novo. Se continuar superado, confirme pelo canal oficial
            que você já conhece.
          </p>
        </div>
      )}
      <p className="eyebrow">{superseded ? `Resultado local histórico · registro versão ${usedVersion ?? "?"} (superado)` : "Recomendação de ação · não é selo de segurança"}</p>
      <h2 id="result-title" tabIndex={-1}>
        <span className="verdict-icon">
          <Icon name={ui.icon} size={26} />
        </span>
        {ui.label}
      </h2>
      <p className="verdict-reason">
        <strong>Motivo:</strong> {reason}
      </p>
      {s.tx && (
        <p className="verdict-risk">
          <strong>Risco principal:</strong> {plainRisk(s.tx)}
        </p>
      )}
      {!superseded && (
        <p className="todo">
          <span className="todo-title">O que fazer agora</span> {actionText(s)}
        </p>
      )}
      {superseded && (
        <p className="todo superseded-history">
          <span className="todo-title">Orientação original (histórica, não use)</span> {actionText(s)}
        </p>
      )}
      {high.length > 0 && (
        <section className="critical" aria-labelledby="critical-title">
          <h3 id="critical-title">
            <Icon name="alert" size={16} /> Sinais fortes encontrados ({high.length})
            {others.length === 0 && <span className="critical-note">· é o motivo acima</span>}
          </h3>
          {others.length > 0 && (
            <ul className="critical-list">
              {others.map((i) => (
                <li key={`${i.ruleId}-${i.evidence}`}>
                  <strong>{i.explanation}</strong> <span className="meta">{i.guidance}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {(f2?.tone === "time" || f2?.tone === "ok" || f2?.tone === "bad" || s.assumptions.length > 0) && (
        <ul className="limit-chips">
          {f2?.tone === "time" && (
            <li className="tone-time">
              <Icon name="stale" size={14} /> Atualidade não confirmada na rede
            </li>
          )}
          {net?.freshness === "VERSAO_CORRENTE_OBSERVADA" && (
            <li className="tone-ok">
              <Icon name="check" size={14} /> Versão corrente observada na Sepolia (bloco {String(net.observed?.block ?? "?")})
            </li>
          )}
          {s.assumptions.map((a) => (
            <li key={a}>
              <Icon name="inconclusive" size={14} /> {a}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AssessmentView({ s, input }: { s: Synthesis; input?: AssessInput | undefined }) {
  const [net, setNet] = useState<NetFreshness>(null);
  // Indicador global (cabeçalho): informa a observação em rede desta consulta; some quando o resultado muda.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("aegis:freshness", { detail: net?.freshness ?? null }));
  }, [net]);
  useEffect(() => () => void window.dispatchEvent(new CustomEvent("aegis:freshness", { detail: null })), []);
  const ind = visible(s);
  const medium = ind.filter((i) => i.severity !== "alta");
  const v = s.verification;
  const faces = withNetwork(facesOf(s, input), net);
  const contradiction = contradictionOf(s, faces);
  const reg = v?.registry;
  return (
    <section className="assessment" aria-labelledby="result-title" data-output={s.output} data-net={net?.freshness ?? "LOCAL"}>
      {/* Nível 1 · decidir: recomendação contextual, motivo, risco principal, próxima ação e sinais fortes (nunca recolhidos). */}
      <Verdict s={s} input={input} net={net} />

      {/* Nível 2 · entender: impacto financeiro, quatro dimensões, comparação, links e atualidade. */}
      {s.tx && (
        <section className={`tx-panel tone-${RISK_UI[s.tx.risk].tone}`} data-risk={s.tx.risk} aria-labelledby="tx-title">
          <h3 id="tx-title">
            <span>Impacto financeiro decodificado</span>
            <span className="risk-pill">
              <Icon name={RISK_UI[s.tx.risk].icon} size={16} /> {RISK_UI[s.tx.risk].label}
            </span>
          </h3>
          <p className="impact-sub">O que aconteceria se você assinasse · decodificado neste dispositivo; nada foi executado nem transmitido.</p>
          <TxEffect tx={s.tx} />
          {contradiction && (
            <p className="contradiction" role="note">
              <Icon name="alert" size={18} /> <span>
                <strong>Contradição detectada.</strong> {contradiction}
              </span>
            </p>
          )}
          <details className="tech layers-detail">
            <summary>Como foi analisado: cinco camadas, modelo semântico e evidência EVM registrada</summary>
            <p className="meta">4. Risco da autorização financeira: {RISK_UI[s.tx.risk].label}.</p>
            <ol className="tx-layers" aria-label="Camadas desta análise">
              <li data-layer="1">Decodificação da solicitação</li>
              <li data-layer="2">Efeito semântico esperado (modelo)</li>
              <li data-layer="3">Execução ao vivo no laboratório EVM (não disponível na demonstração)</li>
              <li data-layer="4">Evidência registrada de execução local anterior</li>
              <li data-layer="5">Limites de aplicação do resultado</li>
            </ol>
            <p className="chip">
              <Icon name="check" size={14} /> Camada 1 · Decodificação local desta solicitação: nada foi executado nem transmitido.
            </p>
            <SemanticEffects tx={s.tx} />
            <EvmEvidence tx={s.tx} />
          </details>
        </section>
      )}

      {!s.tx && contradiction && (
        <p className="contradiction" role="note">
          <Icon name="alert" size={18} /> <span>
            <strong>Contradição detectada.</strong> {contradiction}
          </span>
        </p>
      )}

      <DimensionSelector key={`${s.output}-${faces.map((f) => f.tone).join("")}`} faces={faces} s={s} input={input} />

      {v?.notice && <MessageComparison r={v} />}

      {s.linkVerifications && s.linkVerifications.length > 0 && (
        <section className="links-checked" aria-labelledby="links-title">
          <h3 id="links-title">
            <Icon name="link" size={18} /> Links da mensagem (conferidos sem abrir)
          </h3>
          <ul>
            {s.linkVerifications.map((l) => (
              <li key={l.canonical ?? l.checkedAt}>
                <Icon name={STATE_UI[l.state].icon} size={16} /> <span className="mono break">{l.canonical ?? "link inválido"}</span> — {STATE_UI[l.state].label}
              </li>
            ))}
          </ul>
        </section>
      )}

      {reg && (
        <section className="freshness-block" aria-labelledby="fresh-title">
          <h3 id="fresh-title">
            <Icon name="stale" size={18} /> Atualidade do registro
          </h3>
          <p className="meta">
            Verificado neste dispositivo: {reg.issuerName} · versão {reg.registryVersion}. A assinatura confere a origem e a integridade; a <Term k="atualidade" /> só pode ser observada consultando o contrato público na <Term k="sepolia" />.
          </p>
          <NetworkFreshness registryVersion={reg.registryVersion} manifestHash={reg.manifestHash} institution={trustRootAuthority} onResult={setNet} />
        </section>
      )}

      {/* Nível 3 · investigar: ficha, ABI, hashes, regras e limitações. */}
      <details className="tech investigate">
        <summary>Investigação técnica: ficha da consulta, dados decodificados, regras e limitações</summary>
        <EvidenceCard s={s} input={input} net={net} />
        {medium.length > 0 && (
          <>
            <h4>Sinais de atenção ({medium.length})</h4>
            <IndicatorList items={medium} />
          </>
        )}
        <h4>3. Indícios de engenharia social ({ind.length})</h4>
        {ind.length === 0 ? <p className="meta">Nenhum indício pelas regras.</p> : <IndicatorList items={ind} detailed />}
        {s.tx && (
          <>
            <h4>Transação decodificada (ABI)</h4>
            <TxDetails tx={s.tx} />
          </>
        )}
        {v && <Result r={v} />}
        <h4>Limites desta conclusão</h4>
        <ul className="limits">
          <li>Regras determinísticas {RULES_VERSION}, sem avaliação independente desta versão (as métricas publicadas são da rules-v1.0).</li>
          <li>Sinais de engenharia social são indícios, não prova de fraude; ausência de sinais não prova segurança.</li>
          {s.tx && <li>O modelo semântico e a execução EVM registrada valem para o token de referência; não comprovam o comportamento de contratos arbitrários.</li>}
        </ul>
      </details>
    </section>
  );
}

/**
 * Contradição entre dimensões que a pessoa precisa ver (nunca inferida além do núcleo):
 * origem conferida E recomendação de cautela → autenticidade não compensa risco.
 */
export function contradictionOf(s: Synthesis, faces: Face[]): string | null {
  const prov = faces[0];
  if (!prov || codeOnly(s)) return null;
  if ((prov.tone === "ok" || prov.tone === "clear") && (s.output === "PERIGO" || s.output === "ALERTA")) {
    return s.tx
      ? "O contrato consta no registro, mas a autorização pedida é arriscada: um contrato legítimo não torna segura qualquer assinatura."
      : "A origem confere com o registro, mas a ação pedida é arriscada: autenticidade não compensa risco.";
  }
  return null;
}

/** PDF: procedência (SHA-256) e validade; faces 3 e 4 não se aplicam. */
export function DocumentView({ r }: { r: VerificationResult }) {
  const ui = STATE_UI[r.state];
  const tone: Tone = r.state === "RECOGNIZED" ? "clear" : (STATE_TONE[ui.tone] ?? "neutral");
  const pseudo: Synthesis = { output: "ABSTEM", reasons: [], verification: r, indicators: [], assumptions: [] };
  const faces = facesOf(pseudo, { kind: "url", url: "" });
  faces[2] = { n: 3, title: "Engenharia social", icon: "pressure", tone: "none", status: "Não se aplica", detail: "Documento comparado por bytes; o texto do PDF não é lido." };
  return (
    <section className="assessment" aria-labelledby="result-title" data-state={r.state}>
      <div className={`verdict tone-${tone}`}>
        <p className="eyebrow">Documento PDF · comparação de bytes (SHA-256)</p>
        <h2 id="result-title" tabIndex={-1}>
          <span className="verdict-icon">
            <Icon name={TONE_ICON[tone]} size={26} />
          </span>
          {ui.label}
        </h2>
        <p className="verdict-reason">{r.reasons[0] ?? r.title}</p>
        <p className="todo">
          <span className="todo-title">O que fazer</span> {r.guidance}
        </p>
        <ul className="limit-chips">
          {r.checks.freshness === "NOT_CONFIRMED_LOCAL" && (
            <li className="tone-time">
              <Icon name="stale" size={14} /> Atualidade não confirmada na rede
            </li>
          )}
          <li>
            <Icon name="file" size={14} /> Bytes idênticos não significam ausência de conteúdo malicioso
          </li>
        </ul>
      </div>
      <DimensionSelector faces={faces} s={pseudo} />
      <details className="tech investigate">
        <summary>Investigação técnica: hash, registro e limitações</summary>
        <Result r={r} />
      </details>
    </section>
  );
}

/**
 * Ficha de evidência desta consulta: amarra a conclusão à ENTRADA (impressão digital), à VERSÃO do
 * registro verificado e à versão das regras. Origem: calculado neste dispositivo, agora.
 */
export function EvidenceCard({ s, input, net = null }: { s: Synthesis; input?: AssessInput | undefined; net?: NetFreshness }) {
  const reg = s.verification?.registry;
  const fp = input ? inputFingerprint(input) : null;
  const checkedAt = s.verification?.checkedAt;
  return (
    <section className="evidence-card" aria-labelledby="evcard-title">
      <h3 id="evcard-title">
        <Icon name="evidence" size={18} /> Ficha desta consulta
      </h3>
      <dl className="kv">
        <dt>Origem</dt>
        <dd>Calculado neste dispositivo, agora (nada foi enviado)</dd>
        {fp && (
          <>
            <dt>Entrada consultada</dt>
            <dd>
              {input?.kind} · impressão digital <span className="mono">{fp.slice(0, 18)}…</span>
            </dd>
          </>
        )}
        <dt>Registro verificado</dt>
        <dd>{reg ? `${reg.issuerName} · versão ${reg.registryVersion} · hash ${reg.manifestHash.slice(0, 14)}…` : s.tx ? "metadados do registro assinado (token, carteiras e contratos)" : "nenhum registro consultado"}</dd>
        <dt>Atualidade</dt>
        <dd>
          {net
            ? `${net.freshness === "VERSAO_CORRENTE_OBSERVADA" ? "versão corrente observada" : net.freshness === "VERSAO_SUPERADA" ? "versão superada" : "não confirmada"} na rede${net.observed ? ` (chainId ${String(net.observed.chainId)}, bloco finalizado ${String(net.observed.block)}, versão ${net.observed.currentVersion})` : ""}`
            : "não confirmada na rede (consulta opcional não realizada)"}
        </dd>
        <dt>Regras</dt>
        <dd>{RULES_VERSION} (determinísticas; sem avaliação independente desta versão)</dd>
        {checkedAt && (
          <>
            <dt>Conferido em</dt>
            <dd>{new Date(checkedAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</dd>
          </>
        )}
      </dl>
      <p className="meta">
        Mudou a entrada? Esta ficha deixa de valer: o resultado é refeito. <a href="#/evidencias/ciencia">Como as regras foram avaliadas (métricas da v1.0)</a>
      </p>
    </section>
  );
}
