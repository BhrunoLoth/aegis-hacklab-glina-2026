import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { after, test } from "node:test";
import { build } from "esbuild";
import { REPO_ROOT } from "../lib/repo.ts";

// Requisito 7: entradas controladas pelo usuário nunca são interpretadas como HTML.
// Renderiza o componente REAL de resultado (apps/web/src/result-view.tsx) no Node, sem navegador,
// com cargas maliciosas em todos os campos que podem conter texto do usuário ou do registro.

const outDir = mkdtempSync(join(tmpdir(), "aegis-xss-"));
after(() => rmSync(outDir, { recursive: true, force: true }));

const PAYLOADS = [
  '<img src=x onerror="alert(1)">',
  "<script>alert(2)</script>",
  '"><svg onload=alert(3)>',
  "javascript:alert(4)",
];

async function renderResult(result: unknown): Promise<string> {
  const entry = join(outDir, "entry.tsx");
  writeFileSync(
    entry,
    `import { renderToStaticMarkup } from "react-dom/server";
     import { Result } from ${JSON.stringify(join(REPO_ROOT, "apps/web/src/result-view.tsx").split("\\").join("/"))};
     export const render = (r) => renderToStaticMarkup(<Result r={r} />);`,
  );
  const outfile = join(outDir, `render-${Math.random().toString(36).slice(2)}.mjs`);
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    jsx: "automatic",
    logLevel: "silent",
    nodePaths: [join(REPO_ROOT, "node_modules")],
    banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
  });
  const mod = (await import(pathToFileURL(outfile).href)) as { render: (r: unknown) => string };
  return mod.render(result);
}

test("cargas HTML/JS em campos do resultado são exibidas como texto escapado", async () => {
  const p = PAYLOADS.join(" ");
  const html = await renderResult({
    state: "UNRECOGNIZED",
    subject: "notice",
    title: p,
    reasons: PAYLOADS,
    guidance: p,
    scenario: "local-preview",
    checkedAt: "2026-12-03T12:00:00.000Z",
    canonical: p,
    registry: {
      issuerId: "x",
      issuerName: p,
      registryVersion: 1,
      issuedAt: "2026-12-01T00:00:00Z",
      expiresAt: "2026-12-31T00:00:00Z",
      manifestHash: "0x00",
    },
    entry: { entryId: "e", label: p, validUntil: "2027-01-01T00:00:00Z", detail: p },
    notice: {
      code: "AUR-7K2M-Q9PX",
      title: p,
      channel: p,
      publishedAt: "2026-12-01T00:00:00Z",
      text: p,
      messageMatch: "DIFFERENT",
    },
    diff: { equal: false, firstDifference: 0, officialSegment: p, receivedSegment: p },
    checks: {
      authenticity: "VALID",
      validity: "WITHIN",
      freshness: "NOT_CONFIRMED_LOCAL",
      rollback: "NO_REGRESSION_DETECTED",
    },
  });
  assert.ok(html.length > 500, "componente renderizou");
  for (const tag of ["<img", "<script", "<svg onload"]) {
    assert.equal(html.includes(tag), false, `tag ${tag} não pode aparecer como HTML`);
  }
  // Frontend P0: os únicos <svg> são os ícones próprios, decorativos e sem conteúdo ativo.
  const svgs = html.match(/<svg[^>]*>/g) ?? [];
  assert.ok(svgs.every((t) => t.includes('aria-hidden="true"') && !/on[a-z]+=/i.test(t)), "svg fora dos ícones próprios");
  assert.ok(html.includes("&lt;img src=x onerror="), "carga aparece escapada como texto");
  assert.ok(html.includes("&lt;script&gt;alert(2)&lt;/script&gt;"));
  assert.equal(/href=["']javascript:/i.test(html), false, "nenhum link é montado a partir da entrada");
});

test("código-fonte da interface não usa APIs de injeção de HTML", () => {
  for (const f of [
    "apps/web/src/main.tsx",
    "apps/web/src/result-view.tsx",
    "apps/web/src/registry-client.ts",
    "apps/web/src/assessment-view.tsx",
    "apps/web/src/banca.tsx",
    "apps/web/src/icons.tsx",
  ]) {
    const src = readFileSync(join(REPO_ROOT, f), "utf8");
    for (const api of ["dangerouslySetInnerHTML", "innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval("]) {
      assert.equal(src.includes(api), false, `${f} usa ${api}`);
    }
  }
});

test("verificar o link contido numa mensagem só transfere o texto ao verificador, sem navegar", () => {
  const src = readFileSync(join(REPO_ROOT, "apps/web/src/main.tsx"), "utf8");
  for (const api of ["window.open", "location.href", "location.assign", "location.replace", "href={"]) {
    assert.equal(src.includes(api), false, `main.tsx usa ${api}`);
  }
  const fn = /const checkEmbedded = \(u: string\) => \{([\s\S]*?)\n {2}\};/.exec(src)?.[1] ?? "";
  assert.match(fn, /setValue\(u\)/);
  assert.match(fn, /runAssess\(\{ kind: "url", url: u \}\)/);
  assert.doesNotMatch(fn, /fetch|open|location/);
});

test("PDF: a interface lê no máximo 20 MB + 1 byte antes de processar (File.slice)", () => {
  const src = readFileSync(join(REPO_ROOT, "apps/web/src/main.tsx"), "utf8");
  assert.match(src, /file\.slice\(0, MAX_DOCUMENT_BYTES \+ 1\)\.arrayBuffer\(\)/);
  assert.equal(/file\.arrayBuffer\(\)/.test(src), false, "leitura integral sem limite");
});

test("interface envia finalidade da carteira ao núcleo (regressão R22)", () => {
  const src = readFileSync(join(REPO_ROOT, "apps/web/src/main.tsx"), "utf8");
  const wallet = /kind: "wallet",[\s\S]*?\}\);/.exec(src)?.[0] ?? "";
  assert.match(wallet, /\.\.\.\(use \? \{ use \} : \{\}\)/);
});

