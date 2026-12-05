// Regressão dos achados da homologação externa (M-01, M-02, L-01) e da matriz D01–D14 sincronizada na demo.
import { expect, test } from "@playwright/test";

test("M-01: a Ajuda fecha ao trocar de rota, com Esc e ao clicar fora", async ({ page }) => {
  await page.goto(`/?r=${Date.now()}`);
  const help = page.locator("details.help");
  await page.locator("details.help > summary").click();
  await expect(help).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(help).not.toHaveAttribute("open", "");
  await expect(page.locator("details.help > summary")).toBeFocused();
  await page.locator("details.help > summary").click();
  const vp = page.viewportSize() ?? { width: 390, height: 800 };
  await page.mouse.click(8, vp.height - 8);
  await expect(help).not.toHaveAttribute("open", "");
  await page.locator("details.help > summary").click();
  await page.evaluate(() => {
    window.location.hash = "#/anatomia";
  });
  await expect(page.locator("section.step-panel")).toBeVisible();
  await expect(help).not.toHaveAttribute("open", "");
});

test("M-02: texto da dimensão de atualidade não nega a âncora publicada", async ({ page }) => {
  await page.goto(`/?r=${Date.now()}`);
  await page.locator("#value").fill("https://portal.aurora-invest.example/investidor");
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  await expect(page.locator("#result-title")).toBeVisible();
  await page.locator('[role="tab"][data-face="2"]').click();
  await expect(page.locator("#dim-panel")).toContainText("a âncora do registro na Sepolia só é consultada sob demanda");
  await expect(page.locator("#dim-panel")).not.toContainText("sem âncora em blockchain");
});

test("L-01: o caso do bônus roda quando o endereço muda na mesma página", async ({ page }) => {
  await page.goto(`/?r=${Date.now()}`);
  await page.locator("#value").fill("https://portal.aurora-invest.example/investidor");
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  await expect(page.locator("#result-title")).toBeVisible();
  await page.evaluate(() => {
    window.location.hash = "#/?caso=bonus";
  });
  await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
  await expect(page.locator("#result-title")).toContainText("Não assine esta solicitação");
});

test("matriz D01–D14 da demo sincronizada com a matriz documentada (D02 concluído)", async ({ page }) => {
  await page.goto("/#/evidencias/matriz");
  const row = page.locator("tr", { has: page.locator("th", { hasText: "D02" }) });
  await expect(row).toContainText("CONCLUÍDO");
  await expect(page.locator("tr", { has: page.locator("th", { hasText: "D11" }) })).toContainText("CONCLUÍDO");
  await expect(page.locator("tr", { has: page.locator("th", { hasText: "D14" }) })).toContainText("PARCIAL");
});

test("Trust Explorer, Limitações: rodada qualitativa com seis pessoas, com link para o relatório", async ({ page }) => {
  await page.goto("/#/evidencias/limitacoes");
  const main = page.locator("main");
  await expect(main).toContainText("Rodada qualitativa com seis pessoas; compreensão e tempo de decisão não medidos formalmente");
  await expect(main).not.toContainText("Sem teste com usuários");
  await expect(page.getByRole("link", { name: /relatório da rodada qualitativa/ })).toHaveAttribute("href", /AEGIS_HUMAN_VALIDATION_REPORT\.md$/);
});

test("M-02 (complemento): a nota de cenário do núcleo aparece corrigida na Procedência e na investigação", async ({ page }) => {
  await page.goto(`/?r=${Date.now()}`);
  await page.locator("#value").fill("https://aurora-invest-seguranca.example/validacao");
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  await expect(page.locator("#result-title")).toBeVisible();
  await page.locator('[role="tab"][data-face="1"]').click();
  await expect(page.locator("#dim-panel")).not.toContainText("sem âncora em blockchain");
  await page.locator("details.investigate > summary").click();
  await expect(page.locator(".result-slot")).not.toContainText("sem âncora em blockchain");
  await expect(page.locator(".result-slot")).toContainText("a âncora do registro na Sepolia só é consultada sob demanda");
});
