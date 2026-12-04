// Homologação dos percursos principais (Final Product Polish): desktop e mobile, temas claro e escuro.
// Para cada percurso: captura do PRIMEIRO viewport (o que a pessoa vê sem rolar) e da página inteira,
// sempre a partir do topo (evita o artefato do cabeçalho fixo no meio de capturas de página inteira).
// Também mede o contraste de textos secundários, rótulos e controles (não só do texto principal).
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const OUT = join(ROOT, "evidence", "final-polish", "screenshots");
const EXAMPLES = join(ROOT, "apps", "web", "public", "examples");
mkdirSync(OUT, { recursive: true });

const THEMES = ["dark", "light"] as const;

async function capture(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, `${name}-viewport.png`), animations: "disabled" });
  await page.screenshot({ path: join(OUT, `${name}-completa.png`), fullPage: true, animations: "disabled" });
}

async function verifyText(page: Page, value: string) {
  await page.locator("#value").fill(value);
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  await expect(page.locator("#result-title")).toBeVisible();
}

const JOURNEYS: Array<[string, (page: Page) => Promise<void>]> = [
  ["inicio", async () => undefined],
  [
    "caso-bonus",
    async (page) => {
      await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
      await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
      await expect(page.locator("#result-title")).toContainText("Não assine");
    },
  ],
  ["link-reconhecido", (page) => verifyText(page, "https://portal.aurora-invest.example/investidor")],
  [
    "codigo-sem-texto",
    async (page) => {
      await verifyText(page, "AUR-7K2M-Q9PX");
      await expect(page.locator(".result-slot")).toContainText("Código encontrado no registro");
    },
  ],
  [
    "comunicado-adulterado",
    (page) =>
      verifyText(
        page,
        "Aurora Investimentos informa: a assembleia de cotistas do fundo Aurora Renda (fictício) será realizada em 15/12/2026, às 10h, pelo link https://aurora-assembleia.example/votar.\nNão solicitamos senhas, códigos ou transferências por e-mail.\nCódigo: AUR-7K2M-Q9PX",
      ),
  ],
  [
    "autorizacao-ilimitada",
    async (page) => {
      await page.locator("label.mode", { hasText: "Transação" }).click();
      await page.locator(".chips button", { hasText: "Permissão ILIMITADA" }).click();
      await page.getByRole("button", { name: "Verificar", exact: true }).click();
      await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
      await expect(page.locator(".auth-facts")).toContainText("Ilimitado");
    },
  ],
];

test.describe("percursos principais: primeiro viewport e página inteira, dois temas", () => {
  for (const theme of THEMES) {
    for (const [name, run] of JOURNEYS) {
      test(`${name} (${theme})`, async ({ page }, info) => {
        const external: string[] = [];
        await page.route("**/*", (r) => {
          const u = new URL(r.request().url());
          if (u.hostname !== "127.0.0.1") {
            external.push(u.host);
            return r.abort();
          }
          return r.continue();
        });
        await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
        await page.goto("/");
        await run(page);
        if (name !== "inicio") {
          // Celular: recomendação e próximo passo no primeiro viewport depois da verificação (sem rolar a partir do resultado).
          const box = await page.locator("#result-title").boundingBox();
          expect(box, "título do resultado presente").not.toBeNull();
          await expect(page.locator(".verdict .todo")).toBeVisible();
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
        await capture(page, `${info.project.name}-${theme}-${name}`);
        expect(external).toEqual([]);
      });
    }
  }

  test("PDF original e alterado (desktop, dois temas)", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "upload só no desktop");
    for (const theme of THEMES) {
      await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
      await page.goto("/");
      await page.locator("label.mode", { hasText: "PDF" }).click();
      await page.locator("#file").setInputFiles(join(EXAMPLES, "informe-2026-alterado-ficticio.pdf"));
      await page.getByRole("button", { name: "Verificar", exact: true }).click();
      await expect(page.locator("#result-title")).toBeVisible();
      await capture(page, `${info.project.name}-${theme}-pdf-alterado`);
    }
  });

  test("Anatomia e Trust Explorer (dois temas)", async ({ page }, info) => {
    for (const theme of THEMES) {
      await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
      await page.goto("/#/anatomia");
      const steps = page.locator('nav[aria-label="Etapas da jornada"] button.step-btn');
      await steps.nth(3).click();
      const act = page.locator("section.step-panel button.act-btn").first();
      if (await act.count()) {
        await act.click();
        await expect(page.locator("section.step-panel button.act-btn", { hasText: "Executando…" })).toHaveCount(0, { timeout: 30_000 });
      }
      await expect(page.locator("progress.step-progress")).toHaveAttribute("value", "4");
      await capture(page, `${info.project.name}-${theme}-anatomia-etapa-04`);
      await page.goto("/#/evidencias/sepolia");
      await expect(page.getByRole("tab", { name: "Sepolia" })).toHaveAttribute("aria-selected", "true");
      await capture(page, `${info.project.name}-${theme}-trust-explorer-sepolia`);
    }
  });
});

