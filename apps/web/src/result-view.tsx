/**
 * Detalhes técnicos de uma verificação no registro e comparação de mensagens.
 * Todo conteúdo vindo do usuário ou do registro é renderizado como TEXTO pelo React (escapado);
 * nenhuma API de injeção de HTML é usada e nenhum link é montado a partir da entrada.
 * Testado sem navegador em tools/test/web-xss.test.ts.
 */
import type { VerificationChecks, VerificationResult, VerificationState } from "@aegis/core";
import { Icon, type IconName } from "./icons.tsx";

export const STATE_UI: Record<VerificationState, { icon: IconName; label: string; tone: string }> = {
  RECOGNIZED: { icon: "check", label: "Reconhecido", tone: "ok" },
  UNRECOGNIZED: { icon: "alert", label: "Não reconhecido", tone: "warn" },
  REVOKED: { icon: "revoked", label: "Cancelado", tone: "danger" },
  INVALID: { icon: "invalid", label: "Registro inválido", tone: "danger" },
  STALE: { icon: "stale", label: "Desatualizado", tone: "warn" },
  INCONCLUSIVE: { icon: "inconclusive", label: "Inconclusivo", tone: "neutral" },
};

const CHECK_TEXT = {
  authenticity: {
    label: "Assinatura e integridade",
    VALID: "válidas (autoridade fixada neste verificador)",
    INVALID: "falharam",
    NOT_CHECKED: "não verificadas",
  },
  validity: {
    label: "Validade declarada",
    WITHIN: "dentro do prazo",
    EXPIRED: "expirada",
    INVALID: "datas incoerentes",
    NOT_CHECKED: "não verificada",
  },
  freshness: {
    label: "Atualidade",
    NOT_CONFIRMED_LOCAL: "não confirmada (cenário local, sem fonte externa)",
    NOT_CHECKED: "não verificada",
  },
  rollback: {
    label: "Retrocesso de versão",
    NO_REGRESSION_DETECTED: "nenhum detectado neste navegador (proteção parcial)",
    REGRESSION_DETECTED: "detectado",
    NOT_CHECKED: "não verificado",
  },
} as const;

/** Três situações distintas de correspondência (rules-v1.1, C1) + código sem texto. */
const MATCH_UI = {
  NOT_PROVIDED: { icon: "none", tone: "neutral", label: "Texto não informado", text: "Só o código foi conferido. Compare a mensagem que você recebeu com o texto oficial abaixo." },
  EQUAL: { icon: "check", tone: "ok", label: "Igualdade exata", text: "O texto recebido é idêntico ao comunicado oficial." },
  NORMALIZED_EQUAL: {
    icon: "check",
    tone: "ok",
    label: "Equivalente após normalização permitida",
    text: "Mesmas palavras, números, pontuação e links; difere só em espaços ou quebras de linha. Qualquer outra diferença seria divergência.",
  },
  DIFFERENT: { icon: "revoked", tone: "danger", label: "Divergência real", text: "O texto recebido é DIFERENTE do comunicado oficial. Mensagens adulteradas costumam reaproveitar um código verdadeiro." },
} as const satisfies Record<string, { icon: IconName; tone: string; label: string; text: string }>;

export const fmt = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });

export function MessageComparison({ r }: { r: VerificationResult }) {
  if (!r.notice) return null;
  const m = MATCH_UI[r.notice.messageMatch];
  return (
    <section className={`comparison tone-${m.tone}`} aria-labelledby="comparison-title" data-match={r.notice.messageMatch}>
      <h3 id="comparison-title">
        <Icon name="message" size={18} /> Comparação com o comunicado {r.notice.code}
      </h3>
      <p className="comparison-status">
        <Icon name={m.icon} size={18} /> <strong>{m.label}.</strong> {m.text}
      </p>
      {r.diff && !r.diff.equal && r.notice.messageMatch === "DIFFERENT" && (
        <div className="diff">
          <p>
            <span className="diff-label">Trecho oficial:</span> <mark className="official">{r.diff.officialSegment || "(nada)"}</mark>
          </p>
          <p>
            <span className="diff-label">Trecho recebido:</span> <mark className="received">{r.diff.receivedSegment || "(nada)"}</mark>
          </p>
        </div>
      )}
      <details className="tech" open={r.notice.messageMatch === "NOT_PROVIDED"}>
        <summary>Texto oficial publicado no registro</summary>
        <p className="meta">
          {r.notice.title} · canal: {r.notice.channel} · publicado em {fmt(r.notice.publishedAt)}
        </p>
        <blockquote>{r.notice.text}</blockquote>
      </details>
    </section>
  );
}

