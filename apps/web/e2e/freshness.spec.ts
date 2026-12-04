// Consulta opcional de atualidade em rede (contrato publicado na Sepolia).
// - Sempre: com a rede bloqueada, a falha é explícita e a verificação local continua válida.
// - Só com AEGIS_LIVE_RPC=1: consulta REAL ao provedor aprovado, conferindo que nenhum dado da entrada sai.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PROVIDER = "ethereum-sepolia-rpc.publicnode.com";
mkdirSync(join(ROOT, "evidence", "final-polish", "screenshots"), { recursive: true });
const URL_CHECKED = "https://portal.aurora-invest.example/investidor";

async function verifyOfficialUrl(page: Page) {
  await page.goto("/");
  await page.locator("#value").fill(URL_CHECKED);
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  await expect(page.locator("#result-title")).toBeVisible();
  await expect(page.locator(".net-fresh")).toContainText("IP e horário");
}

test("sem rede: falha explícita, verificação local preservada, nenhuma consulta antes do clique", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "uma vez");
  const hits: string[] = [];
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname !== "127.0.0.1") {
      hits.push(u.host);
      return r.abort();
    }
    return r.continue();
  });
  await verifyOfficialUrl(page);
  expect(hits).toEqual([]);
  await page.getByRole("button", { name: "Consultar atualidade na rede (opcional)" }).click();
  await expect(page.locator("[data-freshness]")).toHaveAttribute("data-freshness", "NAO_CONFIRMADA", { timeout: 30_000 });
  await expect(page.locator("[data-freshness]")).toContainText("a verificação local continua válida");
  await expect(page.locator("section.result").first()).toHaveAttribute("data-state", "RECOGNIZED");
  expect(hits.every((h) => h === PROVIDER)).toBe(true);
  // Sincronização depois da falha: tudo continua dizendo "não confirmada" (nada sobe como confirmado).
  await expect(page.locator(".verdict .limit-chips")).toContainText("Atualidade não confirmada na rede");
  await expect(page.locator('[role="tab"][data-face="2"]')).toContainText("atualidade não confirmada");
  await expect(page.locator("section.assessment")).toHaveAttribute("data-net", "NAO_CONFIRMADA");
  await expect(page.locator(".proc-status")).toHaveAttribute("data-net", "NAO_CONFIRMADA");
});

test("ao vivo (AEGIS_LIVE_RPC=1): versão corrente observada no contrato, só leituras públicas enviadas", async ({ page }, info) => {
  test.skip(process.env.AEGIS_LIVE_RPC !== "1" || info.project.name !== "desktop-chromium", "consulta real só sob demanda");
  test.setTimeout(90_000);
  const bodies: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).host === PROVIDER) bodies.push(r.postData() ?? "");
  });
  await verifyOfficialUrl(page);
  await page.getByRole("button", { name: "Consultar atualidade na rede (opcional)" }).click();
  const out = page.locator("[data-freshness]");
  await expect(out).toHaveAttribute("data-freshness", "VERSAO_CORRENTE_OBSERVADA", { timeout: 60_000 });
  // Sincronização (achado da captura anterior): veredito, dimensão 2, ficha e indicador global mostram a MESMA observação.
  await expect(page.locator("section.assessment")).toHaveAttribute("data-net", "VERSAO_CORRENTE_OBSERVADA");
  await expect(page.locator(".verdict .limit-chips")).toContainText("Versão corrente observada na Sepolia");
  await expect(page.locator(".verdict .limit-chips")).not.toContainText("Atualidade não confirmada");
  await expect(page.locator('[role="tab"][data-face="2"]')).toContainText("versão corrente observada");
  await expect(page.locator('[role="tab"][data-face="2"]')).toHaveAttribute("data-tone", "ok");
  await expect(page.locator(".evidence-card")).toContainText("versão corrente observada na rede");
  await expect(page.locator(".proc-status")).toHaveAttribute("data-net", "VERSAO_CORRENTE_OBSERVADA");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(ROOT, "evidence", "final-polish", "screenshots", "desktop-sepolia-ao-vivo-sincronizado-viewport.png") });
  const methods = new Set(bodies.flatMap((b) => [...b.matchAll(/"method":"([a-zA-Z_]+)"/g)].map((m) => m[1])));
  expect([...methods].every((m) => ["eth_chainId", "eth_blockNumber", "eth_getBlockByNumber", "eth_getCode", "eth_call"].includes(m as string))).toBe(true);
  expect(bodies.some((b) => b.includes("aurora-invest") || b.includes("investidor"))).toBe(false);
  await page.screenshot({ path: join(ROOT, "evidence", "browser", "screenshots", "desktop-atualidade-ao-vivo.png"), fullPage: true });
  writeFileSync(join(ROOT, "test-results", "live-freshness.json"), `${JSON.stringify({ text: await out.innerText(), methods: [...methods], requests: bodies.length }, null, 2)}\n`);
});

test("resposta tardia da rede depois de a entrada mudar é descartada (nada sobe ao cabeçalho nem ao novo resultado)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "uma vez");
  await page.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === "127.0.0.1") return r.continue();
    await new Promise((res) => setTimeout(res, 2000));
    return r.abort();
  });
  await verifyOfficialUrl(page);
  await page.getByRole("button", { name: "Consultar atualidade na rede (opcional)" }).click();
  await page.getByRole("button", { name: "Editar" }).click();
  await page.locator("#value").fill("https://portal.aurora-lnvest.example/investidor");
  await expect(page.locator("#result-title")).toHaveCount(0);
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  await expect(page.locator("#result-title")).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(page.locator(".proc-status")).toHaveAttribute("data-net", "LOCAL");
  await expect(page.locator("[data-freshness]")).toHaveCount(0);
  await expect(page.locator("section.assessment")).toHaveAttribute("data-net", "LOCAL");
});
