/**
 * Trust Explorer — central navegável de evidências (também servida como "Para a banca").
 * Os números vêm de ./evidence/banca.json, gerado no build a partir das evidências versionadas
 * (evidence.ts). Nada aqui é demonstração fictícia apresentada como resultado científico.
 * EVM local e Sepolia aparecem com a NATUREZA de cada evidência: execução local registrada (não ao vivo) e
 * publicação em rede de teste pública (ativos fictícios). Métricas da rules-v1.0 não são atribuídas à v1.3.
 */
import { useState } from "react";
import { type EvidenceSummary, fmtDate, showProp, useEvidence } from "./evidence.ts";
import { Icon, type IconName } from "./icons.tsx";

const SCENARIOS: Array<[string, string, string]> = [
  ["Caso do bônus (permissão ilimitada)", "Quem ganharia o direito de gastar, quanto e por quanto tempo", "#/?caso=bonus"],
  ["Anatomia de uma fraude", "Isca → criptografia → sinais → autorização → laboratório → revogação assinada → controle A/B → rollback → incidente → ciência", "#/anatomia"],
  ["Link oficial e link parecido", "Comparação exata no registro assinado", "#/"],
  ["Comunicado verdadeiro, adulterado e reformatado", "Igualdade exata, equivalência de apresentação e divergência", "#/"],
  ["Permissão ilimitada, revogação e função desconhecida", "Transaction Guard: efeito explicado, nada executado", "#/"],
];

/** Limitações declaradas (estado atual; ver docs/RISK_REGISTER.md). */
const LIMITS = [
  "rules-v1.1 a v1.3 sem avaliação independente: as métricas publicadas são da rules-v1.0. A taxa de falsos positivos medida é só da v1.0; a v1.3 tem testes funcionais, regressão e mutação. A campanha independente v13 é validação científica adicional voluntária e segue pendente.",
  "Revocação de sinais de urgência e autoridade ainda baixa na avaliação da v1.0; sinais heurísticos não são prova de fraude.",
  "Execução EVM registrada vale para o token de referência próprio, em rede simulada local; não comprova o comportamento de contratos arbitrários.",
  "Sepolia é rede de teste pública: ativos e contas fictícios. A consulta de atualidade usa um único provedor apto; um segundo provedor independente está pendente.",
  "Rodada qualitativa com seis pessoas; compreensão e tempo de decisão não medidos formalmente.",
  "Entrega (D14): demo pública publicada e homologada, repositório público disponível e vídeo de demonstração produzido; publicação final do pitch e submissão oficial pendentes de confirmação.",
];

const REPRO: Array<[string, string]> = [
  ["Suíte completa (núcleo, laboratório corrigido, interface, integridade)", "npm test"],
  ["Laboratório antes/depois (somente 127.0.0.1)", "npm run test:lab-local"],
  ["Testes de mutação dos controles", "npm run mutation"],
  ["Integridade das regras congeladas", "node --test tools/test/frozen-rules.test.ts"],
  ["Interface local", "npm run preview:web"],
];

type Tab = "visao" | "ciencia" | "laboratorio" | "evm" | "sepolia" | "evidencias" | "metodologia" | "limitacoes" | "matriz";
const TABS: Array<[Tab, string, IconName]> = [
  ["visao", "Visão geral", "shield"],
  ["ciencia", "Ciência", "evidence"],
  ["laboratorio", "Laboratório", "lock"],
  ["evm", "Execução EVM", "hash"],
  ["sepolia", "Sepolia", "link"],
  ["evidencias", "Evidências", "file"],
  ["metodologia", "Metodologia", "key"],
  ["limitacoes", "Limitações", "stale"],
  ["matriz", "Matriz D01–D14", "check"],
];
/** Abas antigas continuam abrindo algo coerente (links compartilhados). */
const ALIAS: Record<string, Tab> = { incidente: "evidencias", reproduzir: "metodologia" };

