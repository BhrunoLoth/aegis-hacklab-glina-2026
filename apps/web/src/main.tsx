/**
 * AEGIS v3.2 — interface do investidor (direção "Égide em Quatro Faces").
 * Toda verificação consome o núcleo real (@aegis/core): nenhuma resposta fixa de protótipo.
 * Nada é aberto, executado ou enviado; a URL colada nunca é acessada.
 */
import {
  type AssessInput,
  assess,
  type DetectedKind,
  detectInput,
  MAX_DOCUMENT_BYTES,
  type Synthesis,
  type TrustedConfig,
  type VerificationResult,
  verify,
  WALLET_USE_TEXT,
  type WalletUse,
} from "@aegis/core";
import { type FormEvent, lazy, StrictMode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AssessmentView, DocumentView } from "./assessment-view.tsx";
import { GuidePanel, HelpGlossary, rememberWelcomeDismissed, Welcome, type WelcomePath, welcomeDismissed } from "./guide.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { browserCheckpointStore, fetchRegistry } from "./registry-client.ts";
import networkConfig from "./network-config.json" with { type: "json" };
import trustRoot from "./trust-root.json" with { type: "json" };

// Rotas secundárias carregadas sob demanda (divisão de código por rota; mesma origem).
const AnatomyPage = lazy(() => import("./anatomy.tsx").then((m) => ({ default: m.AnatomyPage })));
const BancaPage = lazy(() => import("./banca.tsx").then((m) => ({ default: m.BancaPage })));

const CONFIG = trustRoot as TrustedConfig;
/** Reabertura da recepção pela Ajuda (evento local; se a pessoa estiver em outra rota, volta ao verificador). */
const WELCOME_EVENT = "aegis:welcome";
let welcomeRequested = false;
function reopenWelcome(e: { currentTarget: HTMLElement }) {
  e.currentTarget.closest("details")?.removeAttribute("open");
  if (!/^#\/?($|\?)/.test(window.location.hash) && window.location.hash !== "") {
    welcomeRequested = true;
    window.location.hash = "#/";
  }
  window.dispatchEvent(new Event(WELCOME_EVENT));
}
/** A consulta opcional de atualidade em rede está ativada nesta cópia? (se sim, o cabeçalho não pode prometer operação sem rede) */
const NET_ON = Boolean(networkConfig.enabled);
const checkpoints = browserCheckpointStore();
const deps = () => ({ config: CONFIG, fetchRegistry, checkpoints });

type Mode = "auto" | "url" | "wallet" | "notice" | "document" | "tx";

const MODES: Array<[Mode, string, IconName]> = [
  ["auto", "Automático", "shield"],
  ["url", "Link", "link"],
  ["wallet", "Carteira", "wallet"],
  ["notice", "Código ou mensagem", "message"],
  ["document", "PDF", "file"],
  ["tx", "Transação", "key"],
];

const NETWORKS: Array<[number, string]> = [
  [1, "Ethereum"],
  [11155111, "Sepolia (rede de teste)"],
  [137, "Polygon"],
  [31337, "Rede local de desenvolvimento"],
];

const DETECTED_LABEL: Record<DetectedKind, string> = {
  url: "link",
  wallet: "carteira",
  code: "código de comunicado",
  message: "mensagem",
  empty: "—",
};

const EXAMPLES: Array<[string, string, Mode]> = [
  ["Portal oficial", "https://portal.aurora-invest.example/investidor", "auto"],
  ["Endereço parecido", "https://portal.aurora-lnvest.example/investidor", "auto"],
  ["Subdomínio não autorizado", "https://app.portal.aurora-invest.example/investidor", "auto"],
  ["Campanha cancelada", "https://promo.aurora-invest.example/campanha-2026", "auto"],
  ["Link com usuário embutido", "https://portal.aurora-invest.example@golpe.example/investidor", "auto"],
  ["Carteira oficial (Sepolia, aporte)", "0x8bdC9984149A40e4F387ABec7f49b9F5101dfAF0", "auto"],
  ["Código de comunicado", "AUR-7K2M-Q9PX", "auto"],
  [
    "Mensagem adulterada com código verdadeiro",
    "Aurora Investimentos informa: a assembleia de cotistas do fundo Aurora Renda (fictício) será realizada em 15/12/2026, às 10h, pelo link https://aurora-assembleia.example/votar.\nNão solicitamos senhas, códigos ou transferências por e-mail.\nCódigo: AUR-7K2M-Q9PX",
    "auto",
  ],
  [
    "Mensagem com pressão e pedido de senha",
    "AURORA: seu acesso será BLOQUEADO em 2 horas. Confirme sua senha em https://aurora-seguranca.example/confirmar para evitar o bloqueio.",
    "auto",
  ],
  [
    "Mensagem citando carteira não registrada",
    "Bom dia! Conforme combinado, o aporte deste mês vai para a carteira 0x3c9e0b5d1f7a24c6e8b4d0a2f5e7c9b1d3f5a7c9 (rede Sepolia). Obrigado.",
    "auto",
  ],
  ["Comunicado cancelado", "AUR-3HWD-8T4C", "auto"],
];