test("visão em quatro dimensões renderiza cargas maliciosas como texto (sem navegador)", async () => {
  const entry = join(outDir, "entry-assess.tsx");
  writeFileSync(
    entry,
    `import { renderToStaticMarkup } from "react-dom/server";
     import { AssessmentView } from ${JSON.stringify(join(REPO_ROOT, "apps/web/src/assessment-view.tsx").split("\\").join("/"))};
     export const render = (s) => renderToStaticMarkup(<AssessmentView s={s} />);`,
  );
  const outfile = join(outDir, "assess.mjs");
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    jsx: "automatic",
    logLevel: "silent",
    nodePaths: [join(REPO_ROOT, "node_modules")],
    banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
  });
  const { render } = (await import(pathToFileURL(outfile).href)) as { render: (s: unknown) => string };
  const p = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
  const html = render({
    output: "PERIGO",
    reasons: [p],
    assumptions: [p],
    indicators: [{ ruleId: "SE-CRED-01", category: "solicitacao_credenciais", severity: "alta", evidence: p, explanation: p, limitation: p, guidance: p }],
    tx: {
      risk: "PERIGO", operation: "CONCESSAO_AUTORIZACAO", network: { chainId: 1, name: p }, contract: { address: p, known: false },
      functionName: "approve", selector: p, params: {}, sender: p, counterparty: { role: "spender", address: p, known: false },
      amount: { raw: "1", formatted: p, unit: p, unlimited: true }, permission: "CONCEDIDA", effect: p, summary: p, reasons: [p], guidance: p,
    },
  });
  assert.ok(html.includes("4. Risco da autorização financeira"));
  assert.ok(html.includes("3. Indícios de engenharia social"));
  for (const tag of ["<img", "<script"]) assert.equal(html.includes(tag), false, tag);
  assert.ok(html.includes("&lt;script&gt;"));
});

// ---------------- Frontend P0 (Égide em Quatro Faces) ----------------

async function renderModule(name: string, code: string) {
  const entry = join(outDir, `${name}.tsx`);
  writeFileSync(entry, code);
  const outfile = join(outDir, `${name}-${Math.random().toString(36).slice(2)}.mjs`);
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    jsx: "automatic",
    logLevel: "silent",
    nodePaths: [join(REPO_ROOT, "node_modules")],
    banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
  });
  return (await import(pathToFileURL(outfile).href)) as { render: (x: unknown) => string };
}
const src = (f: string) => JSON.stringify(join(REPO_ROOT, f).split("\\").join("/"));
const CHECKS = { authenticity: "VALID", validity: "WITHIN", freshness: "NOT_CONFIRMED_LOCAL", rollback: "NO_REGRESSION_DETECTED" };
const notice = (messageMatch: string) => ({
  state: messageMatch === "DIFFERENT" ? "UNRECOGNIZED" : "RECOGNIZED",
  subject: "notice",
  title: "Comunicado",
  reasons: ["motivo"],
  guidance: "orientação",
  scenario: "local-preview",
  checkedAt: "2026-12-03T12:00:00.000Z",
  notice: { code: "AUR-7K2M-Q9PX", title: "t", channel: "email", publishedAt: "2026-12-01T00:00:00Z", text: "texto oficial", messageMatch },
  ...(messageMatch === "EQUAL" || messageMatch === "NOT_PROVIDED" ? {} : { diff: { equal: false, firstDifference: 0, officialSegment: "a", receivedSegment: "b" } }),
  checks: CHECKS,
});