export function BancaPage() {
  const { data, error } = useEvidence();
  // Link direto para uma aba (#/evidencias/<aba>); só abas conhecidas são aceitas.
  const [tab, setTab] = useState<Tab>(() => {
    const seg = window.location.hash.split("/")[2] ?? "";
    return (TABS.find(([t]) => t === seg)?.[0] ?? ALIAS[seg] ?? "visao") as Tab;
  });
  return (
    <div className="banca explorer">
      <header className="page-head">
        <p className="eyebrow">Trust Explorer · para a banca</p>
        <h1>A confiança não se presume. Se comprova.</h1>
        <p className="lead">
          O AEGIS ajuda o investidor a conferir, antes de agir, se um link, carteira, comunicado, PDF ou transação vem da instituição, se o registro é válido, se há
          sinais de manipulação e o que uma assinatura autorizaria. Quatro dimensões de segurança. Nenhuma compensa a outra.
        </p>
      </header>

      <div className="tabs" role="tablist" aria-label="Seções do Trust Explorer">
        {TABS.map(([t, label, icon], i) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            tabIndex={tab === t ? 0 : -1}
            className={`tab${tab === t ? " is-on" : ""}`}
            onClick={() => setTab(t)}
            onKeyDown={(e) => {
              const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
              if (n === null) return;
              e.preventDefault();
              const next = TABS[(n + TABS.length) % TABS.length]?.[0] as Tab;
              setTab(next);
              document.getElementById(`tab-${next}`)?.focus();
            }}
          >
            <Icon name={icon} size={16} /> {label}
          </button>
        ))}
      </div>

      {error && (
        <p className="card tone-neutral" role="status">
          Resumo de evidências indisponível nesta cópia (arquivo gerado no build). Consulte docs/EP03_EVALUATION_REPORT.md.
        </p>
      )}
      {!data && !error && <p role="status">Carregando evidências…</p>}

      {data && (
        <section className="card tab-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === "visao" && <Overview data={data} />}
          {tab === "ciencia" && <Science data={data} />}
          {tab === "laboratorio" && <Lab data={data} />}
          {tab === "evm" && <Evm data={data} />}
          {tab === "sepolia" && <Sepolia data={data} />}
          {tab === "evidencias" && (
            <>
              <Evidences data={data} />
              <Incident data={data} />
            </>
          )}
          {tab === "metodologia" && (
            <>
              <Methodology />
              <Repro />
            </>
          )}
          {tab === "limitacoes" && <Limits />}
          {tab === "matriz" && <Matrix data={data} />}
        </section>
      )}

    </div>
  );
}