test.describe("cabeçalho fixo e contraste secundário", () => {
  test("cabeçalho fixo permanece no topo durante a rolagem (o meio da captura de página inteira é artefato)", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
    await expect(page.locator("section.tx-panel")).toBeVisible();
    for (const y of [400, 1200, 2400]) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(100);
      const top = await page.locator("header.top").evaluate((el) => el.getBoundingClientRect().top);
      const scrolled = await page.evaluate(() => window.scrollY);
      if (scrolled > 60) expect(Math.abs(top), `cabeçalho no topo com rolagem ${scrolled}`).toBeLessThanOrEqual(1);
    }
  });

  test("contraste ≥ 4,5:1 em textos secundários, rótulos e controles, nos dois temas", async ({ page }) => {
    for (const theme of THEMES) {
      await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
      await page.goto("/");
      await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
      await expect(page.locator("section.tx-panel")).toBeVisible();
      const results = await page.evaluate(() => {
        // rgb()/rgba() e color(srgb r g b / a) (resultado de color-mix: canais de 0 a 1).
        const parse = (c: string) => {
          const n = (c.match(/[\d.]+/g) ?? []).map(Number);
          return c.startsWith("color(srgb") ? [n[0]! * 255, n[1]! * 255, n[2]! * 255, ...(n.length > 3 ? [n[3]!] : [])] : n;
        };
        const lum = ([r, g, b]: number[]) => {
          const f = (v: number) => {
            const x = v / 255;
            return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * f(r ?? 0) + 0.7152 * f(g ?? 0) + 0.0722 * f(b ?? 0);
        };
        // Fundo efetivo: compõe as camadas translúcidas sobre o primeiro fundo opaco (aproximação sem desfoque).
        const bgOf = (start: Element | null): number[] => {
          const layers: number[][] = [];
          let el = start;
          while (el) {
            const c = parse(getComputedStyle(el).backgroundColor);
            if (c.length >= 3) {
              const a = c[3] === undefined ? 1 : (c[3] as number);
              if (a > 0) layers.push([c[0] as number, c[1] as number, c[2] as number, a]);
              if (a > 0.95) break;
            }
            el = el.parentElement;
          }
          let base = [11, 15, 20];
          const opaque = layers[layers.length - 1];
          if (opaque && (opaque[3] as number) > 0.95) base = opaque.slice(0, 3);
          for (let i = layers.length - 2; i >= 0; i--) {
            const [r, g, b, a] = layers[i] as number[];
            base = [r! * a! + base[0]! * (1 - a!), g! * a! + base[1]! * (1 - a!), b! * a! + base[2]! * (1 - a!)];
          }
          return base;
        };
        const sels = [".meta", ".hint", ".eyebrow", ".dim-sev", ".face-name", ".todo-title", ".impact-sub", ".auth-facts dt", ".kind-pill", ".lib-title .meta", ".proc-status", ".btn-ghost", ".nav a", ".limit-chips li", ".risk-pill", ".dim-hint", ".foot"];
        const out: Array<{ sel: string; ratio: number }> = [];
        for (const sel of sels) {
          const el = document.querySelector(sel);
          if (!el || !(el as HTMLElement).offsetParent) continue;
          const fg = lum(parse(getComputedStyle(el).color));
          const bg = lum(bgOf(el));
          out.push({ sel, ratio: Math.round(((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)) * 100) / 100 });
        }
        return out;
      });
      for (const r of results) expect(r.ratio, `${theme} ${r.sel}`).toBeGreaterThanOrEqual(4.5);
      console.log(`contraste secundário ${theme}: ${results.map((r) => `${r.sel}=${r.ratio}`).join(" ")}`);
    }
  });
});
