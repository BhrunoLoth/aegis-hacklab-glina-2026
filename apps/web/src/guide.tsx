/**
 * Primeira experiência (opcional) e experiência guiada sobre o caso fictício do bônus.
 * - Recepção discreta, dispensável na hora e reabrível pela Ajuda; nunca bloqueia nem cria rota obrigatória.
 * - A guia só EXPLICA o resultado real do núcleo (Synthesis): nenhum motor, classificação ou resultado próprio.
 * - Preferência guardada: somente "aegis-welcome-dismissed" = "1" (estado de interface não sensível).
 */
import type { AssessInput, Synthesis } from "@aegis/core";
import { plainRisk, recommendationOf } from "./assessment-view.tsx";
import { GlossaryList, Term } from "./glossary.tsx";
import { Icon } from "./icons.tsx";
import { effectsByTime } from "./tx-effect.tsx";

export const WELCOME_KEY = "aegis-welcome-dismissed";
export const welcomeDismissed = () => {
  try {
    return window.localStorage.getItem(WELCOME_KEY) === "1";
  } catch {
    return false;
  }
};
export const rememberWelcomeDismissed = () => {
  try {
    window.localStorage.setItem(WELCOME_KEY, "1");
  } catch {
    /* armazenamento indisponível: a recepção só volta a aparecer na próxima visita */
  }
};

export type WelcomePath = "message" | "sign" | "learn" | "direct";

export function Welcome({ onPath, onClose }: { onPath: (p: WelcomePath) => void; onClose: () => void }) {
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <button type="button" className="welcome-close" onClick={onClose} aria-label="Fechar a orientação inicial">
        ×
      </button>
      <h2 id="welcome-title">Investir não precisa ser complicado. Proteger-se também não.</h2>
      <p>
        Você não precisa entender blockchain nem programação. Cole o que recebeu e o AEGIS explica, em português, qual é o risco, o que pode acontecer e o que fazer agora.
        Termos como <Term k="carteira" />, <Term k="token" /> e <Term k="smart-contract" /> têm explicação ao toque.
      </p>
      <p className="welcome-ask">Por onde você quer começar?</p>
      <div className="welcome-paths">
        <button type="button" className="path-btn" onClick={() => onPath("message")}>
          <Icon name="message" size={18} /> <span>Recebi uma mensagem ou um link</span>
        </button>
        <button type="button" className="path-btn" onClick={() => onPath("sign")}>
          <Icon name="key" size={18} /> <span>Pediram para eu pagar ou assinar</span>
        </button>
        <button type="button" className="path-btn" onClick={() => onPath("learn")}>
          <Icon name="shield" size={18} /> <span>Quero aprender a me proteger</span>
        </button>
      </div>
      <button type="button" className="link welcome-direct" onClick={() => onPath("direct")}>
        Já conheço o AEGIS — ir direto ao verificador
      </button>
    </section>
  );
}

/** Ajuda: reabre a recepção e mostra o glossário completo. */
export function HelpGlossary() {
  return (
    <details className="help-glossary">
      <summary>Termos em linguagem simples</summary>
      <GlossaryList />
    </details>
  );
}

const STEPS = ["A solicitação recebida", "O efeito financeiro", "A recomendação e a próxima ação"] as const;
export const GUIDE_TARGET = ["dims", "tx-panel", "verdict"] as const;

/** Etapas explicadas a partir do resultado REAL do núcleo para o caso do bônus. */
export function GuidePanel({ step, s, input, onStep, onFree, onClose }: { step: number; s: Synthesis; input: AssessInput; onStep: (n: number) => void; onFree: () => void; onClose: () => void }) {
  const context = input.kind === "tx" ? input.contextText : undefined;
  const signals = s.indicators.filter((i) => i.severity !== "informativa");
  const rec = recommendationOf(s);
  const t = s.tx ? effectsByTime(s.tx) : null;
  const done = step >= STEPS.length;
  return (
    <section className="guide" aria-labelledby="guide-title" data-guide-step={done ? "fim" : step + 1}>
      <div className="guide-head">
        <h2 id="guide-title">Experiência guiada · caso fictício do bônus</h2>
        <button type="button" className="link" onClick={onClose}>
          Sair da guia
        </button>
      </div>
      <ol className="guide-steps" aria-label="Etapas da experiência guiada">
        {STEPS.map((title, i) => (
          <li key={title} className={i === step ? "is-current" : i < step ? "is-done" : ""} aria-current={i === step ? "step" : undefined}>
            <span className="guide-n">{i + 1}</span> {title}
          </li>
        ))}
      </ol>
      <div className="guide-body" aria-live="polite">
        {step === 0 && (
          <>
            <p>
              Chegou esta mensagem: <q>{context ?? "(sem mensagem)"}</q>. Junto veio um pedido para assinar uma operação com o <Term k="token" /> {s.tx?.contract.symbol ?? ""}.
            </p>
            <p>
              Sinais de <Term k="engenharia-social" /> que as regras encontraram no texto ({signals.length}):
            </p>
            <ul>
              {signals.map((i) => (
                <li key={`${i.ruleId}-${i.evidence}`}>{i.explanation}</li>
              ))}
            </ul>
            <p className="meta">Sinais não provam fraude: indicam que vale parar e conferir. No resultado, eles aparecem destacados em “Quatro dimensões”.</p>
          </>
        )}
        {step === 1 && s.tx && t && (
          <>
            <p>
              <strong>O que pode acontecer:</strong> {plainRisk(s.tx)}
            </p>
            <p>
              <strong>Agora:</strong> {t.now}
            </p>
            <p>
              <strong>Depois:</strong> {t.later}
            </p>
            <p className="meta">
              Isso é um <Term k="approve" />: quem recebe a permissão é o <Term k="spender" />. Para desfazer, existe a <Term k="revogacao-permissao" />, que não devolve o que já tiver sido gasto.
            </p>
          </>
        )}
        {step === 2 && (
          <>
            <p>
              <strong>Qual é o risco:</strong> {rec.reason}
            </p>
            <p>
              <strong>Recomendação:</strong> {rec.label}.
            </p>
            <p>
              <strong>O que fazer agora:</strong> {rec.action}
            </p>
            <p className="meta">O AEGIS não recomenda investimentos: ele mostra o que a assinatura faria e se algo contradiz o registro oficial.</p>
          </>
        )}
        {done && (
          <>
            <p>Você viu os três passos: o pedido, o efeito financeiro e o que fazer. Os mesmos três aparecem em qualquer verificação.</p>
            <div className="guide-actions">
              <button type="button" className="btn-primary" onClick={onFree}>
                <Icon name="shield" size={18} /> Fazer uma verificação livre
              </button>
              <a className="btn-ghost" href="#/anatomia">
                Explorar a Anatomia de uma fraude
              </a>
            </div>
          </>
        )}
      </div>
      {!done && (
        <div className="guide-nav">
          <button type="button" className="btn-ghost" onClick={() => onStep(step - 1)} disabled={step === 0}>
            ← Anterior
          </button>
          <button type="button" className="btn-ghost" onClick={() => onStep(step + 1)}>
            {step === STEPS.length - 1 ? "Concluir" : "Próxima →"}
          </button>
        </div>
      )}
    </section>
  );
}
