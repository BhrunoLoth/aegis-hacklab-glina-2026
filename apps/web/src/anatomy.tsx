/**
 * Anatomia de uma fraude — jornada interativa em 11 etapas (5 atos).
 *
 * Cada etapa declara a sua natureza:
 *  - EXECUTADO AGORA: roda o núcleo real (@aegis/core) neste navegador, sobre o sandbox com
 *    autoridade de demonstração descartável (createFraudSandbox). Não é publicação institucional,
 *    não é blockchain e não executa EVM.
 *  - EVIDÊNCIA REGISTRADA: mostra resultados previamente registrados (JSON versionado, com commit),
 *    sem reproduzi-los. A baseline vulnerável do laboratório nunca é exposta.
 */
import {
  BAIT_TEXT,
  createFraudSandbox,
  type DraftChange,
  type FraudSandbox,
  IMITATOR_WALLET,
  noticeEntry,
  OFFICIAL_NOTICE_TEXT,
  SANDBOX_ADDRESSES,
  SANDBOX_ISSUER,
  SANDBOX_NOTICE_CODE,
  type Synthesis,
  tamperOneByte,
  type VerificationResult,
} from "@aegis/core";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { FacePanel, facesOf, RISK_UI, Verdict } from "./assessment-view.tsx";
import { type EvidenceSummary, fmtDate, showProp, useEvidence } from "./evidence.ts";
import { Icon, type IconName } from "./icons.tsx";
import { MessageComparison, STATE_UI } from "./result-view.tsx";
import { EvmEvidence } from "./evm-evidence.tsx";
import { SemanticEffects } from "./semantic-effects.tsx";
import { shortAddr, TxEffect } from "./tx-effect.tsx";

/** Origem da etapa: calculado agora (sandbox), registro de exercício local ou resultado científico da rules-v1.0. */
type Nature = "session" | "exercise" | "science";
interface StepDef {
  id: number;
  act: string;
  title: string;
  icon: IconName;
  nature: Nature;
}

const STEPS: StepDef[] = [
  { id: 1, act: "Ato I · A isca", title: "Comunicação adulterada", icon: "message", nature: "session" },
  { id: 2, act: "Ato I · A isca", title: "Investigação criptográfica", icon: "hash", nature: "session" },
  { id: 3, act: "Ato I · A isca", title: "Sinais de manipulação humana", icon: "pressure", nature: "session" },
  { id: 4, act: "Ato II · A armadilha", title: "Consequência da autorização", icon: "key", nature: "session" },
  { id: 5, act: "Ato III · A origem", title: "Comprometimento institucional", icon: "evidence", nature: "exercise" },
  { id: 6, act: "Ato IV · A defesa", title: "Controles defensivos", icon: "lock", nature: "session" },
  { id: 7, act: "Ato IV · A defesa", title: "Aprovação criptográfica", icon: "pen", nature: "session" },
  { id: 8, act: "Ato IV · A defesa", title: "Revogação autenticada", icon: "revoked", nature: "session" },
  { id: 9, act: "Ato IV · A defesa", title: "Reverificação da confiança", icon: "shield", nature: "session" },
  { id: 10, act: "Ato V · A resposta", title: "Resposta ao incidente", icon: "stale", nature: "exercise" },
  { id: 11, act: "Ato V · A resposta", title: "Comprovação científica", icon: "evidence", nature: "science" },
];

const BAIT_TX_CONTEXT = "Para liberar o bônus de fim de ano, assine a autorização nos próximos 10 minutos.";
const MAX = "f".repeat(64);
const pad = (addr: string) => addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");

interface Live {
  bait?: Synthesis;
  sigOk?: VerificationResult;
  sigTampered?: VerificationResult;
  tamperedChar?: { before: string; after: string };
  trap?: Synthesis;
  forbidden?: { ok: boolean; reasons: string[] };
  altered?: { ok: boolean; reasons: string[] };
  approval?: Awaited<ReturnType<FraudSandbox["approve"]>>;
  published?: boolean;
  before?: VerificationResult;
  after?: VerificationResult;
  rollback?: VerificationResult;
  officialAfter?: Synthesis;
  officialBefore?: Synthesis;
  imitator?: VerificationResult;
  imitatorBefore?: VerificationResult;
  authenticDanger?: Synthesis;
  payoutBefore?: VerificationResult;
  payoutAfter?: VerificationResult;
}

function NatureBadge({ nature, commit }: { nature: Nature; commit?: string | undefined }) {
  return (
    <span className="prov-tags">
      {nature === "session" && (
        <span className="nature nature-live">
          <span className="pulse-dot" aria-hidden="true" /> Calculado nesta sessão · sandbox
        </span>
      )}
      {nature === "exercise" && (
        <span className="nature nature-recorded">
          <Icon name="evidence" size={14} /> Registro de exercício local{commit ? ` · commit ${commit}` : ""}
        </span>
      )}
      {nature === "science" && (
        <span className="nature nature-science">
          <Icon name="evidence" size={14} /> Resultado científico da rules-v1.0
        </span>
      )}
      <span className="nature nature-fiction">Exemplo fictício</span>
    </span>
  );
}

function ActionButton({ onClick, busy, done, children, disabled }: { onClick: () => void; busy?: boolean; done?: boolean; children: ReactNode; disabled?: boolean | undefined }) {
  return (
    <button type="button" className={`btn-primary act-btn${done ? " is-done" : ""}`} onClick={onClick} disabled={busy || disabled}>
      <Icon name={done ? "check" : "arrow"} size={18} /> {busy ? "Executando…" : children}
    </button>
  );
}