function Overview({ data }: { data: EvidenceSummary }) {
  return (
    <>
      <h2>
        <Icon name="arrow" /> Por onde começar
      </h2>
      <ul className="scenario-list">
        {SCENARIOS.map(([t, d, href]) => (
          <li key={t}>
            <a href={href} className="scenario-card">
              <strong>{t}</strong>
              <span>{d}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="metric-grid">
        <div className="metric">
          <p className="metric-label">Golpes sintéticos com alerta (rules-v1.0)</p>
          <p className="metric-value">{showProp(data.evaluation.sensitivityGlobal)}</p>
        </div>
        <div className="metric">
          <p className="metric-label">Golpes classificados como OK</p>
          <p className="metric-value">{showProp(data.evaluation.falseReassurance)}</p>
        </div>
        <div className="metric">
          <p className="metric-label">Laboratório antes/depois</p>
          <p className="metric-value">
            {data.lab.pass}/{data.lab.checks} verificações
          </p>
        </div>
        <div className="metric">
          <p className="metric-label">rules-v1.3 · mutantes detectados</p>
          <p className="metric-value">{data.rulesV11.mutants}</p>
        </div>
      </div>
      <p className="meta">Fonte: {data.generatedFrom}. Empresa, carteiras e comunicados fictícios, em cenário local.</p>
    </>
  );
}

function Science({ data }: { data: EvidenceSummary }) {
  const e = data.evaluation;
  return (
    <>
      <h2>
        <Icon name="evidence" /> Avaliação científica — {e.rules}
      </h2>
      <p className="meta">
        Protocolo {e.protocol} · execução única em {fmtDate(e.timestamp)} · {e.n} casos sintéticos reservados · arquivo sha256 <span className="mono">{e.evalFileSha256.slice(0, 16)}…</span>
      </p>
      <div className="table-wrap">
        <table>
          <caption>Matriz de confusão (contagens brutas)</caption>
          <thead>
            <tr>
              <th scope="col">Rótulo \ saída</th>
              {["OK", "ALERTA", "PERIGO", "ABSTEM"].map((o) => (
                <th key={o} scope="col">
                  {o}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(e.confusionMatrix).map(([label, row]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {["OK", "ALERTA", "PERIGO", "ABSTEM"].map((o) => (
                  <td key={o}>{row[o]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="kv">
        <dt>Maliciosos com alerta (sensibilidade global)</dt>
        <dd>{showProp(e.sensitivityGlobal)}</dd>
        <dt>Maliciosos classificados como OK</dt>
        <dd>{showProp(e.falseReassurance)}</dd>
        <dt>Alertas inadequados em legítimos</dt>
        <dd>{showProp(e.legitimateAlertsInadequate)}</dd>
        <dt>Respostas dentro das aceitáveis</dt>
        <dd>{showProp(e.acceptableAccuracy)}</dd>
        <dt>Acerto exato</dt>
        <dd>{showProp(e.exactAccuracy)}</dd>
        <dt>Revocação dos sinais de engenharia social</dt>
        <dd>{showProp(e.seRecall)}</dd>
      </dl>
      <p className="callout tone-warn">
        <Icon name="alert" size={18} /> As rules-v1.1 a v1.3 (commit {data.rulesV11.commit}) corrigiram classes de falha depois desta avaliação e <strong>não foram avaliadas</strong> em conjunto independente. Suíte automatizada da versão publicada (commit {data.rulesV11.testsCommit}, {fmtDate(data.rulesV11.testsTimestamp)}): {data.rulesV11.tests.join(" · ")}. A contagem de {data.rulesV11.historicalTests} testes é da suíte anterior da EP-04 (commit {data.rulesV11.commit}), mantida como evidência histórica.
      </p>
      <p className="callout">
        <Icon name="evidence" size={18} /> <strong>Requisito do desafio (D11) atendido, com ressalva metodológica:</strong> heurísticas antiphishing implementadas e testadas (testes unitários das heurísticas, controles negativos, regressão e mutação na rules-v1.3). A taxa de falsos positivos foi medida <strong>exclusivamente na rules-v1.0</strong>; a rules-v1.3 não tem taxa de falsos positivos cientificamente medida. A campanha independente v13 é validação científica adicional voluntária, ainda pendente.
      </p>
      <ul className="limits">
        {e.limitations.map((l) => (
          <li key={l}>{l}</li>
        ))}
        <li>Casos e regras gerados pela mesma família de modelos; rótulos sem revisão humana independente.</li>
      </ul>
    </>
  );
}

function Lab({ data }: { data: EvidenceSummary }) {
  return (
    <>
      <h2>
        <Icon name="lock" /> Laboratório próprio — antes e depois
      </h2>
      <p>
        {data.lab.scenario}: {data.lab.pass}/{data.lab.checks} verificações aprovadas (commit {data.lab.commit}, {fmtDate(data.lab.timestamp)}). Executado somente em
        127.0.0.1 com dados descartáveis; a versão vulnerável não é publicada.
      </p>
      <div className="table-wrap">
        <table>
          <caption>Verificações registradas</caption>
          <thead>
            <tr>
              <th scope="col">Verificação</th>
              <th scope="col">Resultado</th>
              <th scope="col">Detalhe</th>
            </tr>
          </thead>
          <tbody>
            {data.lab.rows.map((r) => (
              <tr key={r.check}>
                <th scope="row">{r.check}</th>
                <td>
                  <span className={`status-pill tone-${r.status === "PASS" ? "ok" : "bad"}`}>{r.status === "PASS" ? "aprovada" : "falhou"}</span>
                </td>
                <td>{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Incident({ data }: { data: EvidenceSummary }) {
  return (
    <>
      <h2>
        <Icon name="stale" /> Exercício de incidente (30 minutos)
      </h2>
      <p className="meta">
        {data.incident.scenario} · commit {data.incident.commit} · {fmtDate(data.incident.timestamp)}
      </p>
      <ol className="timeline">
        {data.incident.steps.map((s) => (
          <li key={s.check} className={s.status === "PASS" ? "tone-ok" : "tone-bad"}>
            <span className="tl-dot" aria-hidden="true" />
            <p className="tl-title">{s.check}</p>
            <p className="meta">{s.detail}</p>
          </li>
        ))}
      </ol>
      <ul className="limits">
        {data.incident.limitations.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </>
  );
}

function Matrix({ data }: { data: EvidenceSummary }) {
  return (
    <>
      <h2>
        <Icon name="hash" /> Matriz de entregas D01–D14
      </h2>
      <div className="table-wrap">
        <table>
          <caption>Status com base em evidência versionada</caption>
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Entrega</th>
              <th scope="col">Prioridade</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.matrix.map((m) => (
              <tr key={m.id}>
                <th scope="row">{m.id}</th>
                <td>{m.title}</td>
                <td>{m.priority}</td>
                <td>
                  <span className={`status-pill tone-${m.status === "CONCLUÍDO" ? "ok" : m.status === "PENDENTE" ? "none" : "warn"}`}>{m.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Repro() {
  return (
    <>
      <h2>
        <Icon name="key" /> Reproduzir localmente
      </h2>
      <p>Tudo roda na máquina do avaliador, sem serviços externos, com dados fictícios.</p>
      <dl className="kv">
        {REPRO.map(([what, cmd]) => (
          <div key={cmd} className="kv-row">
            <dt>{what}</dt>
            <dd className="mono">{cmd}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Limits() {
  return (
    <>
      <h2>
        <Icon name="stale" /> Limitações declaradas
      </h2>
      <ul className="plain-list">
        {LIMITS.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className="meta">
        Validação com pessoas:{" "}
        <a href="https://github.com/BhrunoLoth/aegis-hacklab-glina-2026/blob/main/docs/AEGIS_HUMAN_VALIDATION_REPORT.md" target="_blank" rel="noopener noreferrer">
          relatório da rodada qualitativa com seis pessoas
        </a>{" "}
        (amostra pequena e de conveniência; gravações não publicadas por conterem dados pessoais).
      </p>
      <p className="meta">Nenhuma destas limitações é escondida na interface do investidor: cada resultado traz as ressalvas que se aplicam a ele.</p>
    </>
  );
}

function Evm({ data }: { data: EvidenceSummary }) {
  const e = data.evm;
  if (!e) return <p className="meta">Registro de execução EVM ausente nesta cópia.</p>;
  return (
    <>
      <h2>
        <Icon name="hash" /> Execução EVM local registrada
      </h2>
      <p className="model-label">
        <Icon name="evidence" size={14} /> Evidência registrada: não é execução ao vivo nem estado de blockchain pública.
      </p>
      <p className="meta">
        {e.engine} · solc {e.compiler} · commit {e.commit} · {fmtDate(e.timestamp)} · bytecode = artefato: {e.runtimeMatchesArtifact ? "sim" : "não"}
      </p>
      <p>
        {e.summary.agreements}/{e.summary.cases} casos com o efeito observado igual ao modelo semântico; divergências: {e.summary.divergences.length === 0 ? "nenhuma" : e.summary.divergences.join(", ")}.
      </p>
      <div className="table-wrap">
        <table>
          <caption>Casos executados (recibo da rede simulada)</caption>
          <thead>
            <tr>
              <th scope="col">Caso</th>
              <th scope="col">Chamada</th>
              <th scope="col">Recibo</th>
              <th scope="col">Gás</th>
              <th scope="col">Modelo × EVM</th>
            </tr>
          </thead>
          <tbody>
            {e.cases.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.id}</th>
                <td>{c.title}</td>
                <td>{c.status === "success" ? "confirmada" : "rejeitada (revert)"}</td>
                <td className="mono">{c.gasUsed}</td>
                <td>
                  <span className={`status-pill tone-${c.agrees ? "ok" : "bad"}`}>{c.agrees ? "concordam" : "divergem"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="limits">
        {e.limitations.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </>
  );
}

function Sepolia({ data }: { data: EvidenceSummary }) {
  const p = data.sepolia;
  if (!p) return <p className="meta">Registro da publicação na Sepolia ausente nesta cópia.</p>;
  const o = p.freshness.observed;
  return (
    <>
      <h2>
        <Icon name="link" /> Publicação na Sepolia (rede de teste)
      </h2>
      <p className="meta">{p.label}</p>
      <dl className="kv">
        <dt>Contrato do registro</dt>
        <dd className="mono break">{p.registry ?? "—"}</dd>
        <dt>Token de referência</dt>
        <dd className="mono break">{p.token ?? "—"}</dd>
        <dt>Versão ancorada</dt>
        <dd>
          versão {p.anchored.registryVersion} · digest <span className="mono break">{p.anchored.manifestHash}</span>
        </dd>
        <dt>Atualidade observada</dt>
        <dd>
          {p.freshness.freshness}
          {o ? ` · bloco finalizado ${o.block} · versão corrente ${o.currentVersion} · via ${o.providers.join(", ")}` : ""}. Vale para essa rede e esse bloco; não é frescor absoluto.
        </dd>
      </dl>
      <div className="table-wrap">
        <table>
          <caption>Transações registradas (executadas uma única vez pelo participante)</caption>
          <thead>
            <tr>
              <th scope="col">Operação</th>
              <th scope="col">Bloco</th>
              <th scope="col">Transação</th>
            </tr>
          </thead>
          <tbody>
            {p.operations.map((op) => (
              <tr key={op.id}>
                <th scope="row">{op.id}</th>
                <td className="mono">{op.blockNumber}</td>
                <td className="mono break">{op.txHash}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap">
        <table>
          <caption>Atestação somente leitura ({fmtDate(p.attestation.timestamp)})</caption>
          <thead>
            <tr>
              <th scope="col">Verificação</th>
              <th scope="col">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {p.attestation.rows.map((r) => (
              <tr key={r.check}>
                <th scope="row">{r.check}</th>
                <td>
                  <span className={`status-pill tone-${r.status === "PASS" ? "ok" : "bad"}`}>{r.status === "PASS" ? "aprovada" : "falhou"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="limits">
        {p.attestation.limitations.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </>
  );
}

function Evidences({ data }: { data: EvidenceSummary }) {
  const b = data.browser;
  return (
    <>
      <h2>
        <Icon name="file" /> Evidências versionadas
      </h2>
      <dl className="kv">
        <dt>Laboratório antes/depois</dt>
        <dd>
          {data.lab.pass}/{data.lab.checks} verificações · commit {data.lab.commit}
        </dd>
        <dt>Suíte automatizada (node:test)</dt>
        <dd>
          {data.rulesV11.testsPassed}/{data.rulesV11.testsRun} aprovados · commit {data.rulesV11.testsCommit} · {fmtDate(data.rulesV11.testsTimestamp)}. Suíte anterior da EP-04 ({data.rulesV11.historicalTests} testes, commit {data.rulesV11.commit}): evidência histórica.
        </dd>
        <dt>Testes de mutação (controles)</dt>
        <dd>{data.rulesV11.mutants} mutantes detectados</dd>
        {data.evm && (
          <>
            <dt>EVM local registrada</dt>
            <dd>
              {data.evm.summary.agreements}/{data.evm.summary.cases} casos concordam com o modelo
            </dd>
          </>
        )}
        {data.sepolia && (
          <>
            <dt>Sepolia (atestação)</dt>
            <dd>
              {data.sepolia.attestation.rows.filter((r) => r.status === "PASS").length}/{data.sepolia.attestation.rows.length} verificações aprovadas
            </dd>
          </>
        )}
        {b && (
          <>
            <dt>Testes de navegador (Playwright)</dt>
            <dd>
              {b.pass} aprovados, {b.failed} reprovados, {b.skipped} pulados por condição declarada (de {b.total} testes) · commit {b.commit} · {fmtDate(b.timestamp)}. As {b.failed} reprovações registradas eram texto antigo da nota de cenário nos testes, ajustados depois no commit ab2c7b0; a reexecução não consta deste arquivo de evidência.
            </dd>
          </>
        )}
      </dl>
      <p className="meta">Fonte: {data.generatedFrom}. Os arquivos completos ficam em evidence/ no repositório.</p>
    </>
  );
}

function Methodology() {
  return (
    <>
      <h2>
        <Icon name="key" /> Metodologia
      </h2>
      <ol className="plain-list">
        <li>
          <strong>Procedência:</strong> comparação exata do item com o registro assinado (assinatura EIP-712) da instituição fictícia; nada parecido é considerado igual.
        </li>
        <li>
          <strong>Validade e atualidade:</strong> assinatura, prazo e proteção contra regressão de versão são conferidos no dispositivo; a versão corrente pode ser
          observada, sob demanda, no contrato publicado na Sepolia.
        </li>
        <li>
          <strong>Engenharia social:</strong> regras determinísticas e congeladas (rules-v1.3) apontam indícios com o trecho encontrado; não há classificador
          estatístico nem pontuação agregada.
        </li>
        <li>
          <strong>Autorização financeira:</strong> decodificação local da transação (ERC-20), modelo semântico do efeito e evidência registrada de execução EVM
          local; nada é transmitido.
        </li>
      </ol>
      <p>Nenhuma dimensão compensa outra: a síntese não funde as quatro num selo único nem numa pontuação (política em docs/human-shield/POLITICA_SINTESE.md).</p>
    </>
  );
}