const TOKEN = "0x40b6c7B256386b4E53b9bA12f302AA892d132e42";
const INVESTOR = "0x96A84543D4B35e1d4f137e39CD79df36557aeADA";
const TX_EXAMPLES: Array<[string, { to: string; data: string; context?: string }]> = [
  ["Transferir 1.500,00 aBRL para a carteira oficial", { to: TOKEN, data: "0xa9059cbb0000000000000000000000008bdc9984149a40e4f387abec7f49b9f5101dfaf00000000000000000000000000000000000000000000000000000000059682f00" }],
  [
    "Permissão ILIMITADA para endereço desconhecido",
    {
      to: TOKEN,
      data: "0x095ea7b3000000000000000000000000739a292236698dbe06c6b83880b09cad8fac3bcdffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
      context: "Parabéns! Assine a transação nos próximos 10 minutos para liberar seu bônus.",
    },
  ],
  ["Revogar permissão do contrato de custódia (approve 0)", { to: TOKEN, data: "0x095ea7b300000000000000000000000007fe4b691beab7da81770221bb10d79018a764410000000000000000000000000000000000000000000000000000000000000000" }],
  ["Permitir 2.000,00 aBRL à custódia (dentro do teto)", { to: TOKEN, data: "0x095ea7b300000000000000000000000007fe4b691beab7da81770221bb10d79018a764410000000000000000000000000000000000000000000000000000000077359400" }],
  ["Função desconhecida em contrato não registrado", { to: "0x739a292236698DBe06C6B83880B09CAd8fAc3bCd", data: "0x8f3a6b210000000000000000000000000000000000000000000000000000000000000001" }],
];

interface Checked {
  kind: string;
  value: string;
  context?: string;
}
interface Scenario {
  label: string;
  kind: string;
  value?: string;
  tx?: { to: string; data: string; context?: string };
}
const KIND_OF: Record<DetectedKind, string> = { url: "Link", wallet: "Carteira", code: "Código", message: "Mensagem", empty: "—" };
/** Os mesmos exemplos fictícios do formulário; o rótulo é o TIPO de entrada, nunca um resultado pré-calculado. */
const SCENARIO_LIB: Scenario[] = [
  ...TX_EXAMPLES.map(([label, tx]) => ({ label, kind: "Transação", tx })),
  ...EXAMPLES.map(([label, value]) => ({ label, kind: KIND_OF[detectInput(value).kind], value })),
];

type Outcome = { kind: "assessment"; s: Synthesis; input: AssessInput } | { kind: "verification"; r: VerificationResult };

type ParsedTx = { ok: true; to: string; data: string; from?: string; chainId: number } | { ok: false; error: string };

/**
 * Lê a solicitação de assinatura colada (objeto JSON no formato de eth_sendTransaction, ou uma
 * lista com um objeto). Só extrai campos: nada é executado nem enviado; o núcleo valida o resto.
 */
export function parseTxRequest(text: string): ParsedTx {
  const t = text.trim();
  if (!t) return { ok: false, error: "vazio" };
  let v: unknown;
  try {
    v = JSON.parse(t);
  } catch {
    return { ok: false, error: "não é um objeto JSON." };
  }
  if (Array.isArray(v)) v = v[0];
  if (typeof v !== "object" || v === null) return { ok: false, error: "não é um objeto JSON." };
  const o = v as Record<string, unknown>;
  const data = typeof o.data === "string" ? o.data : typeof o.input === "string" ? o.input : "";
  if (typeof o.to !== "string" || !o.to) return { ok: false, error: "falta o campo “to” (contrato chamado)." };
  if (!data) return { ok: false, error: "falta o campo “data” (dados da chamada)." };
  const rawChain = o.chainId;
  const chainId =
    typeof rawChain === "number" ? rawChain : typeof rawChain === "string" ? (rawChain.startsWith("0x") ? Number.parseInt(rawChain, 16) : Number(rawChain)) : 11155111;
  return { ok: true, to: o.to, data, chainId: Number.isFinite(chainId) ? chainId : Number.NaN, ...(typeof o.from === "string" ? { from: o.from } : {}) };
}