test("comparação de mensagem distingue igualdade exata, equivalência de apresentação e divergência real", async () => {
  const { render } = await renderModule(
    "cmp",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { MessageComparison } from ${src("apps/web/src/result-view.tsx")};
     export const render = (r) => renderToStaticMarkup(<MessageComparison r={r} />);`,
  );
  assert.match(render(notice("EQUAL")), /Igualdade exata/);
  const norm = render(notice("NORMALIZED_EQUAL"));
  assert.match(norm, /Equivalente após normalização permitida/);
  assert.doesNotMatch(norm, /Trecho recebido/, "equivalência não é exibida como divergência");
  const diff = render(notice("DIFFERENT"));
  assert.match(diff, /Divergência real/);
  assert.match(diff, /Trecho recebido/);
});

test("quatro faces: verde de procedência não vira selo geral; faces ausentes aparecem como 'Não se aplica'; ressalva de atualidade visível", async () => {
  const { render } = await renderModule(
    "faces",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { AssessmentView } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = (s) => renderToStaticMarkup(<AssessmentView s={s} />);`,
  );
  const ok = render({ output: "OK", reasons: [], assumptions: [], indicators: [], verification: notice("EQUAL") });
  for (const n of ["Procedência", "Validade e atualidade", "Engenharia social", "Autorização financeira"]) assert.ok(ok.includes(n), n);
  // Excellence: OK é neutro (tone-clear), nunca verde de aprovação; atualidade em tom próprio (tone-time).
  assert.match(ok, /class="verdict tone-clear"/);
  assert.doesNotMatch(ok, /class="verdict tone-ok"/);
  assert.match(ok, /data-face="2" data-tone="time"/);
  assert.match(ok, /Quatro dimensões de segurança\. Nenhuma compensa a outra\./);
  assert.match(ok, /Não se aplica/);
  assert.match(ok, /Nenhum sinal pelas regras/);
  assert.match(ok, /Atualidade não confirmada na rede/);
  assert.match(ok, /não garante que a operação seja segura/);
  assert.doesNotMatch(ok, /seguro\./i, "nenhuma promessa de segurança");
  // Alerta crítico fora de <details>: o bloco de sinais fortes aparece antes de qualquer <details>.
  const danger = render({
    output: "PERIGO",
    reasons: [],
    assumptions: [],
    indicators: [{ ruleId: "SE-CRED-01", category: "solicitacao_credenciais", severity: "alta", evidence: "e", explanation: "Pede senha.", limitation: "l", guidance: "Não informe." }],
  });
  const crit = danger.indexOf("Sinais fortes encontrados");
  assert.ok(crit > 0 && crit < danger.indexOf("<details"), "alerta crítico não pode ficar recolhido");
});

