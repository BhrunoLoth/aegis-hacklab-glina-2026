// Hotfix responsivo pós-deploy: regressão por ELEMENTO (não só ausência de rolagem global da página).
// BUG-UI-001: última aba do Trust Explorer cortada (overflow-x oculto). BUG-UI-002: largura útil limitada a 1120 px.
// Zoom do navegador equivale a uma viewport CSS menor: 1920 px a 125% = 1536; a 150% = 1280; a 200% = 960.
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const OUT = join(ROOT, "evidence", "responsive-hotfix", "screenshots");
mkdirSync(OUT, { recursive: true });
const WIDTHS = [320, 360, 390, 414, 768, 960, 1024, 1280, 1366, 1440, 1536, 1600, 1920];
const SHOTS = new Set([360, 390, 1366, 1920]);

/** Elementos cortados: conteúdo maior que a caixa com overflow que recorta, ou além da viewport. */
async function clipped(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out: string[] = [];
    // A faixa de etapas da Anatomia no celular é rolável por desenho (verificada à parte: barra visível e última etapa alcançável).
    const skip = (el: Element) => el.closest(".sr-only, .skip, .table-wrap, textarea, pre, select, input, [hidden], details:not([open]) > :not(summary), .stepper ol");
    for (const el of document.querySelectorAll("header.top *, main *, footer *")) {
      const he = el as HTMLElement;
      if (!he.offsetParent && getComputedStyle(he).position !== "fixed") continue;
      if (skip(el)) continue;
      const r = he.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const name = `${el.tagName.toLowerCase()}.${(he.className || "").toString().split(" ")[0]}`;
      if (r.right > vw + 1 || r.left < -1) out.push(`${name} fora da viewport (${Math.round(r.left)}–${Math.round(r.right)} de ${vw})`);
      const s = getComputedStyle(he);
      if (/(hidden|clip|auto|scroll)/.test(s.overflowX) && he.scrollWidth > he.clientWidth + 2) out.push(`${name} com conteúdo recortado (${he.scrollWidth} > ${he.clientWidth})`);
    }
    return [...new Set(out)].slice(0, 10);
  });
}

async function tabsInside(page: Page) {
  return page.evaluate(() => {
    const list = document.querySelector('[role="tablist"]');
    if (!list) return ["sem lista de abas"];
    const lr = list.getBoundingClientRect();
    return [...list.querySelectorAll('[role="tab"]')]
      .map((t) => ({ t: (t.textContent ?? "").trim(), r: t.getBoundingClientRect() }))
      .filter(({ r }) => r.left < lr.left - 1 || r.right > lr.right + 1 || r.width < 40)
      .map(({ t }) => `aba cortada: ${t}`);
  });
}

