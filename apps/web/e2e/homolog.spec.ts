// Homologação completa em navegador real (Chromium de testes do Playwright, somente local — ADR-0003).
// Capturas reais em evidence/browser/screenshots/. Nenhum resultado de navegador é simulado.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SHOTS = join(ROOT, "evidence", "browser", "screenshots");
const EXAMPLES = join(ROOT, "apps", "web", "public", "examples");
mkdirSync(SHOTS, { recursive: true });
const timings: Record<string, number> = {};

const isDesktop = (name: string) => name === "desktop-chromium";

/** Registra requisições e erros de console; bloqueia qualquer origem externa. */
async function guard(page: Page) {
  const external: string[] = [];
  const errors: string[] = [];
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== "127.0.0.1") {
      external.push(u.host);
      return route.abort();
    }
    return route.continue();
  });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  return { external, errors };
}

async function shot(page: Page, name: string, fullPage = true) {
  // Página inteira a partir do topo: evita o artefato do cabeçalho fixo desenhado no meio da captura.
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage, animations: "disabled" });
}

const input = (page: Page) => page.locator("#value");
const verifyBtn = (page: Page) => page.getByRole("button", { name: "Verificar", exact: true });
const result = (page: Page) => page.locator(".result-slot");

async function verifyValue(page: Page, value: string) {
  await input(page).fill(value);
  const t0 = Date.now();
  await verifyBtn(page).click();
  await expect(page.locator("#result-title")).toBeVisible();
  return Date.now() - t0;
}

async function chooseMode(page: Page, label: string) {
  await page.locator("label.mode", { hasText: label }).click();
}