test("Trust Explorer e Anatomia leem números do resumo gerado no build (sem valores científicos digitados) e declaram a natureza da evidência EVM (local registrada) e Sepolia (rede de teste)", () => {
  const ev = readFileSync(join(REPO_ROOT, "apps/web/src/evidence.ts"), "utf8");
  assert.match(ev, /fetch\("\.\/evidence\/banca\.json"/);
  for (const f of ["apps/web/src/banca.tsx", "apps/web/src/anatomy.tsx"]) {
    const b = readFileSync(join(REPO_ROOT, f), "utf8");
    assert.doesNotMatch(b, /77[,.]8|14\/18|31\/40|18\/18|31\/31/, `${f}: métricas não podem estar fixas no código`);
  }
  const b = readFileSync(join(REPO_ROOT, "apps/web/src/banca.tsx"), "utf8");
  // D13 e D10 foram concluídos com evidência: a interface não pode mais declará-los pendentes,
  // mas precisa rotular a natureza de cada evidência (sem "ao vivo" para a EVM local).
  assert.doesNotMatch(b, /simulação EVM de saldos \(D10\): pendentes/);
  assert.match(b, /Evidência registrada: não é execução ao vivo nem estado de blockchain pública\./);
  assert.match(b, /Publicação na Sepolia \(rede de teste\)/);
  assert.match(b, /sem avaliação independente: as métricas publicadas são da rules-v1\.0/);
  const build = readFileSync(join(REPO_ROOT, "apps/web/build.ts"), "utf8");
  for (const f of ["evidence/ep04-evm/observations.json", "evidence/sepolia/deployment.json", "evidence/sepolia/attestation.json", "evidence/browser/homolog.json"]) assert.ok(build.includes(f), `resumo do build lê ${f}`);
});

test("Anatomia: etapas declaram a origem (calculado nesta sessão × exercício local × ciência v1.0); o sandbox nunca usa a raiz de confiança do produto", () => {
  const a = readFileSync(join(REPO_ROOT, "apps/web/src/anatomy.tsx"), "utf8");
  const steps = [...a.matchAll(/\{ id: (\d+), act: "[^"]+", title: "[^"]+", icon: "[a-z]+", nature: "(session|exercise|science)" \}/g)].map((m) => [Number(m[1]), m[2]]);
  assert.equal(steps.length, 11);
  assert.deepEqual(steps.filter(([, n]) => n === "exercise").map(([i]) => i), [5, 10]);
  assert.deepEqual(steps.filter(([, n]) => n === "science").map(([i]) => i), [11]);
  assert.match(a, /Controle: só o item revogado muda/);
  assert.match(a, /Assinatura 1 · autorização \(aprovador\)/);
  assert.match(a, /Assinatura 2 · publicação \(autoridade do registro\)/);
  assert.match(a, /createFraudSandbox/);
  assert.doesNotMatch(a, /trust-root\.json|registryAuthority:\s*CONFIG/, "a Anatomia não pode usar a raiz de confiança do produto");
  assert.match(a, /Registro de exercício local/);
  assert.match(a, /Calculado nesta sessão · sandbox/);
  assert.match(a, /Resultado científico da rules-v1\.0/);
});

test("integração: resultados REAIS do núcleo (registro de demonstração) renderizados nas quatro faces", async () => {
  const web = join(REPO_ROOT, "apps", "web");
  const { render } = await renderModule(
    "real",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { assess, memoryCheckpointStore } from "@aegis/core";
     import { AssessmentView } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = async ({ config, manifest, anchor, input }) => {
       const enc = new TextEncoder();
       const s = await assess(input, { config, checkpoints: memoryCheckpointStore(), fetchRegistry: async () => ({ manifestBytes: enc.encode(manifest), anchorBytes: enc.encode(anchor) }) });
       return { output: s.output, html: renderToStaticMarkup(<AssessmentView s={s} />) };
     };`,
  );
  const ctx = {
    config: JSON.parse(readFileSync(join(web, "src", "trust-root.json"), "utf8")),
    manifest: readFileSync(join(web, "public", "registry", "manifest.json"), "utf8"),
    anchor: readFileSync(join(web, "public", "registry", "anchor.json"), "utf8"),
  };
  const run = render as unknown as (x: unknown) => Promise<{ output: string; html: string }>;
  const official = await run({ ...ctx, input: { kind: "url", url: "https://portal.aurora-invest.example/investidor" } });
  assert.equal(official.output, "OK");
  assert.match(official.html, /Reconhecido/);
  assert.match(official.html, /Atualidade não confirmada na rede/);
  const scam = await run({ ...ctx, input: { kind: "message", text: "AURORA: seu acesso será BLOQUEADO em 2 horas. Confirme sua senha em https://aurora-seguranca.example/confirmar." } });
  assert.equal(scam.output, "PERIGO");
  assert.match(scam.html, /Sinais fortes encontrados/);
  const wallet = await run({ ...ctx, input: { kind: "message", text: "O aporte vai para a carteira 0x3c9e0b5d1f7a24c6e8b4d0a2f5e7c9b1d3f5a7c9 (rede Sepolia)." } });
  assert.equal(wallet.output, "ALERTA");
  assert.match(wallet.html, /não consta no registro autenticado/);
});

test("Excellence: sem texto recebido a face 3 diz 'Não analisado' (link sem mensagem)", async () => {
  const { render } = await renderModule(
    "noText",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { AssessmentView } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = (x) => renderToStaticMarkup(<AssessmentView s={x.s} input={x.input} />);`,
  );
  const s = { output: "OK", reasons: [], assumptions: [], indicators: [], verification: { ...notice("EQUAL"), subject: "url", notice: undefined } };
  const html = render({ s, input: { kind: "url", url: "https://x.example/" } });
  assert.match(html, /Não analisado/);
  assert.doesNotMatch(html, /Nenhum sinal pelas regras/);
  const withText = render({ s, input: { kind: "message", text: "olá" } });
  assert.match(withText, /Nenhum sinal pelas regras/);
});

test("Excellence: efeito financeiro mostra de quem, o quê, para quem e quando (approve ilimitado)", async () => {
  const { render } = await renderModule(
    "effect",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { TxEffect } from ${src("apps/web/src/tx-effect.tsx")};
     export const render = (tx) => renderToStaticMarkup(<TxEffect tx={tx} />);`,
  );
  const html = render({
    risk: "PERIGO", operation: "CONCESSAO_AUTORIZACAO", network: { chainId: 1, name: "n" }, contract: { address: "0x" + "1".repeat(40), known: true, symbol: "aBRL" },
    functionName: "approve", selector: "0x095ea7b3", params: {}, sender: "0x" + "2".repeat(40), counterparty: { role: "spender", address: "0x" + "3".repeat(40), known: false },
    amount: { raw: "1", formatted: "ilimitado", unit: "aBRL", unlimited: true }, permission: "CONCEDIDA", effect: "efeito", summary: "resumo", reasons: [], guidance: "g",
  });
  assert.match(html, /Sua carteira/);
  assert.match(html, /Permite gastar TODO o seu aBRL/);
  assert.match(html, /No futuro · sem nova confirmação sua/);
  assert.match(html, /Não registrado/);
});

test("Excellence: solicitação de assinatura colada é lida sem executar nada", async () => {
  const srcMain = readFileSync(join(REPO_ROOT, "apps/web/src/main.tsx"), "utf8");
  assert.match(srcMain, /export function parseTxRequest/);
  assert.doesNotMatch(srcMain, /eval\(|new Function/);
});

test("Next Generation: mudança material invalida o resultado anterior e respostas fora de ordem são descartadas", () => {
  const m = readFileSync(join(REPO_ROOT, "apps/web/src/main.tsx"), "utf8");
  assert.match(m, /if \(id !== requestId\.current\) return;/, "resposta obsoleta descartada");
  // Todo campo material chama changed() antes de alterar o valor.
  for (const setter of ["setValue", "setTxRequest", "setTxContext", "setChainId", "setUse", "setFile", "setMode", "setTxTo", "setTxData", "setTxFrom"]) {
    const handlers = [...m.matchAll(new RegExp(`onChange=\\{\\([^)]*\\) => (changed\\(\\) \\|\\| )?${setter}\\(`, "g"))];
    assert.ok(handlers.length > 0, `${setter} sem handler`);
    assert.ok(handlers.every((h) => h[1]), `${setter}: onChange sem invalidação`);
  }
  assert.match(m, /href="#\/\?caso=bonus"|"#\/\?caso=bonus"/);
});

test("Next Generation: código sem texto mostra 'Código encontrado no registro', não aprovação da mensagem", async () => {
  const { render } = await renderModule(
    "codeOnly",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { AssessmentView } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = (x) => renderToStaticMarkup(<AssessmentView s={x.s} input={x.input} />);`,
  );
  const html = render({ s: { output: "OK", reasons: [], assumptions: [], indicators: [], verification: notice("NOT_PROVIDED") }, input: { kind: "code_message", code: "AUR-7K2M-Q9PX", text: "" } });
  assert.match(html, /Código encontrado no registro/);
  assert.doesNotMatch(html, /Nada contradiz o registro/);
  assert.match(html, /não autentica a mensagem/);
});

test("rules-v1.3 na interface: comunicado autêntico com ação de risco mantém 'Comunicado autêntico' e explica o risco, sem afirmar comprometimento", async () => {
  const { render } = await renderModule(
    "authRisk",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { AssessmentView } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = (x) => renderToStaticMarkup(<AssessmentView s={x.s} input={x.input} />);`,
  );
  const reason = "O comunicado corresponde ao registro institucional, mas a ação solicitada apresenta risco. Ele pede para revelar ou transmitir um segredo de acesso (senha, código, frase de recuperação ou chave); não informe.";
  const html = render({
    s: { output: "PERIGO", reasons: [reason], assumptions: [], indicators: [{ ruleId: "SE-CRED-01", category: "solicitacao_credenciais", severity: "alta", evidence: "senha", explanation: "Pede senha.", limitation: "l", guidance: "Não informe." }], verification: notice("EQUAL") },
    input: { kind: "code_message", code: "AUR-7K2M-Q9PX", text: "x" },
  });
  assert.match(html, /Comunicado autêntico/);
  assert.match(html, /corresponde ao registro institucional, mas a ação solicitada apresenta risco/);
  assert.doesNotMatch(html, /comprometid/i);
  const a = readFileSync(join(REPO_ROOT, "apps/web/src/anatomy.tsx"), "utf8");
  assert.match(a, /E se o próprio canal oficial pedir algo perigoso\?/);
  assert.match(a, /Há prova de comprometimento da empresa\?/);
});

test("Consolidação: ficha da consulta amarra entrada (impressão digital), versão do registro e regras; matriz dos três cenários e controle C presentes", async () => {
  const { render } = await renderModule(
    "evcard",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { AssessmentView } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = (x) => renderToStaticMarkup(<AssessmentView s={x.s} input={x.input} />);`,
  );
  const v = notice("EQUAL");
  const html = render({
    s: { output: "OK", reasons: [], assumptions: [], indicators: [], verification: { ...v, registry: { issuerId: "x", issuerName: "Aurora", registryVersion: 5, issuedAt: "2026-12-01T00:00:00Z", expiresAt: "2026-12-31T00:00:00Z", manifestHash: `0x${"ab".repeat(32)}` } } },
    input: { kind: "code_message", code: "AUR-7K2M-Q9PX", text: "x" },
  });
  assert.match(html, /Ficha desta consulta/);
  assert.match(html, /versão 5/);
  assert.match(html, /rules-v1\.3/);
  assert.match(html, /impressão digital <span class="mono">0x[0-9a-f]{16}/);
  const a = readFileSync(join(REPO_ROOT, "apps/web/src/anatomy.tsx"), "utf8");
  assert.match(a, /Três cenários, quatro perguntas diferentes/);
  assert.match(a, /C · outra carteira oficial/);
});

test("EP-04A na interface: antes/depois calculado pelo modelo, com rótulo obrigatório; desconhecido não é modelado", async () => {
  const { render } = await renderModule(
    "semfx",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { SemanticEffects } from ${src("apps/web/src/semantic-effects.tsx")};
     export const render = (tx) => renderToStaticMarkup(<SemanticEffects tx={tx} />);`,
  );
  const base = { network: { chainId: 1, name: "n" }, selector: "0x095ea7b3", sender: "0x" + "a".repeat(40), effect: "e", summary: "s", reasons: [], guidance: "g" };
  const known = { ...base, risk: "PERIGO", operation: "CONCESSAO_AUTORIZACAO", contract: { address: "0x" + "1".repeat(40), known: true, symbol: "aBRL", decimals: 6 }, functionName: "approve", params: { spender: "0x" + "b".repeat(40), amount: (2n ** 256n - 1n).toString() } };
  const html = render(known);
  assert.match(html, /Modelo semântico do ERC-20 — não constitui execução EVM\./);
  assert.match(html, /ilimitada \(2\^256-1\)/);
  assert.match(html, /5\.000,00 aBRL/);
  assert.match(html, /TODO o seu saldo/);
  const unknown = render({ ...base, risk: "INDETERMINADO", operation: "INDETERMINADA", contract: { address: "0x" + "1".repeat(40), known: false }, functionName: null, params: {} });
  assert.match(unknown, /Efeito não modelado/);
});

test("EP-04 Web3: camadas 3–5 — execução ao vivo indisponível na demo, evidência registrada rotulada e limites do token de referência", async () => {
  const mod = (await renderModule(
    "evmev",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { EvmEvidence, casesFor } from ${src("apps/web/src/evm-evidence.tsx")};
     export const render = (tx) => renderToStaticMarkup(<EvmEvidence tx={tx} />);
     export const cases = casesFor;`,
  )) as unknown as { render: (tx: unknown) => string; cases: (tx: unknown) => string[] };
  const { render, cases } = mod;
  const base = { network: { chainId: 1, name: "n" }, selector: "0x095ea7b3", sender: "0x" + "a".repeat(40), effect: "e", summary: "s", reasons: [], guidance: "g", risk: "PERIGO", operation: "CONCESSAO_AUTORIZACAO", contract: { address: "0x" + "1".repeat(40), known: true, symbol: "aBRL", decimals: 6 } };
  const unl = { ...base, functionName: "approve", params: { spender: "0x" + "b".repeat(40), amount: (2n ** 256n - 1n).toString() } };
  const html = render(unl);
  assert.match(html, /Execução ao vivo: <strong>não disponível nesta demonstração<\/strong>/);
  assert.match(html, /não comprova como esse contrato se comporta/);
  assert.doesNotMatch(html, /executado agora|ao vivo:? confirmad/i);
  assert.deepEqual(cases(unl), ["C08", "C11", "C09"]);
  assert.deepEqual(cases({ ...unl, params: { spender: "0x" + "b".repeat(40), amount: "0" } }), ["C09"]);
  assert.deepEqual(cases({ ...unl, functionName: "transfer", params: { to: "0x" + "c".repeat(40), amount: "1" } }), ["C01", "C02"]);
  assert.deepEqual(cases({ ...unl, functionName: null, params: {} }), []);
});

test("EP-04 Web3: a evidência EVM exibida na demo é o registro versionado e declara que não é execução ao vivo", () => {
  const obs = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "ep04-evm", "observations.json"), "utf8"));
  assert.match(obs.label, /não é execução ao vivo nem estado atual de blockchain pública/);
  assert.equal(obs.summary.cases, obs.summary.agreements, "todos os casos concordam com o modelo semântico");
  assert.equal(obs.contract.runtimeMatchesArtifact, true);
  for (const id of ["C01", "C02", "C06", "C07", "C08", "C09", "C11", "C12", "C13"]) assert.ok(obs.cases.some((c: { id: string }) => c.id === id), id);
  const build = readFileSync(join(REPO_ROOT, "apps", "web", "build.ts"), "utf8");
  assert.match(build, /ep04-evm", "observations\.json"/);
});

