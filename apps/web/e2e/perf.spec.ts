// Medições de desempenho em navegador real (Chromium local). Condições registradas junto com cada número.
// "Modesto" = CPU 4× mais lenta e rede emulada (150 ms de latência, 1,6 Mbit/s de descida) via CDP.
// Nada aqui valida a meta de dez segundos com pessoas: são medições computacionais.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const out: Record<string, unknown> = { conditions: {} };

async function jsBytes(page: Page) {
  return page.evaluate(() =>
    (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter((r) => r.name.endsWith(".js")).reduce((s, r) => s + r.decodedBodySize, 0),
  );
}
async function nav(page: Page) {
  return page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    return { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) };
  });
}
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] as number;

async function measure(page: Page, label: string) {
  const routes: Record<string, unknown> = {};
  for (const [name, path, ready] of [
    ["inicio", "/", "Descobrir o que a assinatura autoriza"],
    ["anatomia", "/#/anatomia", "Comunicação adulterada"],
    ["trust_explorer", "/#/evidencias", "Trust Explorer"],
  ] as const) {
    const t0 = Date.now();
    await page.goto(path);
    await expect(page.getByText(ready).first()).toBeVisible();
    routes[name] = { visivel_ms: Date.now() - t0, ...(await nav(page)), js_bytes_decodificados: await jsBytes(page) };
  }
  await page.goto("/");
  const bonus: number[] = [];
  for (let i = 0; i < 5; i++) {
    if (await page.getByRole("button", { name: "Nova verificação" }).isVisible()) {
      await page.goto("/");
    }
    const t0 = Date.now();
    await page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" }).click();
    await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
    bonus.push(Date.now() - t0);
    await page.goto("/");
  }
  const link: number[] = [];
  for (let i = 0; i < 5; i++) {
    await page.goto("/");
    await page.locator("#value").fill("https://portal.aurora-invest.example/investidor");
    const t0 = Date.now();
    await page.getByRole("button", { name: "Verificar", exact: true }).click();
    await expect(page.locator("#result-title")).toBeVisible();
    link.push(Date.now() - t0);
  }
  out[label] = { rotas: routes, caso_bonus_ms: { mediana: median(bonus), amostras: bonus }, verificacao_link_ms: { mediana: median(link), amostras: link } };
}

test.describe("desempenho", () => {
  test("máquina local sem restrição e perfil modesto emulado", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "medição única no desktop");
    test.setTimeout(240_000);
    out.conditions = {
      servidor: "tools/e2e/serve-static.ts em 127.0.0.1 (sem compressão HTTP)",
      navegador: "Chromium headless do Playwright",
      viewport: page.viewportSize(),
      perfil_modesto: "CDP: Emulation.setCPUThrottlingRate 4; Network.emulateNetworkConditions latência 150 ms, 1,6 Mbit/s descida, 750 kbit/s subida; cache desativado",
    };
    await measure(page, "local_sem_restricao");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await measure(page, "perfil_modesto_emulado");
    writeFileSync(join(ROOT, "test-results", "perf.json"), `${JSON.stringify(out, null, 2)}\n`);
  });
});