test.describe("responsividade por elemento (13 larguras × 2 temas)", () => {
  test.setTimeout(600_000);

  for (const theme of ["dark", "light"] as const) {
    test(`Trust Explorer: todas as abas visíveis e acessíveis por teclado (${theme})`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop-chromium", "matriz de larguras no projeto desktop");
      await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto("/#/evidencias");
        await expect(page.getByRole("tablist")).toBeVisible();
        expect(await tabsInside(page), `${w}px`).toEqual([]);
        const last = page.getByRole("tab", { name: /Matriz/ });
        await expect(last).toBeVisible();
        expect(await last.evaluate((el) => el.getBoundingClientRect().right <= document.documentElement.clientWidth + 1), `${w}px: Matriz dentro da viewport`).toBe(true);
        await page.getByRole("tab", { name: "Visão geral" }).focus();
        await page.keyboard.press("End");
        await expect(last).toBeFocused();
        await expect(last).toHaveAttribute("aria-selected", "true");
        expect(await clipped(page), `${w}px Trust Explorer`).toEqual([]);
        if (SHOTS.has(w)) await page.screenshot({ path: join(OUT, `trust-explorer-${w}-${theme}.png`) });
      }
    });

    test(`Investor Shield, resultado, Anatomia: nada cortado nem fora da viewport (${theme})`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop-chromium", "matriz de larguras no projeto desktop");
      await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto("/");
        expect(await clipped(page), `${w}px início`).toEqual([]);
        if (SHOTS.has(w)) await page.screenshot({ path: join(OUT, `inicio-${w}-${theme}.png`) });
        await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
        await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
        expect(await clipped(page), `${w}px resultado`).toEqual([]);
        if (SHOTS.has(w)) await page.screenshot({ path: join(OUT, `resultado-${w}-${theme}.png`) });
        await page.goto("/#/anatomia");
        await expect(page.locator("section.step-panel")).toBeVisible();
        const strip = await page.locator(".stepper ol").evaluate((ol) => {
          const s = getComputedStyle(ol);
          const scrollable = ol.scrollWidth > ol.clientWidth + 2;
          ol.scrollLeft = ol.scrollWidth;
          const last = (ol.lastElementChild as HTMLElement).getBoundingClientRect();
          const box = ol.getBoundingClientRect();
          return { scrollable, bar: s.scrollbarWidth, lastReachable: last.right <= box.right + 1 };
        });
        if (strip.scrollable) {
          expect(strip.bar, `${w}px faixa de etapas com barra visível`).not.toBe("none");
          expect(strip.lastReachable, `${w}px última etapa alcançável`).toBe(true);
        }
        expect(await clipped(page), `${w}px Anatomia`).toEqual([]);
        if (SHOTS.has(w)) await page.screenshot({ path: join(OUT, `anatomia-${w}-${theme}.png`) });
      }
    });
  }

  test("desktop largo usa a largura disponível (BUG-UI-002) sem linhas de texto excessivas", async ({ page }, info) => {
      test.skip(info.project.name !== "desktop-chromium", "matriz de larguras no projeto desktop");
    for (const w of [1440, 1600, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      for (const route of ["/", "/#/anatomia", "/#/evidencias"]) {
        await page.goto(route);
        await page.locator("main").waitFor();
        const m = await page.evaluate(() => {
          const main = document.querySelector("main") as HTMLElement;
          const lead = document.querySelector(".lead") as HTMLElement | null;
          const ch = lead ? parseFloat(getComputedStyle(lead).fontSize) * 0.5 : 8;
          return { used: main.getBoundingClientRect().width / window.innerWidth, leadCh: lead ? lead.getBoundingClientRect().width / ch : 0 };
        });
        expect(m.used, `${route} em ${w}px usa ≥ 80% da largura`).toBeGreaterThanOrEqual(0.8);
        expect(m.leadCh, `${route} em ${w}px: parágrafo de abertura com medida de leitura`).toBeLessThanOrEqual(90);
      }
    }
  });

  test("cabeçalho e ajuda: controles inteiros e sem sobreposição em todas as larguras", async ({ page }, info) => {
      test.skip(info.project.name !== "desktop-chromium", "matriz de larguras no projeto desktop");
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto("/");
      const overlap = await page.evaluate(() => {
        const items = [...document.querySelectorAll("header.top .brand, header.top .nav a, header.top .proc-status, header.top .help > summary, header.top .icon-btn")].map((e) => e.getBoundingClientRect());
        const bad: string[] = [];
        items.forEach((a, i) =>
          items.slice(i + 1).forEach((b) => {
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${i}`);
          }),
        );
        return bad;
      });
      expect(overlap, `${w}px cabeçalho sem sobreposição`).toEqual([]);
      await page.locator("details.help > summary").click();
      const pop = await page.locator(".help-pop").boundingBox();
      expect(pop && pop.x >= 0 && pop.x + pop.width <= w + 1, `${w}px ajuda dentro da tela`).toBe(true);
      expect(await clipped(page), `${w}px ajuda aberta`).toEqual([]);
    }
  });
});