test.describe("Investor Shield", () => {
  test("página inicial: aviso de cenário fictício, CSP declarada, nenhuma requisição externa", async ({ page }, info) => {
    const g = await guard(page);
    const t0 = Date.now();
    await page.goto("/");
    await expect(page.getByRole("note")).toContainText("fictícios");
    timings[`inicio_visivel_ms_${info.project.name}`] = Date.now() - t0;
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    await shot(page, `${info.project.name}-01-inicio`);
    expect(g.external).toEqual([]);
    expect(g.errors).toEqual([]);
  });

  test("caso do bônus: PERIGO, cinco camadas, modelo rotulado e evidência EVM registrada (não ao vivo)", async ({ page }, info) => {
    const g = await guard(page);
    await page.goto("/");
    const t0 = Date.now();
    await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
    const panel = page.locator("section.tx-panel");
    await expect(panel).toHaveAttribute("data-risk", "PERIGO");
    timings[`caso_bonus_ms_${info.project.name}`] = Date.now() - t0;
    await expect(panel.locator("ol.tx-layers li")).toHaveCount(5);
    await expect(panel).toContainText("Modelo semântico do ERC-20 — não constitui execução EVM.");
    await expect(panel).toContainText("ilimitada (2^256-1)");
    await expect(panel.locator(".evm-evidence")).toContainText("não disponível nesta demonstração");
    await expect(panel.locator(".evm-badge")).toContainText("não é execução ao vivo");
    await expect(panel.locator('.evm-case[data-case="C08"]')).toContainText("Transação confirmada no laboratório");
    await expect(panel.locator('.evm-case[data-case="C11"]')).toContainText("Saldo de investidor");
    await expect(panel.locator(".evm-evidence")).toContainText("não comprova como esse contrato se comporta");
    await expect(page.locator(".result-slot")).toContainText("Ficha desta consulta");
    await shot(page, `${info.project.name}-02-caso-bonus`);
    expect(g.external).toEqual([]);
    expect(g.errors).toEqual([]);
  });

  test("link direto #/?caso=bonus abre o caso", async ({ page }) => {
    await page.goto("/#/?caso=bonus");
    await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
  });

  test("todos os exemplos fictícios do verificador produzem resultado", async ({ page }, info) => {
    test.skip(!isDesktop(info.project.name), "matriz completa só no desktop");
    const g = await guard(page);
    await page.goto("/");
    const labels = await page.locator("details.examples button.chip-btn").allTextContents();
    expect(labels.length).toBeGreaterThanOrEqual(10);
    for (const [i, label] of labels.entries()) {
      if (await page.getByRole("button", { name: "Editar" }).isVisible()) await page.getByRole("button", { name: "Editar" }).click();
      await page.locator("details.examples summary").click({ trial: false }).catch(() => undefined);
      if (!(await page.locator("details.examples").evaluate((d) => (d as HTMLDetailsElement).open))) await page.locator("details.examples summary").click();
      await page.locator("details.examples button.chip-btn", { hasText: label.trim() }).first().click();
      const t0 = Date.now();
      await verifyBtn(page).click();
      await expect(page.locator("#result-title")).toBeVisible();
      timings[`exemplo_${i + 1}_ms`] = Date.now() - t0;
    }
    expect(g.external).toEqual([]);
    expect(g.errors).toEqual([]);
  });

  test("modo transação: os cinco exemplos têm o risco esperado", async ({ page }, info) => {
    test.skip(!isDesktop(info.project.name), "matriz completa só no desktop");
    await page.goto("/");
    await chooseMode(page, "Transação");
    const expected = ["BAIXO", "PERIGO", "BAIXO", "BAIXO", "INDETERMINADO"];
    for (const [i, risk] of expected.entries()) {
      if (await page.getByRole("button", { name: "Editar" }).isVisible()) await page.getByRole("button", { name: "Editar" }).click();
      await page.locator(".tx-examples button, .chips button").nth(i).click();
      await verifyBtn(page).click();
      await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", risk);
      if (risk === "INDETERMINADO") await expect(page.locator(".evm-evidence")).toContainText("Não há execução registrada");
    }
    await shot(page, "desktop-03-transacao-indeterminada");
  });

  test("código sem texto: 'Código encontrado no registro', sem tranquilização indevida", async ({ page }, info) => {
    await page.goto("/");
    await verifyValue(page, "AUR-7K2M-Q9PX");
    await expect(result(page)).toContainText("Código encontrado no registro");
    await expect(result(page)).not.toContainText("Nada contradiz");
    await shot(page, `${info.project.name}-04-codigo-sem-texto`);
  });

  test("comparação de mensagens: texto adulterado com código verdadeiro", async ({ page }, info) => {
    await page.goto("/");
    await verifyValue(
      page,
      "Aurora Investimentos informa: a assembleia de cotistas do fundo Aurora Renda (fictício) será realizada em 15/12/2026, às 10h, pelo link https://aurora-assembleia.example/votar.\nNão solicitamos senhas, códigos ou transferências por e-mail.\nCódigo: AUR-7K2M-Q9PX",
    );
    await expect(page.locator(".result-slot section").filter({ hasText: /mensagem|comunicado/i }).first()).toBeVisible();
    await shot(page, `${info.project.name}-05-comparacao-mensagem`);
  });

  test("PDF: original confere e versão alterada é detectada (hash local)", async ({ page }, info) => {
    test.skip(!isDesktop(info.project.name), "upload só no desktop");
    await page.goto("/");
    await chooseMode(page, "PDF");
    await page.locator("#file").setInputFiles(join(EXAMPLES, "informe-2026-oficial-ficticio.pdf"));
    await verifyBtn(page).click();
    await expect(page.locator("#result-title")).toBeVisible();
    const ok = await result(page).innerText();
    if (await page.getByRole("button", { name: "Editar" }).isVisible()) await page.getByRole("button", { name: "Editar" }).click();
    await page.locator("#file").setInputFiles(join(EXAMPLES, "informe-2026-alterado-ficticio.pdf"));
    await verifyBtn(page).click();
    await expect(page.locator("#result-title")).toBeVisible();
    const bad = await result(page).innerText();
    expect(ok).not.toEqual(bad);
    await shot(page, "desktop-06-pdf-alterado");
  });

  test("resultado obsoleto: editar a entrada invalida o resultado", async ({ page }) => {
    await page.goto("/");
    await verifyValue(page, "https://portal.aurora-invest.example/investidor");
    await page.getByRole("button", { name: "Editar" }).click();
    await input(page).fill("https://portal.aurora-invest.example/investidorX");
    await expect(page.locator("#result-title")).toHaveCount(0);
  });

  test("respostas fora de ordem: só o resultado da última verificação aparece", async ({ page }, info) => {
    test.skip(!isDesktop(info.project.name), "só no desktop");
    // A primeira busca do registro é atrasada em 1,5 s para que a resposta antiga chegue DEPOIS da mudança.
    let first = true;
    await page.route("**/registry/*.json", async (route) => {
      if (first) {
        first = false;
        await new Promise((r) => setTimeout(r, 1500));
      }
      await route.continue();
    });
    await page.goto("/");
    await chooseMode(page, "Transação");
    await page.locator(".chips button").nth(2).click(); // revogar (approve 0): resultado esperado BAIXO
    await verifyBtn(page).click();
    // Enquanto a primeira consulta está pendente, a pessoa troca a solicitação.
    await page.locator(".chips button").nth(1).click(); // permissão ilimitada
    await page.waitForTimeout(2000); // a resposta antiga chega aqui e precisa ser descartada
    await expect(page.locator("section.tx-panel")).toHaveCount(0);
    await verifyBtn(page).click();
    await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
    await expect(page.locator("section.tx-panel")).toHaveCount(1);
  });
});