function Checks({ c }: { c: VerificationChecks }) {
  const rows = (Object.keys(CHECK_TEXT) as Array<keyof VerificationChecks>).map((k) => {
    const t = CHECK_TEXT[k] as Record<string, string>;
    return [t.label, t[c[k]] ?? c[k]] as const;
  });
  return (
    <div className="checks">
      <h4>Verificações</h4>
      <dl className="kv">
        {rows.map(([label, value]) => (
          <div key={label} className="kv-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Result({ r }: { r: VerificationResult }) {
  const ui = STATE_UI[r.state];
  return (
    <section className={`result tone-${ui.tone}`} aria-label={`Verificação no registro: ${ui.label}`} data-state={r.state} data-subject={r.subject}>
      <h4 className="result-state">
        <Icon name={ui.icon} size={18} /> {ui.label}
        <span className="result-title-text">{r.title}</span>
      </h4>
      <h4>Por quê</h4>
      <ul>
        {r.reasons.map((x) => (
          <li key={x}>{presentReason(x)}</li>
        ))}
      </ul>
      <h4>O que fazer agora</h4>
      <p className="guidance">{r.guidance}</p>
      {r.notice && (
        <dl className="kv">
          <dt>Comunicado oficial com o código {r.notice.code}</dt>
          <dd>existe no registro</dd>
          <dt>A mensagem recebida corresponde a ele?</dt>
          <dd data-match={r.notice.messageMatch}>{MATCH_UI[r.notice.messageMatch].label}</dd>
        </dl>
      )}
      {r.diff && !r.diff.equal && (
        <div className="diff">
          <p>
            Trecho oficial: <mark className="official">{r.diff.officialSegment || "(nada)"}</mark>
          </p>
          <p>
            Trecho recebido: <mark className="received">{r.diff.receivedSegment || "(nada)"}</mark>
          </p>
        </div>
      )}
      <Checks c={r.checks} />
      <dl className="kv">
        {r.canonical && (
          <>
            <dt>Item conferido</dt>
            <dd className="mono">{r.canonical}</dd>
          </>
        )}
        {r.registry && (
          <>
            <dt>Emissor</dt>
            <dd>{r.registry.issuerName}</dd>
            <dt>Versão do registro</dt>
            <dd>{r.registry.registryVersion}</dd>
            <dt>Registro válido de</dt>
            <dd>
              {fmt(r.registry.issuedAt)} até {fmt(r.registry.expiresAt)}
            </dd>
          </>
        )}
        {r.entry && (
          <>
            <dt>Entrada no registro</dt>
            <dd>
              {r.entry.label}
              {r.entry.detail ? ` — ${r.entry.detail}` : ""} (válida até {fmt(r.entry.validUntil)})
            </dd>
          </>
        )}
        <dt>Conferido em</dt>
        <dd>{fmt(r.checkedAt)}</dd>
      </dl>
    </section>
  );
}

/**
 * M-02 (complemento, achado confirmado na validação humana): o núcleo acrescenta uma nota fixa de cenário
 * dizendo "sem âncora em blockchain". O registro da demo ESTÁ ancorado na Sepolia; o que não acontece é a
 * consulta à âncora na verificação local. Só a apresentação é corrigida; o núcleo não é alterado.
 */
const CORE_SCENARIO_NOTE = "Cenário fictício e local: registro de demonstração, sem âncora em blockchain.";
export const SCENARIO_NOTE_UI = "Cenário fictício: registro de demonstração; a âncora do registro na Sepolia só é consultada sob demanda.";
const CORE_FRESHNESS_NOTE = "Atualidade não confirmada por fonte externa (cenário local, sem âncora em blockchain).";
const FRESHNESS_NOTE_UI = "Atualidade não confirmada nesta verificação local: a âncora do registro na Sepolia só é consultada sob demanda.";
export const presentReason = (r: string): string => (r === CORE_SCENARIO_NOTE ? SCENARIO_NOTE_UI : r === CORE_FRESHNESS_NOTE ? FRESHNESS_NOTE_UI : r);