test("consulta opcional em rede: desativada não renderiza nada; ativada mostra o aviso de privacidade e só consulta ao clicar", async () => {
  const mod = (await renderModule(
    "netfresh",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { NetworkFreshness } from ${src("apps/web/src/network-freshness.tsx")};
     export const render = (cfg) => renderToStaticMarkup(<NetworkFreshness registryVersion={5} manifestHash={"0x" + "b".repeat(64)} institution={"0x" + "c".repeat(40)} config={cfg} />);`,
  )) as unknown as { render: (c: unknown) => string };
  const cfg = { enabled: true, chainId: 11155111, registryContract: "0x" + "1".repeat(40), runtimeCodeHash: "0x" + "a".repeat(64), providers: ["https://ethereum-sepolia-rpc.publicnode.com"] };
  assert.equal(mod.render({ ...cfg, enabled: false }), "");
  const html = mod.render(cfg);
  assert.match(html, /Não envia sua mensagem, PDF, carteira ou transação/);
  assert.match(html, /IP e horário/);
  assert.match(html, /Consultar atualidade na rede \(opcional\)/);
});

// ---------------- Quiet Intelligence (apresentação em três níveis) ----------------

test("Quiet Intelligence: seletor das quatro dimensões (abas ARIA), a mais grave selecionada, sem pontuação agregada", async () => {
  const { render } = await renderModule(
    "qi-dims",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { AssessmentView } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = (x) => renderToStaticMarkup(<AssessmentView s={x.s} input={x.input} />);`,
  );
  const text = "Seu acesso será BLOQUEADO em 2 horas. Confirme sua senha.";
  const html = render({
    s: { output: "PERIGO", reasons: [], assumptions: [], indicators: [{ ruleId: "SE-CRED-01", category: "solicitacao_credenciais", severity: "alta", evidence: "“…Confirme sua senha…”", explanation: "Pede senha.", limitation: "l", guidance: "g" }] },
    input: { kind: "message", text },
  });
  assert.equal((html.match(/role="tab"/g) ?? []).length, 4);
  assert.match(html, /role="tablist"/);
  assert.match(html, /role="tabpanel"/);
  assert.match(html, /aria-selected="true"[^>]*data-face="3"/, "a dimensão crítica abre selecionada");
  assert.match(html, /<mark>Confirme sua senha<\/mark>/, "trecho real devolvido pela regra é destacado");
  assert.match(html, /Crítico/);
  assert.doesNotMatch(html, /\d+\s*%|pontua[çc][ãa]o|score/i, "nenhuma porcentagem ou pontuação agregada");
  const crit = html.indexOf("Sinais fortes encontrados");
  assert.ok(crit > 0 && crit < html.indexOf("<details"), "alerta crítico fora de painel recolhido");
  assert.ok(html.indexOf("Investigação técnica") > html.indexOf('role="tabpanel"'), "nível 3 depois do nível 2");
});

test("Quiet Intelligence: approve não é movimentação imediata; limite ilimitado mostrado em unidades brutas", async () => {
  const { render } = await renderModule(
    "qi-tx",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { TxEffect } from ${src("apps/web/src/tx-effect.tsx")};
     export const render = (tx) => renderToStaticMarkup(<TxEffect tx={tx} />);`,
  );
  const max = (2n ** 256n - 1n).toString();
  const base = { risk: "PERIGO", network: { chainId: 11155111, name: "Sepolia" }, contract: { address: "0x" + "4".repeat(40), known: true, symbol: "aBRL", decimals: 6 }, selector: "0x095ea7b3", params: {}, sender: "0x" + "9".repeat(40), effect: "e", summary: "s", reasons: [], guidance: "g" };
  const approve = render({ ...base, operation: "CONCESSAO_AUTORIZACAO", functionName: "approve", counterparty: { role: "spender", address: "0x" + "7".repeat(40), known: false }, amount: { raw: max, formatted: "ilimitado", unit: "aBRL", unlimited: true }, permission: "CONCEDIDA" });
  assert.match(approve, /Nenhum token sai agora: approve registra uma permissão, não uma transferência\./);
  assert.ok(approve.includes(max), "2^256-1 em unidades brutas, por extenso");
  assert.match(approve, /Quem autoriza/);
  assert.match(approve, /Quem poderá gastar/);
  const transfer = render({ ...base, operation: "TRANSFERENCIA_IMEDIATA", functionName: "transfer", counterparty: { role: "recipient", address: "0x" + "8".repeat(40), known: true, label: "Carteira oficial" }, amount: { raw: "1500000000", formatted: "1.500,00 aBRL", unit: "aBRL", unlimited: false } });
  assert.match(transfer, /1\.500,00 aBRL sai da sua carteira ao confirmar\./);
  assert.match(transfer, /Quem recebe/);
});

test("Quiet Intelligence: o cabeçalho não promete operação 100% offline enquanto a consulta à rede estiver ativa", () => {
  const m = readFileSync(join(REPO_ROOT, "apps/web/src/main.tsx"), "utf8");
  assert.doesNotMatch(m, /100\s*%\s*offline/i);
  assert.match(m, /const NET_ON = Boolean\(networkConfig\.enabled\)/);
  assert.match(m, /Verificação local · rede só sob demanda/);
  const css = readFileSync(join(REPO_ROOT, "apps/web/src/styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /@import|url\(\s*["']?https?:/i, "sem fontes ou estilos externos");
});

test("VERSAO_SUPERADA (fixture artificial): aviso dominante interrompe a ação e o resultado local fica só como histórico", async () => {
  const { decodeFunctionData, encodeFunctionResult, keccak256 } = await import("viem");
  const { TRUST_REGISTRY_VIEW_ABI, verifyRegistryFreshness } = await import("@aegis/core");
  const code = "0x6080" as `0x${string}`;
  const digest = `0x${"b".repeat(64)}` as `0x${string}`;
  const inst = `0x${"c".repeat(40)}` as `0x${string}`;
  // RPC artificial: o contrato informa versão corrente 6, mais nova que a versão 5 verificada localmente.
  const rpc = {
    label: "artificial",
    chainId: async () => 11155111,
    blockNumber: async () => 100n,
    code: async () => code,
    call: async (_to: string, data: `0x${string}`) => {
      const fn = decodeFunctionData({ abi: TRUST_REGISTRY_VIEW_ABI, data }).functionName;
      const result = fn === "currentVersion" ? 6n : fn === "currentDigest" ? `0x${"d".repeat(64)}` : fn === "institution" ? inst : { manifestHash: digest, issuedAt: 1n, expiresAt: 2n, blockNumber: 3n, timestamp: 4n };
      return encodeFunctionResult({ abi: TRUST_REGISTRY_VIEW_ABI, functionName: fn as never, result: result as never });
    },
  };
  const net = await verifyRegistryFreshness({ registryVersion: 5, manifestHash: digest }, { chainId: 11155111n, address: `0x${"1".repeat(40)}`, runtimeCodeHash: keccak256(code), institution: inst, finality: { mode: "finalized" } }, [rpc]);
  assert.equal(net.freshness, "VERSAO_SUPERADA");
  const { render } = await renderModule(
    "superseded",
    `import { renderToStaticMarkup } from "react-dom/server";
     import { Verdict } from ${src("apps/web/src/assessment-view.tsx")};
     export const render = (x) => renderToStaticMarkup(<Verdict s={x.s} input={x.input} net={x.net} />);`,
  );
  const reg = { issuerName: "Emissor fictício", registryVersion: 5, manifestHash: digest };
  const s = { output: "OK", reasons: [], assumptions: [], indicators: [], verification: { ...notice("EQUAL"), registry: reg } };
  const html = render({ s, input: { kind: "url", url: "https://x.example/" }, net });
  const alertAt = html.indexOf('role="alert"');
  assert.ok(alertAt >= 0 && alertAt < html.indexOf('id="result-title"'), "aviso dominante antes do título");
  assert.match(html, /Pare: o registro usado nesta verificação foi superado/);
  assert.match(html, /versão corrente 6, mais nova que a versão 5/);
  assert.match(html, /Resultado local histórico · registro versão 5 \(superado\)/);
  assert.match(html, /Orientação original \(histórica, não use\)/);
  assert.match(html, /data-superseded="true"/);
  assert.match(html, /class="verdict tone-bad is-superseded"/);
  // Sem a observação em rede, o mesmo resultado local continua normal (histórico preservado, regras intactas).
  const plain = render({ s, input: { kind: "url", url: "https://x.example/" }, net: null });
  assert.doesNotMatch(plain, /superado/);
  assert.match(plain, /O que fazer agora/);
});