test.describe("Quiet Intelligence: três níveis e seletor das quatro dimensões", () => {
  test("nível 1 primeiro; seletor navegável por teclado com foco preservado; nível 3 recolhido", async ({ page }, info) => {
    const g = await guard(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
    await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
    // Nível 1 visível de imediato (inclusive no celular): recomendação e próxima ação.
    await expect(page.locator("#result-title")).toBeVisible();
    await expect(page.locator(".verdict .todo")).toBeVisible();
    await expect(page.locator(".critical")).toBeVisible();
    // Seletor: quatro abas, a mais grave selecionada, setas e Home/End movem foco e seleção.
    const tabs = page.locator('[role="tablist"][aria-label="Dimensões da análise"] [role="tab"]');
    await expect(tabs).toHaveCount(4);
    const selected = page.locator('[role="tab"][aria-selected="true"]');
    await expect(selected).toHaveAttribute("data-tone", "bad");
    await selected.focus();
    await page.keyboard.press("Home");
    await expect(tabs.nth(0)).toBeFocused();
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#dim-panel")).toContainText("Procedência");
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(page.locator("#dim-panel")).toContainText("Validade e atualidade");
    await page.keyboard.press("End");
    await expect(tabs.nth(3)).toBeFocused();
    await expect(page.locator("#dim-panel")).toContainText("Autorização financeira");
    await tabs.nth(2).click();
    await expect(page.locator("#dim-panel mark").first()).toBeVisible();
    // Nada de barra de porcentagem nem pontuação agregada.
    expect(await page.locator(".result-slot").innerText()).not.toMatch(/\d+\s*%/);
    // Nível 3 recolhido por padrão e acessível.
    const inv = page.locator("details.investigate");
    await expect(inv).not.toHaveAttribute("open", "");
    await inv.locator("> summary").click();
    await expect(page.getByText("Ficha desta consulta")).toBeVisible();
    await shot(page, `${info.project.name}-qi-tres-niveis`);
    expect(g.external).toEqual([]);
    expect(g.errors).toEqual([]);
  });
});

test.describe("Anatomia de uma fraude", () => {
  test("as 11 etapas executadas no sandbox, com A/B/C, comunicado autêntico perigoso e rollback", async ({ page }, info) => {
    test.skip(!isDesktop(info.project.name), "jornada completa no desktop; o mobile roda o percurso reduzido");
    test.setTimeout(180_000);
    const g = await guard(page);
    await page.goto("/#/anatomia");
    const steps = page.locator('nav[aria-label="Etapas da jornada"] button.step-btn');
    await expect(steps).toHaveCount(11);
    for (let i = 0; i < 11; i++) {
      await steps.nth(i).click();
      const panel = page.locator("section.step-panel");
      for (let k = 0; k < 6; k++) {
        const btn = panel.locator("button.act-btn:not(.is-done):not([disabled])").first();
        if ((await btn.count()) === 0) break;
        await btn.click();
        await expect(panel.locator("button.act-btn", { hasText: "Executando…" })).toHaveCount(0, { timeout: 30_000 });
      }
      await shot(page, `desktop-anatomia-etapa-${String(i + 1).padStart(2, "0")}`);
      if (i === 2) await expect(panel).toContainText("PERIGO");
    }
    await steps.nth(8).click();
    const p9 = page.locator("section.step-panel");
    await expect(p9).toContainText("Cancelado");
    await expect(p9.locator("section[aria-labelledby='ab-title']")).toBeVisible();
    await expect(page.locator("section.scenario-matrix")).toBeVisible();
    expect(g.external).toEqual([]);
    expect(g.errors).toEqual([]);
  });

  test("percurso reduzido (etapas 1 e 4) funciona no dispositivo atual", async ({ page }, info) => {
    await page.goto("/#/anatomia");
    const steps = page.locator('nav[aria-label="Etapas da jornada"] button.step-btn');
    await steps.nth(0).click();
    const act = page.locator("section.step-panel button.act-btn").first();
    if (await act.count()) await act.click();
    await steps.nth(3).click();
    const act4 = page.locator("section.step-panel button.act-btn").first();
    if (await act4.count()) {
      await act4.click();
      await expect(page.locator("section.step-panel button.act-btn", { hasText: "Executando…" })).toHaveCount(0, { timeout: 30_000 });
    }
    await shot(page, `${info.project.name}-anatomia-etapa-04`);
  });
});

test.describe("Trust Explorer", () => {
  test("todas as abas renderizam (EVM, Sepolia, evidências, metodologia, limitações e matriz)", async ({ page }, info) => {
    const g = await guard(page);
    await page.goto("/#/evidencias");
    // A rota é carregada sob demanda (divisão de código): espera a lista de abas existir.
    await expect(page.getByRole("tablist")).toBeVisible();
    const tabs = page.getByRole("tab");
    const n = await tabs.count();
    expect(n).toBeGreaterThanOrEqual(9);
    for (let i = 0; i < n; i++) {
      await tabs.nth(i).click();
      await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
      const name = ((await tabs.nth(i).textContent()) ?? `aba${i}`).trim().toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-");
      if (isDesktop(info.project.name)) await shot(page, `desktop-trust-explorer-${name}`);
    }
    await page.getByRole("tab", { name: "Execução EVM" }).click();
    await expect(page.locator("main")).toContainText("não é execução ao vivo");
    await page.getByRole("tab", { name: "Sepolia" }).click();
    await expect(page.locator("main")).toContainText("rede de teste");
    await page.getByRole("tab", { name: "Limitações" }).click();
    await expect(page.locator("main")).toContainText("métricas publicadas são da rules-v1.0");
    // Teclado nas abas do Trust Explorer.
    await page.getByRole("tab", { name: "Limitações" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: /matriz/i })).toBeFocused();
    await page.getByRole("tab", { name: /matriz/i }).click();
    await expect(page.locator("main")).toContainText("D10");
    await expect(page.locator("main")).toContainText("PARCIAL");
    expect(g.external).toEqual([]);
    expect(g.errors).toEqual([]);
  });
});