function StateTile({ label, state, sub }: { label: string; state: VerificationResult["state"] | "—"; sub?: string }) {
  const ui = state === "—" ? null : STATE_UI[state];
  return (
    <div className={`trust-tile tone-${ui ? ({ ok: "ok", warn: "warn", danger: "bad", neutral: "neutral" } as Record<string, string>)[ui.tone] : "none"}`}>
      <span className="trust-label">{label}</span>
      <span className="trust-state">
        <Icon name={ui?.icon ?? "none"} size={16} /> {ui?.label ?? "ainda não verificado"}
      </span>
      {sub && <span className="trust-sub mono">{sub}</span>}
    </div>
  );
}

export function AnatomyPage() {
  const [sb, setSb] = useState<FraudSandbox | null>(null);
  const [sbError, setSbError] = useState(false);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<Live>({});
  const { data: ev } = useEvidence();
  const panelRef = useRef<HTMLDivElement>(null);

  async function reset() {
    setLive({});
    setStep(1);
    try {
      setSb(await createFraudSandbox());
      setSbError(false);
    } catch {
      setSbError(true);
    }
  }
  useEffect(() => {
    void reset();
  }, []);

  const go = (n: number) => {
    setStep(Math.min(STEPS.length, Math.max(1, n)));
    panelRef.current?.focus();
  };
  // Celular: o índice de etapas é uma faixa rolável; a etapa atual é trazida para a vista (sem rolar a página).
  useEffect(() => {
    const strip = document.querySelector<HTMLElement>(".stepper ol");
    const cur = document.querySelector<HTMLElement>(".step-btn.is-current");
    if (!strip || !cur || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = cur.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2;
  }, [step]);

  async function run<K extends keyof Live>(key: K, fn: () => Promise<Live[K]>) {
    if (!sb) return;
    setBusy(true);
    try {
      const v = await fn();
      setLive((l) => ({ ...l, [key]: v }));
    } finally {
      setBusy(false);
    }
  }

  const wallet = { kind: "wallet" as const, address: SANDBOX_ADDRESSES.officialWallet, chainId: 11155111, use: "deposit" as const };
  const def = STEPS[step - 1] as StepDef;
  const version = sb?.current().version ?? 0;
  const officialState = live.after?.state ?? live.before?.state ?? live.sigOk?.state ?? "—";

  const stepBody = renderStep();

  function renderStep(): ReactNode {
    if (!sb) return <p role="status">{sbError ? "Não foi possível iniciar o sandbox neste navegador." : "Gerando a autoridade de demonstração desta sessão…"}</p>;
    switch (step) {
      case 1:
        return (
          <>
            <p className="lead-sm">
              Um investidor recebe por e-mail um comunicado com o <strong>código verdadeiro</strong> {SANDBOX_NOTICE_CODE}. Compare com o original publicado no registro assinado.
            </p>
            <div className="side-by-side">
              <figure className="doc doc-official">
                <figcaption>
                  <Icon name="shield" size={16} /> Publicado no registro (oficial)
                </figcaption>
                <p>{OFFICIAL_NOTICE_TEXT}</p>
              </figure>
              <figure className="doc doc-bait">
                <figcaption>
                  <Icon name="alert" size={16} /> Recebido pelo investidor
                </figcaption>
                <p>{BAIT_TEXT}</p>
              </figure>
            </div>
            <ActionButton busy={busy} done={Boolean(live.bait)} onClick={() => run("bait", () => sb.assessIn({ kind: "code_message", code: SANDBOX_NOTICE_CODE, text: BAIT_TEXT }))}>
              Conferir com o AEGIS
            </ActionButton>
            {live.bait && (
              <div className="step-result">
                <Verdict s={live.bait} input={{ kind: "code_message", code: SANDBOX_NOTICE_CODE, text: BAIT_TEXT }} />
                {live.bait.verification && <MessageComparison r={live.bait.verification} />}
              </div>
            )}
          </>
        );
      case 2: {
        const reg = sb.history()[0];
        if (!reg) return null;
        return (
          <>
            <p className="lead-sm">
              O registro da Aurora é assinado (EIP-712). Verifique a assinatura e depois <strong>altere 1 byte</strong> do registro: a verificação precisa falhar.
            </p>
            <div className="btn-row">
              <ActionButton busy={busy} done={Boolean(live.sigOk)} onClick={() => run("sigOk", () => sb.verifyIsolated(wallet, reg))}>
                Verificar assinatura
              </ActionButton>
              <button
                type="button"
                className="btn-danger"
                disabled={busy || !live.sigOk}
                onClick={() => {
                  const r = sb.history()[0];
                  if (!r) return;
                  const t = tamperOneByte(r.manifestText);
                  const i = [...t].findIndex((c, k) => c !== r.manifestText[k]);
                  setLive((l) => ({ ...l, tamperedChar: { before: r.manifestText[i] ?? "", after: t[i] ?? "" } }));
                  void run("sigTampered", () => sb.verifyIsolated(wallet, { manifestText: t, anchorText: r.anchorText }));
                }}
              >
                <Icon name="invalid" size={18} /> Adulterar 1 byte
              </button>
            </div>
            <div className="compare-2">
              <div className={`mini-result tone-${live.sigOk ? (live.sigOk.state === "RECOGNIZED" ? "ok" : "bad") : "none"}`}>
                <p className="mini-title">Registro íntegro</p>
                <p className="mini-state">
                  <Icon name={live.sigOk ? STATE_UI[live.sigOk.state].icon : "none"} size={18} /> {live.sigOk ? STATE_UI[live.sigOk.state].label : "—"}
                </p>
                <p className="meta">Assinatura: {live.sigOk ? (live.sigOk.checks.authenticity === "VALID" ? "válida, autoridade de demonstração" : "falhou") : "não verificada"}</p>
              </div>
              <div className={`mini-result tone-${live.sigTampered ? (live.sigTampered.state === "INVALID" ? "bad" : "warn") : "none"}`}>
                <p className="mini-title">Registro com 1 byte alterado</p>
                <p className="mini-state">
                  <Icon name={live.sigTampered ? STATE_UI[live.sigTampered.state].icon : "none"} size={18} /> {live.sigTampered ? STATE_UI[live.sigTampered.state].label : "—"}
                </p>
                <p className="meta">
                  {live.tamperedChar ? `Um caractere “${live.tamperedChar.before}” virou “${live.tamperedChar.after}” no endereço da carteira. ` : ""}
                  {live.sigTampered ? live.sigTampered.reasons[0] : "Altere 1 byte para ver a rejeição."}
                </p>
              </div>
            </div>
            <p className="note">
              <Icon name="inconclusive" size={14} /> Prova real de integridade e autoria. Não prova que o verificador, o computador ou as chaves estejam livres de comprometimento.
            </p>
          </>
        );
      }
      case 3: {
        const ind = (live.bait?.indicators ?? []).filter((i) => i.severity !== "informativa");
        return (
          <>
            <p className="lead-sm">A fraude não é só técnica: ela explora prazo, recompensa e autoridade. O AEGIS explica cada sinal, sem acusar.</p>
            {!live.bait ? (
              <button type="button" className="btn-ghost" onClick={() => go(1)}>
                Execute a etapa 1 primeiro
              </button>
            ) : (
              <ul className="signal-grid">
                {ind.map((i) => (
                  <li key={i.ruleId + i.evidence} className={`signal sev-${i.severity}`}>
                    <p className="signal-sev">{i.severity === "alta" ? "Sinal forte" : "Sinal de atenção"}</p>
                    <p className="signal-what">{i.explanation}</p>
                    <p className="signal-ev mono">{i.evidence}</p>
                    <p className="signal-limit">Limitação: {i.limitation}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="note">
              <Icon name="inconclusive" size={14} /> Sinais não provam fraude; a ausência deles não prova segurança. Regras determinísticas rules-v1.3, sem IA.
            </p>
            <h3 className="sub-h">E se o próprio canal oficial pedir algo perigoso?</h3>
            <p className="lead-sm">Num sandbox separado, a Aurora publica (pelo fluxo real de aprovação) um comunicado autêntico que pede a senha. A assinatura confere — e mesmo assim a ação pedida é perigosa.</p>
            <ActionButton
              busy={busy}
              done={Boolean(live.authenticDanger)}
              onClick={() =>
                run("authenticDanger", async () => {
                  const sb2 = await createFraudSandbox();
                  const text = "Aurora Investimentos (empresa fictícia): para manter seu acesso, informe sua senha respondendo a este e-mail.";
                  const code = "AUR-6PWX-3KRT";
                  const publishedAt = new Date(sb2.nowSeconds * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
                  const change: DraftChange = {
                    issuerId: SANDBOX_ISSUER,
                    baseVersion: 1,
                    operations: [{ op: "ADD", entry: noticeEntry({ entryId: "comunicado-senha", code, channel: "email", title: "Manutenção de acesso", publishedAt, text, label: "Comunicado", status: "ACTIVE", validUntil: "2027-06-30T00:00:00Z" }) }],
                  };
                  await sb2.publish(change, await sb2.approve(change));
                  return sb2.assessIn({ kind: "code_message", code, text });
                })
              }
            >
              Publicar e verificar o comunicado
            </ActionButton>
            {live.authenticDanger && (
              <div className="table-wrap">
                <table>
                  <caption>Quatro perguntas diferentes, quatro respostas (resultado real da rules-v1.3)</caption>
                  <tbody>
                    <tr>
                      <th scope="row">O comunicado é autêntico?</th>
                      <td>{live.authenticDanger.verification ? STATE_UI[live.authenticDanger.verification.state].label : "—"} (assinatura e texto conferem)</td>
                    </tr>
                    <tr>
                      <th scope="row">A ação pedida é segura?</th>
                      <td>Não: pede para revelar a senha</td>
                    </tr>
                    <tr>
                      <th scope="row">Há prova de comprometimento da empresa?</th>
                      <td>Não afirmamos: o AEGIS não tem evidência disso, só sabe que o pedido é perigoso</td>
                    </tr>
                    <tr>
                      <th scope="row">Recomendação</th>
                      <td>
                        <span className={`status-pill tone-${live.authenticDanger.output === "PERIGO" ? "bad" : "warn"}`}>{live.authenticDanger.output}</span> {live.authenticDanger.reasons[0]}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </>
        );
      }
      case 4: {
        const data = `0x095ea7b3${pad(IMITATOR_WALLET)}${MAX}`;
        const tx = { chainId: 11155111, from: SANDBOX_ADDRESSES.investor, to: SANDBOX_ADDRESSES.token, value: "0", data };
        return (
          <>
            <p className="lead-sm">O link da isca pede uma assinatura. Para o investidor é só “confirmar”. O AEGIS traduz o que ela autoriza.</p>
            <ActionButton busy={busy} done={Boolean(live.trap)} onClick={() => run("trap", () => sb.assessIn({ kind: "tx", tx, contextText: BAIT_TX_CONTEXT }))}>
              Traduzir a assinatura pedida
            </ActionButton>
            {live.trap?.tx && (
              <div className="step-result">
                <div className={`trap-head tone-${RISK_UI[live.trap.tx.risk].tone}`}>
                  <Icon name={RISK_UI[live.trap.tx.risk].icon} size={22} /> <strong>{RISK_UI[live.trap.tx.risk].label}:</strong> {live.trap.tx.summary}
                </div>
                <TxEffect tx={live.trap.tx} />
                <SemanticEffects tx={live.trap.tx} />
                <EvmEvidence tx={live.trap.tx} />
                <FacePanel faces={facesOf(live.trap, { kind: "tx", tx, contextText: BAIT_TX_CONTEXT })} compact />
                <p className="note">
                  <Icon name="check" size={14} /> Decodificação local. Nada foi executado, simulado nem transmitido; não há EVM nesta etapa.
                </p>
              </div>
            )}
          </>
        );
      }
      case 5:
        return (
          <>
            <p className="lead-sm">
              Na ficção, o golpista também conseguiu a <strong>chave da carteira oficial</strong>. Por isso há dois problemas diferentes:
            </p>
            <div className="compare-2">
              <div className="mini-result tone-warn">
                <p className="mini-title">Carteira imitadora · {shortAddr(IMITATOR_WALLET)}</p>
                <p className="meta">Nunca foi da Aurora e nunca esteve no registro. Não há o que revogar: a defesa é o investidor detectar a imitação (etapas 1 a 4).</p>
              </div>
              <div className="mini-result tone-bad">
                <p className="mini-title">Carteira oficial comprometida · {shortAddr(SANDBOX_ADDRESSES.officialWallet)}</p>
                <p className="meta">Está no registro e continua “reconhecida” até a empresa revogá-la de forma autenticada (etapas 6 a 9).</p>
              </div>
            </div>
            <h3 className="sub-h">Como um registro pode ser corrompido: o laboratório antes e depois</h3>
            {!ev ? (
              <p role="status">Carregando evidências…</p>
            ) : (
              <>
                <LabTimeline ev={ev} />
                <a className="evidence-link" href="#/evidencias/laboratorio">
                  <Icon name="evidence" size={16} /> Abrir a evidência do laboratório
                </a>
              </>
            )}
          </>
        );
      case 6:
        return (
          <>
            <p className="lead-sm">Antes de aceitar a revogação, o AEGIS testa os dois ataques mais comuns ao processo de publicação.</p>
            <div className="compare-2">
              <div className={`mini-result tone-${live.forbidden ? (live.forbidden.ok ? "bad" : "ok") : "none"}`}>
                <p className="mini-title">Ataque 1 · aprovar com a chave do registro</p>
                <ActionButton
                  busy={busy}
                  done={Boolean(live.forbidden)}
                  onClick={() =>
                    run("forbidden", async () => {
                      const r = await sb.approve(sb.incidentDraft(), { signWith: "registry" });
                      return r.verification.ok ? { ok: true, reasons: [] } : { ok: false, reasons: r.verification.reasons };
                    })
                  }
                >
                  Tentar
                </ActionButton>
                {live.forbidden && <p className="meta">{live.forbidden.ok ? "Aceito (falha!)" : `Recusado: ${live.forbidden.reasons.join(" ")}`}</p>}
              </div>
              <div className={`mini-result tone-${live.altered ? (live.altered.ok ? "bad" : "ok") : "none"}`}>
                <p className="mini-title">Ataque 2 · alterar o rascunho depois da aprovação</p>
                <ActionButton
                  busy={busy}
                  done={Boolean(live.altered)}
                  onClick={() =>
                    run("altered", async () => {
                      const r = await sb.approve(sb.incidentDraft(), { tamperDraftAfterSigning: true });
                      return r.verification.ok ? { ok: true, reasons: [] } : { ok: false, reasons: r.verification.reasons };
                    })
                  }
                >
                  Tentar
                </ActionButton>
                {live.altered && <p className="meta">{live.altered.ok ? "Aceito (falha!)" : `Recusado: ${live.altered.reasons.join(" ")}`}</p>}
              </div>
            </div>
          </>
        );
      case 7: {
        const draft = sb.incidentDraft();
        const preview = live.approval?.draftSummary;
        return (
          <>
            <p className="lead-sm">A editora propõe revogar a carteira comprometida. O aprovador vê um resumo recalculado localmente, não o texto do servidor, e assina.</p>
            <div className="approval-card">
              <p className="mini-title">
                Rascunho v{draft.baseVersion} → v{draft.baseVersion + 1} · editora.demo → aprovador.demo
              </p>
              <ul className="plain-list">
                {(preview?.lines ?? [{ operation: "REVOGAR", kind: "carteira", content: shortAddr(SANDBOX_ADDRESSES.officialWallet), consequence: "Investidores passarão a ver este item como CANCELADO." }]).map((l) => (
                  <li key={l.content}>
                    <strong>{l.operation}</strong> {l.kind}: <span className="mono">{l.content}</span>. {l.consequence}
                  </li>
                ))}
              </ul>
              {live.approval && (
                <dl className="kv">
                  <dt>Digest assinado</dt>
                  <dd className="mono">{live.approval.digest}</dd>
                  <dt>Verificação independente</dt>
                  <dd>{live.approval.verification.ok ? "aprovada: assinante é o aprovador autorizado, uso único, janela de 10 min" : live.approval.verification.reasons.join(" ")}</dd>
                </dl>
              )}
            </div>
            <ActionButton busy={busy} done={Boolean(live.approval?.verification.ok)} disabled={live.published} onClick={() => run("approval", () => sb.approve(draft))}>
              Assinar como aprovador
            </ActionButton>
          </>
        );
      }
      case 8:
        return (
          <>
            <p className="lead-sm">O emissor só publica com autorização verificada. A nova versão do registro é assinada pela autoridade de demonstração.</p>
            <ActionButton
              busy={busy}
              done={Boolean(live.published)}
              disabled={!live.approval?.verification.ok || live.published}
              onClick={() =>
                run("published", async () => {
                  if (!live.approval) return false;
                  const before = await sb.verifyIn(wallet);
                  setLive((l) => ({ ...l, before }));
                  await sb.publish(sb.incidentDraft(), live.approval);
                  return true;
                })
              }
            >
              Publicar versão {version + (live.published ? 0 : 1)}
            </ActionButton>
            {!live.approval?.verification.ok && <p className="meta">Assine a autorização na etapa 7 primeiro.</p>}
            {live.published && live.approval && (
              <div className="sig-roles">
                <div className="mini-result tone-clear">
                  <p className="mini-title">Assinatura 1 · autorização (aprovador)</p>
                  <p className="meta">Aprova ESTE rascunho, uma vez, numa janela curta. Não publica nada sozinha.</p>
                  <p className="mono small">digest {live.approval.digest.slice(0, 18)}…</p>
                </div>
                <div className="mini-result tone-clear">
                  <p className="mini-title">Assinatura 2 · publicação (autoridade do registro)</p>
                  <p className="meta">Assina a nova versão inteira do registro; é o que o verificador confere.</p>
                  <p className="mono small">registro v{sb.current().version} · hash {String((JSON.parse(sb.current().anchorText) as { manifestHash: string }).manifestHash).slice(0, 18)}…</p>
                </div>
              </div>
            )}
            {live.published && (
              <p className="note">
                <Icon name="inconclusive" size={14} /> Revogar no registro muda o que o verificador reconhece. Não move fundos, não revoga permissões (allowances) já concedidas em blockchain e não é uma publicação institucional real.
              </p>
            )}
            {live.published && (
              <ol className="version-strip">
                {sb.history().map((h) => {
                  const w = h.manifest.entries.find((e) => e.entryId === "wallet-aportes");
                  return (
                    <li key={h.version} className={w?.status === "REVOKED" ? "tone-bad" : "tone-ok"}>
                      <span className="mini-title">Registro v{h.version}</span>
                      <span>Carteira oficial: {w?.status === "REVOKED" ? "CANCELADA" : "ativa"}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        );
      case 9:
        return (
          <>
            <p className="lead-sm">O mesmo item, antes e depois. O comunicado oficial continua autêntico, mas a instrução dele deixou de ser adequada. E se alguém reapresentar o registro antigo?</p>
            <div className="btn-row">
              <ActionButton
                busy={busy}
                done={Boolean(live.after)}
                disabled={!live.published}
                onClick={() =>
                  run("after", async () => {
                    const a = await sb.verifyIn(wallet);
                    const notice = { kind: "code_message" as const, code: SANDBOX_NOTICE_CODE, text: OFFICIAL_NOTICE_TEXT };
                    const v1 = sb.history()[0];
                    const officialBefore = v1 ? await sb.assessIn(notice, v1) : undefined;
                    const official = await sb.assessIn(notice);
                    const imitatorInput = { kind: "wallet" as const, address: IMITATOR_WALLET, chainId: 11155111, use: "deposit" as const };
                    const imitator = await sb.verifyIn(imitatorInput);
                    const imitatorBefore = v1 ? await sb.verifyIsolated(imitatorInput, v1) : undefined;
                    const payoutInput = { kind: "wallet" as const, address: SANDBOX_ADDRESSES.payoutWallet, chainId: 11155111, use: "payout" as const };
                    const payoutBefore = v1 ? await sb.verifyIsolated(payoutInput, v1) : undefined;
                    const payoutAfter = await sb.verifyIsolated(payoutInput, sb.current());
                    setLive((l) => ({ ...l, payoutAfter, ...(imitatorBefore ? { imitatorBefore } : {}), ...(payoutBefore ? { payoutBefore } : {}) }));
                    setLive((l) => ({ ...l, officialAfter: official, imitator, ...(officialBefore ? { officialBefore } : {}) }));
                    return a;
                  })
                }
              >
                Reverificar a carteira
              </ActionButton>
              <button
                type="button"
                className="btn-danger"
                disabled={busy || !live.after}
                onClick={() => {
                  const v1 = sb.history()[0];
                  if (v1) void run("rollback", () => sb.verifyIn(wallet, v1));
                }}
              >
                <Icon name="stale" size={18} /> Reapresentar o registro v1
              </button>
            </div>
            {!live.published && <p className="meta">Publique a revogação na etapa 8 primeiro.</p>}
            <div className="compare-3">
              <div className={`mini-result tone-${live.before ? "ok" : "none"}`}>
                <p className="mini-title">Antes · v1</p>
                <p className="mini-state">
                  <Icon name={live.before ? STATE_UI[live.before.state].icon : "none"} size={18} /> {live.before ? STATE_UI[live.before.state].label : "—"}
                </p>
              </div>
              <div className={`mini-result tone-${live.after ? (live.after.state === "REVOKED" ? "bad" : "warn") : "none"}`}>
                <p className="mini-title">Depois · v2</p>
                <p className="mini-state">
                  <Icon name={live.after ? STATE_UI[live.after.state].icon : "none"} size={18} /> {live.after ? STATE_UI[live.after.state].label : "—"}
                </p>
                {live.after && <p className="meta">{live.after.reasons[0]}</p>}
              </div>
              <div className={`mini-result tone-${live.rollback ? (live.rollback.state === "RECOGNIZED" ? "bad" : "ok") : "none"}`}>
                <p className="mini-title">v1 reapresentado</p>
                <p className="mini-state">
                  <Icon name={live.rollback ? STATE_UI[live.rollback.state].icon : "none"} size={18} /> {live.rollback ? STATE_UI[live.rollback.state].label : "—"}
                </p>
                {live.rollback && <p className="meta">{live.rollback.checks.rollback === "REGRESSION_DETECTED" ? "Retrocesso de versão detectado: a versão antiga não volta a valer." : live.rollback.reasons[0]}</p>}
              </div>
            </div>
            {live.after && live.before && live.imitator && live.imitatorBefore && (
              <section aria-labelledby="ab-title">
                <h3 id="ab-title" className="sub-h">
                  Controle: só o item revogado muda
                </h3>
                <div className="table-wrap">
                  <table>
                    <caption>Mesmas entradas, mesma política, duas versões do registro (resultados reais)</caption>
                    <thead>
                      <tr>
                        <th scope="col">Item</th>
                        <th scope="col">Registro v1</th>
                        <th scope="col">Registro v2</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row">A · carteira oficial {shortAddr(SANDBOX_ADDRESSES.officialWallet)} (revogada)</th>
                        <td>{STATE_UI[live.before.state].label}</td>
                        <td>{STATE_UI[live.after.state].label}</td>
                      </tr>
                      <tr>
                        <th scope="row">B · carteira imitadora {shortAddr(IMITATOR_WALLET)} (fora do registro)</th>
                        <td>{STATE_UI[live.imitatorBefore.state].label}</td>
                        <td>{STATE_UI[live.imitator.state].label}</td>
                      </tr>
                      {live.payoutBefore && live.payoutAfter && (
                        <tr>
                          <th scope="row">C · outra carteira oficial {shortAddr(SANDBOX_ADDRESSES.payoutWallet)} (resgates, não revogada)</th>
                          <td>{STATE_UI[live.payoutBefore.state].label}</td>
                          <td>{STATE_UI[live.payoutAfter.state].label}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="meta">A revogação atingiu só A. B nunca foi da empresa: continua não reconhecida, e a isca continua perigosa pelo mesmo motivo de antes. C, outra carteira oficial, continua reconhecida: a revogação é cirúrgica.</p>
              </section>
            )}
            {live.officialAfter && live.officialBefore && (
              <section className="r31" aria-labelledby="r31-title">
                <h3 id="r31-title" className="sub-h">
                  O mesmo comunicado oficial, antes e depois da revogação
                </h3>
                <div className="table-wrap">
                  <table>
                    <caption>Resultados reais do núcleo (rules-v1.2) para o comunicado {SANDBOX_NOTICE_CODE}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Dimensão</th>
                        <th scope="col">Registro v1</th>
                        <th scope="col">Registro v2 (carteira revogada)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row">Autenticidade do comunicado</th>
                        <td>{STATE_UI[live.officialBefore.verification?.state ?? "INCONCLUSIVE"].label}</td>
                        <td>{STATE_UI[live.officialAfter.verification?.state ?? "INCONCLUSIVE"].label} (continua autêntico)</td>
                      </tr>
                      <tr>
                        <th scope="row">Carteira que o comunicado manda usar</th>
                        <td>{live.before ? STATE_UI[live.before.state].label : "—"}</td>
                        <td>{live.after ? STATE_UI[live.after.state].label : "—"}</td>
                      </tr>
                      <tr>
                        <th scope="row">A instrução ainda é adequada?</th>
                        <td>Sim: nada contradiz o registro</td>
                        <td>{live.officialAfter.indicators.some((i) => i.ruleId === "TEC-CARTEIRA-CANCELADA" && i.severity === "alta") ? "Não: orienta enviar para carteira cancelada" : "Não confirmada"}</td>
                      </tr>
                      <tr>
                        <th scope="row">Recomendação de ação</th>
                        <td>
                          <span className={`status-pill tone-${live.officialBefore.output === "OK" ? "clear" : "warn"}`}>{live.officialBefore.output}</span>
                        </td>
                        <td>
                          <span className={`status-pill tone-${live.officialAfter.output === "PERIGO" ? "bad" : "warn"}`}>{live.officialAfter.output}</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="note">
                  <Icon name="shield" size={14} /> Autenticidade não é segurança: a revogação autenticada prevalece sobre uma recomendação tranquilizadora. Nenhuma dimensão compensa a outra.
                  {live.imitator ? ` A carteira imitadora continua “${STATE_UI[live.imitator.state].label}”.` : ""}
                </p>
              </section>
            )}
          </>
        );
      case 10:
        return !ev ? (
          <p role="status">Carregando evidências…</p>
        ) : (
          <>
            <p className="lead-sm">O playbook de 30 minutos foi exercitado de ponta a ponta no laboratório local. Tempo planejado ≠ tempo medido.</p>
            <ol className="timeline">
              {ev.incident.steps.map((s) => (
                <li key={s.check} className={s.status === "PASS" ? "tone-ok" : "tone-bad"}>
                  <span className="tl-dot" aria-hidden="true" />
                  <p className="tl-title">{s.check}</p>
                  <p className="meta">{s.detail}</p>
                </li>
              ))}
            </ol>
            <ul className="limits">
              {ev.incident.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <a className="evidence-link" href="#/evidencias/incidente">
              <Icon name="evidence" size={16} /> Abrir a evidência do exercício
            </a>
          </>
        );
      case 11:
        return !ev ? (
          <p role="status">Carregando evidências…</p>
        ) : (
          <>
            <p className="lead-sm">A confiança não se presume. Se comprova. Resultados reais, com limitações declaradas.</p>
            <div className="metric-grid">
              <Metric label="Golpes sintéticos com alerta (rules-v1.0)" value={showProp(ev.evaluation.sensitivityGlobal)} />
              <Metric label="Golpes classificados como OK" value={showProp(ev.evaluation.falseReassurance)} />
              <Metric label="Alertas inadequados em legítimos" value={showProp(ev.evaluation.legitimateAlertsInadequate)} />
              <Metric label="Laboratório antes/depois" value={`${ev.lab.pass}/${ev.lab.checks} verificações`} />
              <Metric label="rules-v1.3 · mutantes detectados" value={ev.rulesV11.mutants} />
            </div>
            <ul className="limits">
              <li>Avaliação única em {ev.evaluation.n} casos sintéticos reservados (protocolo {ev.evaluation.protocol}), em {fmtDate(ev.evaluation.timestamp)}.</li>
              <li>As rules-v1.1, v1.2 e v1.3 não foram avaliadas em conjunto independente; as métricas acima são da v1.0. Casos e regras vêm da mesma família de modelos.</li>
            </ul>
            <a className="btn-ghost link-btn" href="#/evidencias/ciencia">
              Abrir o Trust Explorer
            </a>
          </>
        );
    }
    return null;
  }

  return (
    <div className="anatomy">
      <header className="page-head">
        <p className="eyebrow">Jornada guiada · cenário fictício</p>
        <h1>Anatomia de uma fraude</h1>
        <p className="lead">
          Da mensagem adulterada à confiança restaurada, em 11 etapas. Você executa a criptografia; nada aqui é animação.
        </p>
      </header>

      <div className="anatomy-grid">
        <nav className="stepper" aria-label="Etapas da jornada">
          <ol>
            {STEPS.map((s) => (
              <li key={s.id}>
                <button type="button" className={`step-btn${s.id === step ? " is-current" : ""}`} aria-current={s.id === step ? "step" : undefined} onClick={() => go(s.id)}>
                  <span className="step-n">{s.id}</span>
                  <span className="step-txt">
                    <span className="step-act">{s.act}</span>
                    <span className="step-title">{s.title}</span>
                  </span>
                  <span className={`step-kind kind-${s.nature === "session" ? "live" : "recorded"}`} title={s.nature === "session" ? "Calculado nesta sessão" : s.nature === "exercise" ? "Registro de exercício local" : "Resultado científico da rules-v1.0"} aria-label={s.nature === "session" ? "calculado nesta sessão" : s.nature === "exercise" ? "registro de exercício local" : "resultado científico da rules-v1.0"} />
                </button>
              </li>
            ))}
          </ol>
          <p className="stepper-legend">
            <span>
              <span className="step-kind kind-live" aria-hidden="true" /> calculado nesta sessão
            </span>
            <span>
              <span className="step-kind kind-recorded" aria-hidden="true" /> evidência registrada
            </span>
          </p>
        </nav>

        <section className="step-panel card" aria-labelledby="step-title" tabIndex={-1} ref={panelRef}>
          <p className="step-meta">
            <span>
              Etapa {step} de {STEPS.length} · {def.act}
            </span>
            <NatureBadge nature={def.nature} commit={def.id === 5 ? ev?.lab.commit : def.id === 10 ? ev?.incident.commit : undefined} />
          </p>
          <progress className="step-progress" max={STEPS.length} value={step} aria-label={`Progresso na jornada: etapa ${step} de ${STEPS.length}`} />
          <h2 id="step-title">
            <Icon name={def.icon} size={24} /> {def.title}
          </h2>
          <div aria-live="polite">{stepBody}</div>
          <div className="step-nav">
            <button type="button" className="btn-ghost" onClick={() => go(step - 1)} disabled={step === 1}>
              ← Anterior
            </button>
            <button type="button" className="btn-ghost" onClick={() => void reset()}>
              Reiniciar com novas chaves
            </button>
            <button type="button" className="btn-ghost" onClick={() => go(step + 1)} disabled={step === STEPS.length}>
              Próxima →
            </button>
          </div>
        </section>

        <aside className="trust-panel" aria-label="Estado de confiança do sandbox">
          <p className="eyebrow">Estado de confiança · ao vivo</p>
          <div className="trust-tile tone-clear">
            <span className="trust-label">Autoridade</span>
            <span className="trust-state">
              <Icon name="key" size={16} /> Demonstração (descartável)
            </span>
            <span className="trust-sub mono">{sb ? shortAddr(sb.public.registryAuthority) : "…"}</span>
          </div>
          <div className="trust-tile tone-neutral">
            <span className="trust-label">Registro</span>
            <span className="trust-state">
              <Icon name="hash" size={16} /> Versão {version || "…"}
            </span>
          </div>
          <StateTile label="Carteira oficial" state={officialState} sub={shortAddr(SANDBOX_ADDRESSES.officialWallet)} />
          <StateTile label="Carteira imitadora" state={live.imitator?.state ?? (live.bait ? "UNRECOGNIZED" : "—")} sub={shortAddr(IMITATOR_WALLET)} />
          <StateTile label="Integridade (1 byte alterado)" state={live.sigTampered?.state ?? "—"} />
          <p className="meta small">Chaves só em memória, nunca exibidas nem enviadas. Sandbox ≠ publicação institucional, blockchain ou EVM.</p>
        </aside>
      </div>

      {/* Síntese dos três cenários depois da jornada: o primeiro viewport mostra a narrativa e a etapa atual. */}
      <ScenarioMatrix live={live} go={go} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value}</p>
    </div>
  );
}

function LabTimeline({ ev }: { ev: EvidenceSummary }) {
  const classes = new Map<string, { baseline?: string; fixed?: string }>();
  for (const r of ev.lab.rows) {
    const m = /^(L[0-9a-z-]+) (baseline|corrigido)/.exec(r.check);
    if (!m) continue;
    const k = m[1] as string;
    const cur = classes.get(k) ?? {};
    if (m[2] === "baseline") cur.baseline = r.detail;
    else cur.fixed = r.detail;
    classes.set(k, cur);
  }
  return (
    <div className="lab-table table-wrap">
      <table>
        <caption>
          {ev.lab.pass}/{ev.lab.checks} verificações aprovadas · {fmtDate(ev.lab.timestamp)} · 127.0.0.1, dados descartáveis
        </caption>
        <thead>
          <tr>
            <th scope="col">Classe</th>
            <th scope="col">Antes (baseline)</th>
            <th scope="col">Depois (corrigido)</th>
          </tr>
        </thead>
        <tbody>
          {[...classes.entries()].map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td className="cell-bad">
                <Icon name="revoked" size={14} /> {v.baseline}
              </td>
              <td className="cell-ok">
                <Icon name="check" size={14} /> {v.fixed}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Três cenários fundamentais × quatro perguntas independentes. Cada célula vem de um resultado REAL
 * calculado nesta sessão; enquanto a etapa correspondente não foi executada, a célula diz isso.
 */
function ScenarioMatrix({ live, go }: { live: Live; go: (n: number) => void }) {
  const fresh = (s?: Synthesis) =>
    s?.verification?.checks.freshness === "NOT_CONFIRMED_LOCAL" ? "Não confirmada na rede (cenário local)" : s?.verification ? "Não verificada" : "—";
  const pill = (s?: Synthesis) => (s ? <span className={`status-pill tone-${s.output === "PERIGO" ? "bad" : s.output === "ALERTA" ? "warn" : s.output === "OK" ? "clear" : "neutral"}`}>{s.output}</span> : null);
  const pending = (step: number) => (
    <button type="button" className="link" onClick={() => go(step)}>
      execute a etapa {step}
    </button>
  );
  const rows: Array<{ name: string; s: Synthesis | undefined; step: number; auth: string; action: string; compromise: string }> = [
    {
      name: "1 · Comunicado adulterado",
      s: live.bait,
      step: 1,
      auth: live.bait?.verification?.notice?.messageMatch === "DIFFERENT" ? "Não: código verdadeiro, texto divergente" : live.bait ? STATE_UI[live.bait.verification?.state ?? "INCONCLUSIVE"].label : "",
      action: live.bait ? (live.bait.indicators.some((i) => i.severity === "alta") ? "Não: sinais fortes (carteira imitadora, assinatura)" : "Incerta") : "",
      compromise: "Não demonstrado: é uma imitação",
    },
    {
      name: "2 · Autêntico com instrução invalidada pela revogação",
      s: live.officialAfter,
      step: 9,
      auth: live.officialAfter ? `${STATE_UI[live.officialAfter.verification?.state ?? "INCONCLUSIVE"].label} (continua autêntico)` : "",
      action: live.officialAfter ? (live.officialAfter.indicators.some((i) => i.ruleId === "TEC-CARTEIRA-CANCELADA" && i.severity === "alta") ? "Não mais: a carteira indicada foi revogada" : "Não confirmada") : "",
      compromise: "Carteira oficial comprometida na ficção (exercício registrado, etapa 5); revogação executada no sandbox",
    },
    {
      name: "3 · Autêntico que pede ação perigosa",
      s: live.authenticDanger,
      step: 3,
      auth: live.authenticDanger ? STATE_UI[live.authenticDanger.verification?.state ?? "INCONCLUSIVE"].label : "",
      action: live.authenticDanger ? "Não: pede para revelar a senha" : "",
      compromise: "Não afirmado: sem evidência; só o pedido é perigoso",
    },
  ];
  return (
    <section className="card scenario-matrix" aria-labelledby="sm-title">
      <h2 id="sm-title">
        <Icon name="shield" /> Três cenários, quatro perguntas diferentes
      </h2>
      <p className="meta">Autenticidade não é aprovação financeira. Cada linha é preenchida com o resultado real quando você executa a etapa indicada.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Cenário</th>
              <th scope="col">É autêntico?</th>
              <th scope="col">A ação pedida é segura?</th>
              <th scope="col">Atualidade</th>
              <th scope="col">Evidência de comprometimento</th>
              <th scope="col">Recomendação</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td>{r.s ? r.auth : pending(r.step)}</td>
                <td>{r.s ? r.action : "—"}</td>
                <td>{r.s ? fresh(r.s) : "—"}</td>
                <td>{r.compromise}</td>
                <td>{r.s ? pill(r.s) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