type Theme = "auto" | "dark" | "light";

function useHashRoute(): string {
  const read = () => {
    const h = window.location.hash;
    if (h.startsWith("#/banca") || h.startsWith("#/evidencias")) return "evidencias";
    if (h.startsWith("#/anatomia")) return "anatomia";
    return "home";
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      if (!window.location.hash.startsWith("#main")) setRoute(read());
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const t = window.localStorage.getItem("aegis-theme");
    return t === "dark" || t === "light" ? t : "auto";
  });
  useEffect(() => {
    if (theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  const toggle = () => {
    const current = theme === "auto" ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
    const next: Theme = current === "dark" ? "light" : "dark";
    window.localStorage.setItem("aegis-theme", next);
    setTheme(next);
  };
  return [theme, toggle];
}

function Brand() {
  return (
    <a className="brand" href="#/" aria-label="AEGIS, página inicial">
      <img className="brand-on-dark" src="./brand/aegis-lockup-horizontal-dark.svg" alt="" width="165" height="36" />
      <img className="brand-on-light" src="./brand/aegis-lockup-horizontal-light.svg" alt="" width="165" height="36" />
    </a>
  );
}

function Verifier() {
  const [mode, setMode] = useState<Mode>("auto");
  const [value, setValue] = useState("");
  const [chainId, setChainId] = useState<string>("");
  const [use, setUse] = useState<WalletUse | "">("");
  const [file, setFile] = useState<File | null>(null);
  const [txTo, setTxTo] = useState("");
  const [txFrom, setTxFrom] = useState(INVESTOR);
  const [txData, setTxData] = useState("");
  const [txContext, setTxContext] = useState("");
  const [txRequest, setTxRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  /** Toda mudança material invalida o resultado anterior e qualquer resposta ainda em voo. */
  const requestId = useRef(0);
  const changed = (): false => {
    requestId.current++;
    setOutcome(null);
    setCollapsed(false);
    setBusy(false);
    setGuideStep(null);
    return false;
  };
  // Primeira experiência opcional e experiência guiada (só apresentação; resultados reais do núcleo).
  // Link direto de demonstração (#/?caso=bonus) não recebe a recepção; a Ajuda sempre pode reabri-la.
  const [showWelcome, setShowWelcome] = useState(() => (!welcomeDismissed() && window.location.hash !== "#/?caso=bonus") || welcomeRequested);
  const [welcomeReopened, setWelcomeReopened] = useState(() => welcomeRequested);
  useEffect(() => {
    welcomeRequested = false;
  }, []);
  const [guideStep, setGuideStep] = useState<number | null>(null);
  useEffect(() => {
    const on = () => {
      setShowWelcome(true);
      setWelcomeReopened(true);
    };
    window.addEventListener(WELCOME_EVENT, on);
    return () => window.removeEventListener(WELCOME_EVENT, on);
  }, []);
  const focusSoon = (sel: string) => window.requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());
  const closeWelcome = () => {
    rememberWelcomeDismissed();
    setShowWelcome(false);
  };
  const onWelcomePath = (p: WelcomePath) => {
    closeWelcome();
    if (p === "message") {
      changed();
      setMode("auto");
      focusSoon("#value");
    } else if (p === "sign") {
      changed();
      setMode("tx");
      focusSoon("#tx-request");
    } else if (p === "learn") {
      runFeatured();
      setGuideStep(0);
    } else {
      focusSoon("#value");
    }
  };
  // A etapa da guia destaca a parte correspondente do resultado (sem rolar no celular, onde a guia vem depois do resultado).
  useEffect(() => {
    document.querySelectorAll(".guide-focus").forEach((el) => el.classList.remove("guide-focus"));
    if (guideStep === null || guideStep > 2 || !outcome) return;
    const el = document.querySelector<HTMLElement>([".dims", "section.tx-panel", ".verdict"][guideStep] as string);
    if (!el) return;
    el.classList.add("guide-focus");
    if (window.matchMedia("(min-width: 1100px)").matches) el.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [guideStep, outcome]);
  const txParsed = useMemo(() => parseTxRequest(txRequest), [txRequest]);

  const detection = useMemo(() => detectInput(value), [value]);
  const effective: Mode =
    mode !== "auto"
      ? mode
      : detection.kind === "wallet"
        ? "wallet"
        : detection.kind === "code" || detection.kind === "message"
          ? "notice"
          : "url";

  useEffect(() => {
    if (outcome && !busy) resultRef.current?.querySelector<HTMLElement>("#result-title")?.focus();
  }, [outcome, busy]);

  async function runAssess(input: AssessInput) {
    const id = ++requestId.current;
    setOutcome(null);
    setBusy(true);
    try {
      const s = await assess(input, deps());
      if (id !== requestId.current) return; // resposta obsoleta (entrada mudou ou nova consulta)
      setOutcome({ kind: "assessment", s, input });
      setChecked(summaryOf(input));
      setCollapsed(true);
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }

  function summaryOf(input: AssessInput): Checked {
    const cut = (t: string, n = 140) => (t.length > n ? `${t.slice(0, n)}…` : t);
    const ctx = (t?: string) => (t?.trim() ? { context: cut(t.replace(/\s+/g, " "), 160) } : {});
    switch (input.kind) {
      case "url":
        return { kind: "Link", value: cut(input.url) };
      case "wallet":
        return { kind: "Carteira", value: input.address, ...ctx(input.contextText) };
      case "code_message":
        return { kind: "Código", value: input.code, ...ctx(input.text) };
      case "message":
        return { kind: "Mensagem", value: cut(input.text.replace(/\s+/g, " "), 200) };
      case "tx":
        return { kind: "Transação", value: `Contrato ${input.tx.to.slice(0, 6)}…${input.tx.to.slice(-4)} · rede ${input.tx.chainId}`, ...ctx(input.contextText) };
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (effective === "document") {
      if (!file) return;
      // Leitura local e limitada: no máximo 20 MB + 1 byte (o núcleo recusa acima do limite).
      // O arquivo nunca é enviado, aberto, renderizado ou interpretado.
      const id = ++requestId.current;
      setOutcome(null);
      const bytes = new Uint8Array(await file.slice(0, MAX_DOCUMENT_BYTES + 1).arrayBuffer());
      setBusy(true);
      try {
        const r = await verify({ kind: "document", bytes, fileName: file.name }, deps());
        if (id !== requestId.current) return;
        setOutcome({ kind: "verification", r });
        setChecked({ kind: "PDF", value: file.name });
        setCollapsed(true);
      } finally {
        if (id === requestId.current) setBusy(false);
      }
      return;
    }
    if (effective === "tx") {
      const fromRequest = txRequest.trim() ? txParsed : null;
      if (fromRequest && !fromRequest.ok) return;
      await runAssess({
        kind: "tx",
        tx: fromRequest?.ok
          ? { chainId: fromRequest.chainId, from: (fromRequest.from ?? txFrom).trim(), to: fromRequest.to.trim(), value: "0", data: fromRequest.data.trim() }
          : { chainId: Number(chainId || 11155111), from: txFrom.trim(), to: txTo.trim(), value: "0", data: txData.trim() },
        ...(txContext.trim() ? { contextText: txContext } : {}),
      });
      return;
    }
    if (effective === "wallet") {
      await runAssess({
        kind: "wallet",
        address: value.trim(),
        chainId: chainId ? Number(chainId) : null,
        ...(use ? { use } : {}),
      });
      return;
    }
    if (effective === "notice") {
      const asCode = detectInput(value).kind === "code";
      await runAssess(asCode ? { kind: "code_message", code: value, text: "" } : { kind: "message", text: value });
      return;
    }
    await runAssess({ kind: "url", url: value });
  }

  /** Caso em destaque (fictício): bônus de fim de ano + permissão ilimitada. Usa o exemplo existente. */
  const runFeatured = () => {
    const ex = TX_EXAMPLES[1]?.[1];
    if (!ex) return;
    changed();
    setMode("tx");
    setTxRequest(JSON.stringify({ chainId: 11155111, from: INVESTOR, to: ex.to, data: ex.data }, null, 2));
    setTxContext(ex.context ?? "");
    void runAssess({ kind: "tx", tx: { chainId: 11155111, from: INVESTOR, to: ex.to, value: "0", data: ex.data }, ...(ex.context ? { contextText: ex.context } : {}) });
  };
  // Link direto para o caso (somente o identificador permitido; qualquer outro parâmetro é ignorado).
  useEffect(() => {
    if (window.location.hash === "#/?caso=bonus") runFeatured();
    // L-01: o link do caso também funciona quando o endereço muda na mesma página (sem recarregar).
    const onHash = () => {
      if (window.location.hash === "#/?caso=bonus") runFeatured();
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  /** Biblioteca compacta: carrega o cenário fictício e verifica na hora (mesmo caminho do formulário). */
  const runScenario = (sc: Scenario) => {
    changed();
    if (sc.tx) {
      setMode("tx");
      setTxRequest(JSON.stringify({ chainId: 11155111, from: INVESTOR, to: sc.tx.to, data: sc.tx.data }, null, 2));
      setTxContext(sc.tx.context ?? "");
      void runAssess({ kind: "tx", tx: { chainId: 11155111, from: INVESTOR, to: sc.tx.to, value: "0", data: sc.tx.data }, ...(sc.tx.context ? { contextText: sc.tx.context } : {}) });
      return;
    }
    const v = sc.value ?? "";
    const k = detectInput(v).kind;
    setMode("auto");
    setValue(v);
    if (k === "wallet") {
      setChainId("11155111");
      setUse("deposit");
      void runAssess({ kind: "wallet", address: v.trim(), chainId: 11155111, use: "deposit" });
    } else if (k === "code") void runAssess({ kind: "code_message", code: v, text: "" });
    else if (k === "message") void runAssess({ kind: "message", text: v });
    else void runAssess({ kind: "url", url: v });
  };

  const checkEmbedded = (u: string) => {
    setMode("url");
    setValue(u);
    void runAssess({ kind: "url", url: u });
  };

  const featured = !outcome && !busy && (
        <section className="featured-case" aria-labelledby="featured-title">
          <div>
            <p className="eyebrow">Caso em destaque · fictício</p>
            <h2 id="featured-title">“Assine em 10 minutos para liberar seu bônus”</h2>
            <p>Uma mensagem promete um bônus e pede uma assinatura. Antes de clicar: quem ganharia o direito de gastar seus tokens, quanto e por quanto tempo?</p>
          </div>
          <button type="button" className="btn-primary" onClick={runFeatured}>
            <Icon name="key" size={18} /> Descobrir o que a assinatura autoriza
          </button>
        </section>
  );

  return (
    <div className="shield">
      <div className="shield-input">
      <Hero />
      {showWelcome && !outcome && !busy && guideStep === null && <Welcome onPath={onWelcomePath} onClose={closeWelcome} />}
      {collapsed && outcome ? (
        <section className="checked-bar" aria-label="Item verificado">
          <p className="eyebrow">Item verificado neste dispositivo</p>
          <p className="checked-what">
            <span className="kind-pill">{checked?.kind}</span> <span className="mono break">{checked?.value}</span>
          </p>
          {checked?.context && <p className="checked-context">“{checked.context}”</p>}
          <div className="checked-actions">
            <button type="button" className="btn-ghost" onClick={() => setCollapsed(false)}>
              Editar
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                changed();
                setValue("");
                setTxRequest("");
                setTxContext("");
              }}
            >
              Nova verificação
            </button>
          </div>
        </section>
      ) : (
      <section className="card verifier" aria-labelledby="verifier-title">
        <h2 id="verifier-title" className="sr-only">
          Verificador
        </h2>
        <form onSubmit={onSubmit}>
          <fieldset className="modes">
            <legend>O que você recebeu?</legend>
            <div className="mode-row">
              {MODES.map(([m, label, icon]) => (
                <label key={m} className={`mode${mode === m ? " is-on" : ""}`}>
                  <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => changed() || setMode(m)} />
                  <Icon name={icon} size={18} /> <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {effective === "tx" ? (
            <div className="field-grid">
              <div className="field span-2">
                <label htmlFor="tx-request">Cole a solicitação de assinatura</label>
                <textarea
                  id="tx-request"
                  rows={4}
                  className="mono-input"
                  value={txRequest}
                  onChange={(e) => changed() || setTxRequest(e.target.value)}
                  placeholder='{"to": "0x…", "data": "0x…"}  — como aparece na carteira, ou escolha um exemplo abaixo'
                  aria-describedby="tx-request-hint"
                  spellCheck={false}
                />
                <p id="tx-request-hint" className="hint">
                  {txParsed.ok
                    ? `Lido: chamada para ${txParsed.to.slice(0, 6)}…${txParsed.to.slice(-4)} na rede ${txParsed.chainId}.`
                    : txRequest.trim()
                      ? `Não foi possível ler a solicitação: ${txParsed.error}`
                      : "Aceita o objeto JSON da solicitação (to, data e, se houver, from e chainId). Você não precisa entender o conteúdo."}
                </p>
              </div>
              <div className="field span-2">
                <label htmlFor="tx-context">Mensagem que acompanhou o pedido (opcional)</label>
                <textarea id="tx-context" rows={2} value={txContext} onChange={(e) => changed() || setTxContext(e.target.value)} />
              </div>
              <div className="span-2">
                <p className="examples-title">Exemplos fictícios</p>
                <ul className="chips">
                  {TX_EXAMPLES.map(([label, ex]) => (
                    <li key={label}>
                      <button
                        type="button"
                        className="chip-btn"
                        onClick={() => {
                          changed();
                          setTxRequest(JSON.stringify({ chainId: 11155111, from: INVESTOR, to: ex.to, data: ex.data }, null, 2));
                          setTxContext(ex.context ?? "");
                        }}
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="hint span-2">
                <Icon name="check" size={16} /> O AEGIS só decodifica: não executa, não simula, não transmite e não conecta carteira.
              </p>
            </div>
          ) : null}
          {effective === "tx" ? (
            <details className="tech advanced">
              <summary>Campos avançados (preencher manualmente)</summary>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="tx-chain">Rede</label>
                <select id="tx-chain" value={chainId || "11155111"} onChange={(e) => changed() || setChainId(e.target.value)}>
                  {NETWORKS.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="tx-to">Contrato chamado (campo “para”)</label>
                <input id="tx-to" className="mono-input" value={txTo} onChange={(e) => changed() || setTxTo(e.target.value)} placeholder="0x…" autoComplete="off" spellCheck={false} />
              </div>
              <div className="field">
                <label htmlFor="tx-from">Sua carteira (remetente, fictícia)</label>
                <input id="tx-from" className="mono-input" value={txFrom} onChange={(e) => changed() || setTxFrom(e.target.value)} autoComplete="off" spellCheck={false} />
              </div>
              <div className="field span-2">
                <label htmlFor="tx-data">Dados da transação (calldata)</label>
                <textarea id="tx-data" rows={3} className="mono-input" value={txData} onChange={(e) => changed() || setTxData(e.target.value)} placeholder="0xa9059cbb…" spellCheck={false} />
              </div>
              <p className="hint span-2">Usados só quando a caixa “Cole a solicitação” estiver vazia.</p>
            </div>
            </details>
          ) : effective !== "document" ? (
            <>
              <div className="field">
                <label htmlFor="value">Cole o link, a carteira, o código ou a mensagem</label>
                <textarea
                  id="value"
                  name="value"
                  rows={3}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={4096}
                  value={value}
                  onChange={(e) => changed() || setValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="https://...  ·  0x...  ·  AUR-XXXX-XXXX  ·  texto da mensagem"
                  aria-describedby="value-hint"
                  required
                />
                <p id="value-hint" className="hint">
                  {mode === "auto" && detection.kind !== "empty"
                    ? `Detectado: ${DETECTED_LABEL[detection.kind]}. ${detection.reason} Você pode escolher outro tipo acima.`
                    : "A comparação é exata: endereços parecidos, subdomínios, outra rede ou texto diferente não são considerados iguais."}{" "}
                  Enter verifica; Shift+Enter quebra a linha.
                </p>
              </div>
              {effective === "wallet" && (
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="chain">Rede da carteira (obrigatório)</label>
                    <select id="chain" value={chainId} onChange={(e) => changed() || setChainId(e.target.value)} required>
                      <option value="">Selecione a rede…</option>
                      {NETWORKS.map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="use">O que você pretende fazer (obrigatório)</label>
                    <select id="use" value={use} onChange={(e) => changed() || setUse(e.target.value as WalletUse | "")} required>
                      <option value="">Selecione a finalidade…</option>
                      {(Object.keys(WALLET_USE_TEXT) as WalletUse[]).map((u) => (
                        <option key={u} value={u}>
                          {WALLET_USE_TEXT[u]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="hint span-2">
                    Endereço, rede e finalidade são conferidos juntos. Mesmo reconhecida, uma transferência em blockchain
                    normalmente não pode ser desfeita.
                  </p>
                </div>
              )}
              {effective === "notice" && detection.embeddedUrl && (
                <p className="embedded">
                  <Icon name="link" size={16} /> Esta mensagem contém um link.{" "}
                  <button type="button" className="link" onClick={() => checkEmbedded(detection.embeddedUrl as string)}>
                    Verificar apenas o link contido
                  </button>
                </p>
              )}
            </>
          ) : (
            <div className="field">
              <label htmlFor="file">Documento PDF recebido</label>
              <input
                id="file"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => changed() || setFile(e.target.files?.[0] ?? null)}
                aria-describedby="file-hint"
                required
              />
              <p id="file-hint" className="hint">
                O arquivo é lido apenas neste dispositivo, até 20 MB, para calcular o SHA-256 dos bytes; nada é enviado.
                O AEGIS não abre, não exibe e não executa o conteúdo do PDF: bytes idênticos não significam ausência de
                conteúdo malicioso. Exemplos:{" "}
                <a href="./examples/informe-2026-oficial-ficticio.pdf" download>
                  PDF oficial fictício
                </a>{" "}
                ·{" "}
                <a href="./examples/informe-2026-alterado-ficticio.pdf" download>
                  PDF alterado fictício
                </a>
              </p>
            </div>
          )}
          <button type="submit" className="btn-primary" disabled={busy}>
            <Icon name="shield" size={18} /> {busy ? "Verificando…" : "Verificar"}
          </button>
        </form>

        {effective !== "tx" && effective !== "document" && (
          <details className="examples">
            <summary>Exemplos fictícios para testar</summary>
            <ul className="chips">
              {EXAMPLES.map(([label, v, m]) => (
                <li key={label}>
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      changed();
                      setMode(m);
                      setValue(v);
                      if (detectInput(v).kind === "wallet") {
                        setChainId("11155111");
                        setUse("deposit");
                      }
                    }}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      )}
      {featured}
      </div>

      <div className="shield-result">
      {!outcome && !busy && (
        <div className="result-empty">
          <p className="eyebrow">Resultado</p>
          <h2>O resultado aparece aqui, em três níveis.</h2>
          <ol>
            <li>
              <strong>Decidir</strong> · recomendação, motivo e próxima ação.
            </li>
            <li>
              <strong>Entender</strong> · consequência financeira, quatro dimensões e atualidade do registro.
            </li>
            <li>
              <strong>Investigar</strong> · ficha da consulta, dados decodificados, evidências e limitações.
            </li>
          </ol>
          <p className="meta">Nada é calculado antes de você pedir a verificação.</p>
        </div>
      )}
      <div ref={resultRef} aria-live="polite" className="result-slot">
        {busy && (
          <p className="loading" role="status">
            <span className="pulse-dot" aria-hidden="true" /> Verificando no registro assinado, neste dispositivo…
          </p>
        )}
        {outcome?.kind === "assessment" && <AssessmentView s={outcome.s} input={outcome.input} />}
        {outcome?.kind === "verification" && <DocumentView r={outcome.r} />}
      </div>
      </div>
      {outcome && (
        <div className="shield-more">
      {(guideStep !== null && outcome?.kind === "assessment") || (showWelcome && welcomeReopened && outcome) ? (
        <div className="shield-learn">
          {guideStep !== null && outcome?.kind === "assessment" && (
            <GuidePanel
              step={guideStep}
              s={outcome.s}
              input={outcome.input}
              onStep={(n) => setGuideStep(Math.max(0, Math.min(3, n)))}
              onClose={() => setGuideStep(null)}
              onFree={() => {
                changed();
                setMode("auto");
                setValue("");
                setTxRequest("");
                setTxContext("");
                focusSoon("#value");
              }}
            />
          )}
          {showWelcome && welcomeReopened && outcome && guideStep === null && <Welcome onPath={onWelcomePath} onClose={closeWelcome} />}
        </div>
      ) : null}
      {collapsed && outcome && guideStep === null && (
        <section className="scenario-lib" aria-labelledby="lib-title">
          <details open={window.matchMedia("(min-width: 1100px)").matches}>
          <summary className="lib-title">
            <span id="lib-title">Outros cenários fictícios ({SCENARIO_LIB.length})</span> <span className="meta">verificam na hora, neste dispositivo</span>
          </summary>
          <ul>
            {SCENARIO_LIB.map((sc) => (
              <li key={sc.label}>
                <button type="button" className="lib-item" onClick={() => runScenario(sc)}>
                  <span className="lib-label">{sc.label}</span>
                  <span className="kind-pill">{sc.kind}</span>
                </button>
              </li>
            ))}
          </ul>
          </details>
        </section>
      )}
        </div>
      )}
    </div>
  );
}

/** Proposta de valor (coluna esquerda do Investor Shield). */
function Hero() {
  return (
    <header className="hero">
      <p className="eyebrow">Investor Shield · cenário local fictício</p>
      <h1>Confira antes de agir.</h1>
      <p className="lead">
        Cole o link, a carteira, o código, a mensagem ou a transação que você recebeu, ou escolha um PDF. O AEGIS confere no registro assinado da empresa e explica o
        risco antes de você clicar, pagar ou assinar.
      </p>
      <p className="tagline">
        <img className="mini-symbol brand-on-dark" src="./brand/aegis-symbol-dark.svg" alt="" width="20" height="20" />
        <img className="mini-symbol brand-on-light" src="./brand/aegis-symbol-light.svg" alt="" width="20" height="20" />
        Quatro dimensões de segurança. Nenhuma compensa a outra.
      </p>
    </header>
  );
}

function Home() {
  return <Verifier />;
}

function App() {
  const route = useHashRoute();
  const [theme, toggleTheme] = useTheme();
  // M-01: a Ajuda fecha ao trocar de rota, com Esc e ao clicar fora (antes ficava aberta e cobria a tela no celular).
  useEffect(() => {
    document.querySelector("details.help")?.removeAttribute("open");
  }, [route]);
  useEffect(() => {
    const close = (focusSummary: boolean) => {
      const d = document.querySelector<HTMLDetailsElement>("details.help[open]");
      if (!d) return;
      d.removeAttribute("open");
      if (focusSummary) d.querySelector<HTMLElement>("summary")?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest("details.help")) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, []);
  const [netSeen, setNetSeen] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => setNetSeen((e as CustomEvent<string | null>).detail ?? null);
    window.addEventListener("aegis:freshness", on);
    return () => window.removeEventListener("aegis:freshness", on);
  }, []);
  const netLabel =
    netSeen === "VERSAO_CORRENTE_OBSERVADA"
      ? "Verificação local · rede consultada: versão corrente"
      : netSeen === "VERSAO_SUPERADA"
        ? "Verificação local · rede: registro mais novo"
        : netSeen === "NAO_CONFIRMADA"
          ? "Verificação local · rede sem confirmação"
          : "Verificação local · rede só sob demanda";
  return (
    <>
      <a className="skip" href="#main">
        Pular para o conteúdo
      </a>
      <div className="scenario" role="note">
        Demonstração com <strong>empresa, carteira, token, comunicados e documentos fictícios</strong>, em{" "}
        <strong>cenário local</strong> (domínios .example). Nenhuma empresa real, nenhuma carteira real.
      </div>
      <header className="top">
        <div className="top-in">
          <Brand />
          <nav aria-label="Principal" className="nav">
            <a href="#/" aria-current={route === "home" ? "page" : undefined}>
              Verificador
            </a>
            <a href="#/anatomia" aria-current={route === "anatomia" ? "page" : undefined}>
              Anatomia
            </a>
            <a href="#/evidencias" aria-current={route === "evidencias" ? "page" : undefined}>
              Trust Explorer
            </a>
          </nav>
          <p className="proc-status" data-net={netSeen ?? "LOCAL"} title={NET_ON ? "As verificações rodam neste dispositivo. A consulta de atualidade ao contrato público na Sepolia só acontece se você clicar." : "Todas as verificações rodam neste dispositivo."}>
            <Icon name="shield" size={14} /> <span>{NET_ON ? netLabel : "Verificação local"}</span>
          </p>
          <details className="help">
            <summary aria-label="Ajuda">
              <Icon name="inconclusive" size={18} /> <span className="theme-label">Ajuda</span>
            </summary>
            <div className="help-pop">
              <p>
                <strong>O que é verificado aqui:</strong> link, carteira, código, mensagem, PDF e transação são conferidos neste dispositivo, contra o registro assinado da
                empresa fictícia. Nada é aberto, executado ou transmitido.
              </p>
              <p>
                <strong>O que usa a rede:</strong> {NET_ON ? "só a consulta opcional de atualidade ao contrato público na Sepolia, quando você clica. Ela não envia sua entrada." : "nada; a consulta de atualidade em rede está desativada nesta cópia."}
              </p>
              <p>
                <strong>Como ler:</strong> a recomendação vem primeiro; as quatro dimensões explicam o porquê; a investigação técnica guarda as provas.
              </p>
              <button type="button" className="btn-ghost help-welcome" onClick={reopenWelcome}>
                Mostrar a orientação inicial
              </button>
              <HelpGlossary />
            </div>
          </details>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={`Alternar tema (atual: ${theme === "auto" ? "do sistema" : theme === "dark" ? "escuro" : "claro"})`}>
            <Icon name="stale" size={18} /> <span className="theme-label">Tema</span>
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Suspense
          fallback={
            <p className="loading" role="status">
              Carregando…
            </p>
          }
        >
          {route === "evidencias" ? <BancaPage /> : route === "anatomia" ? <AnatomyPage /> : <Home />}
        </Suspense>
      </main>
      <footer className="foot">
        <p>
          “Reconhecido” confirma a origem registrada de um item exato. A recomendação não garante que um investimento seja
          seguro, não autentica automaticamente mensagens de um canal reconhecido e não substitui a confirmação pelo canal
          oficial.
        </p>
        <p className="foot-line">
          <span>AEGIS · Confira antes de agir · HackLab Glina 2026 · D10</span>
          <span className="vod">Projeto de Valhalla Over Digital</span>
        </p>
      </footer>
    </>
  );
}

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("elemento #root ausente");
createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