test.describe("responsividade, temas, acessibilidade, CSP e XSS", () => {
  const WIDTHS = [320, 390, 768, 1280, 1920];

  test("larguras 320–1920: sem rolagem horizontal; capturas claro e escuro", async ({ page }, info) => {
    test.skip(!isDesktop(info.project.name), "matriz de larguras no desktop");
    test.setTimeout(240_000);
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: w < 768 ? 800 : 900 });
      for (const theme of ["light", "dark"] as const) {
        await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
        await page.goto("/");
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
        await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
        // Nível 1 e a ficha de autorização visíveis sem abrir nada; camadas 2–5 a um clique (nível 3).
        await expect(page.locator(".auth-facts")).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `rolagem horizontal em ${w}px (${theme})`).toBeLessThanOrEqual(1);
        await shot(page, `largura-${w}-${theme}-caso-bonus`, w <= 390);
        await page.locator("details.layers-detail > summary").click();
        await expect(page.locator(".evm-badge")).toBeVisible();
        const o1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(o1, `rolagem horizontal com as camadas abertas em ${w}px (${theme})`).toBeLessThanOrEqual(1);
        for (const route of ["#/anatomia", "#/evidencias"]) {
          await page.goto(`/${route}`);
          await expect(page.locator("main")).toBeVisible();
          const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(o2, `rolagem horizontal em ${route} ${w}px (${theme})`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test("teclado: pular para o conteúdo, foco visível, verificar com Enter e foco no resultado", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.locator("a.skip")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
    await input(page).focus();
    const outline = await input(page).evaluate((el) => {
      const s = getComputedStyle(el);
      return `${s.outlineStyle} ${s.outlineWidth} ${s.boxShadow}`;
    });
    expect(outline).not.toBe("none 0px none");
    await input(page).fill("https://portal.aurora-invest.example/investidor");
    await page.keyboard.press("Enter");
    await expect(page.locator("#result-title")).toBeFocused();
  });

  test("contraste do texto principal ≥ 4,5:1 nos dois temas", async ({ page }) => {
    for (const theme of ["light", "dark"] as const) {
      await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
      await page.goto("/");
      await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
      await expect(page.locator("section.tx-panel")).toBeVisible();
      const worst = await page.evaluate(() => {
        const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
        const lum = ([r, g, b]: number[]) => {
          const f = (v: number) => {
            const x = v / 255;
            return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * f(r ?? 0) + 0.7152 * f(g ?? 0) + 0.0722 * f(b ?? 0);
        };
        const bgOf = (el: Element | null): number[] => {
          while (el) {
            const c = parse(getComputedStyle(el).backgroundColor);
            if (c.length >= 3 && (c[3] === undefined || c[3] > 0.95)) return c;
            el = el.parentElement;
          }
          return [255, 255, 255];
        };
        const out: Array<{ sel: string; ratio: number }> = [];
        for (const sel of ["body", "#result-title", ".tx-panel h3", ".model-label", ".evm-badge", ".foot", "nav a"]) {
          const el = document.querySelector(sel);
          if (!el) continue;
          const fg = lum(parse(getComputedStyle(el).color));
          const bg = lum(bgOf(el));
          out.push({ sel, ratio: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) });
        }
        return out;
      });
      for (const w of worst) expect(w.ratio, `${theme} ${w.sel}`).toBeGreaterThanOrEqual(4.5);
      timings[`contraste_min_${theme}`] = Math.round(Math.min(...worst.map((w) => w.ratio)) * 100) / 100;
    }
  });

  test("movimento reduzido respeitado e significado não depende só de cor (escala de cinza)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
    const panel = page.locator("section.tx-panel");
    await expect(panel).toBeVisible();
    const durations = await page.evaluate(() => [...document.querySelectorAll("*")].map((e) => getComputedStyle(e)).filter((s) => s.animationName !== "none").map((s) => Number.parseFloat(s.animationDuration)));
    expect(durations.every((d) => d <= 0.01)).toBe(true);
    // Rótulo textual e ícone acompanham a cor em cada camada de risco.
    await expect(panel.locator("h3")).toContainText(/Perigo|PERIGO/);
    expect(await panel.locator("h3 svg").count()).toBeGreaterThan(0);
    // A CSP bloqueia estilos injetados (style-src 'self'); a escala de cinza usa a emulação de visão do próprio Chromium.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedVisionDeficiency", { type: "achromatopsia" });
    await shot(page, "desktop-escala-de-cinza-caso-bonus");
  });

  test("XSS: cargas na entrada não executam e a CSP bloqueia script em linha", async ({ page }) => {
    const g = await guard(page);
    let dialog = false;
    page.on("dialog", (d) => {
      dialog = true;
      void d.dismiss();
    });
    await page.goto("/");
    for (const payload of ['<img src=x onerror="window.__xss=1">', "<script>window.__xss=2</script>", '"><svg onload="window.__xss=3">', "javascript:window.__xss=4"]) {
      if (await page.getByRole("button", { name: "Editar" }).isVisible()) await page.getByRole("button", { name: "Editar" }).click();
      await input(page).fill(payload);
      await verifyBtn(page).click();
      await expect(page.locator("#result-title")).toBeVisible();
    }
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    const blocked = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          document.addEventListener("securitypolicyviolation", () => resolve(true), { once: true });
          const s = document.createElement("script");
          s.textContent = "window.__inline = 1";
          document.body.appendChild(s);
          setTimeout(() => resolve(false), 1500);
        }),
    );
    expect(blocked).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { __inline?: number }).__inline)).toBeUndefined();
    expect(dialog).toBe(false);
    expect(g.external).toEqual([]);
  });
});

// O Playwright exige desestruturação no primeiro parâmetro dos ganchos, mesmo sem fixtures.
// eslint-disable-next-line no-empty-pattern
test.afterAll(async ({}, info) => {
  writeFileSync(join(ROOT, "test-results", `homolog-timings-${info.project.name}.json`), `${JSON.stringify(timings, null, 2)}\n`);
});
