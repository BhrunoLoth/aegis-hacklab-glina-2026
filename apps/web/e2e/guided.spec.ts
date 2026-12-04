// Guided Experience: recepção opcional, três caminhos, guia do caso do bônus (resultado real), glossário e regressões.
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const OUT = join(ROOT, "evidence", "guided-experience", "screenshots");
mkdirSync(OUT, { recursive: true });

async function shot(page: Page, name: string, fullPage = false) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(OUT, `${name}.png`), fullPage, animations: "disabled" });
}
const welcome = (page: Page) => page.locator("section.welcome");

test("primeiro acesso: recepção discreta, sem bloquear o verificador; dispensa lembrada; reabertura pela Ajuda", async ({ page }, info) => {
  for (const theme of ["dark", "light"] as const) {
    await page.addInitScript((t) => window.localStorage.setItem("aegis-theme", t), theme);
    await page.evaluate(() => window.localStorage.removeItem("aegis-welcome-dismissed")).catch(() => undefined);
    await page.goto("/");
    await page.evaluate(() => window.localStorage.removeItem("aegis-welcome-dismissed"));
    await page.reload();
    await expect(welcome(page)).toContainText("Investir não precisa ser complicado. Proteger-se também não.");
    await expect(page.locator("#value")).toBeVisible(); // nada bloqueia o verificador
    await expect(page.getByRole("button", { name: "Descobrir o que a assinatura autoriza" })).toBeVisible();
    await shot(page, `${info.project.name}-${theme}-recepcao`);
  }
  await page.getByRole("button", { name: "Fechar a orientação inicial" }).click();
  await expect(welcome(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.localStorage.getItem("aegis-welcome-dismissed"))).toBe("1");
  // Só a preferência de interface é guardada (nenhuma entrada da pessoa).
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((k) => k.startsWith("aegis-")).sort())).toEqual(["aegis-theme", "aegis-welcome-dismissed"]);
  await page.reload();
  await expect(welcome(page)).toHaveCount(0);
  await page.locator("details.help > summary").click();
  await page.getByRole("button", { name: "Mostrar a orientação inicial" }).click();
  await expect(welcome(page)).toBeVisible();
  // Reabertura a partir de outra rota volta ao verificador.
  await page.goto("/#/anatomia");
  await page.locator("details.help > summary").click();
  await page.getByRole("button", { name: "Mostrar a orientação inicial" }).click();
  await expect(welcome(page)).toBeVisible();
});

test("caminho 1 (mensagem ou link) e 'ir direto' levam ao campo do verificador; caminho 2 abre o modo transação", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Recebi uma mensagem ou um link" }).click();
  await expect(page.locator("#value")).toBeFocused();
  await page.evaluate(() => window.localStorage.removeItem("aegis-welcome-dismissed"));
  await page.reload();
  await page.getByRole("button", { name: "Pediram para eu pagar ou assinar" }).click();
  await expect(page.locator("#tx-request")).toBeFocused();
  await page.evaluate(() => window.localStorage.removeItem("aegis-welcome-dismissed"));
  await page.reload();
  await page.getByRole("button", { name: "Já conheço o AEGIS — ir direto ao verificador" }).click();
  await expect(page.locator("#value")).toBeFocused();
  await expect(welcome(page)).toHaveCount(0);
});

test("caminho 3: experiência guiada em 3 etapas sobre o resultado REAL do caso do bônus; recomendação continua em primeiro", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Quero aprender a me proteger" }).click();
  await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
  const guide = page.locator("section.guide");
  await expect(guide).toHaveAttribute("data-guide-step", "1");
  // Recomendação (resultado do núcleo) vem antes da guia na ordem do documento (precedência no celular).
  const order = await page.evaluate(() => {
    const v = document.querySelector("#result-title");
    const g = document.querySelector("section.guide");
    return v && g ? v.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING : 0;
  });
  expect(order).toBeTruthy();
  // Etapa 1 cita a mensagem e os sinais reais; a etapa 3 repete a recomendação do veredito, sem texto próprio.
  await expect(guide).toContainText("Parabéns! Assine a transação nos próximos 10 minutos");
  await expect(page.locator(".dims")).toHaveClass(/guide-focus/);
  await shot(page, `${info.project.name}-guia-etapa-1`, info.project.name !== "desktop-chromium");
  await guide.getByRole("button", { name: "Próxima →" }).click();
  await expect(guide).toHaveAttribute("data-guide-step", "2");
  await expect(guide).toContainText("Nenhum token sai agora");
  await expect(page.locator("section.tx-panel")).toHaveClass(/guide-focus/);
  await guide.getByRole("button", { name: "Próxima →" }).click();
  await expect(guide).toHaveAttribute("data-guide-step", "3");
  const title = (await page.locator("#result-title").innerText()).trim();
  await expect(guide).toContainText(title);
  await shot(page, `${info.project.name}-guia-etapa-3`, info.project.name !== "desktop-chromium");
  await guide.getByRole("button", { name: "Concluir" }).click();
  await expect(guide).toHaveAttribute("data-guide-step", "fim");
  await expect(guide.getByRole("link", { name: "Explorar a Anatomia de uma fraude" })).toHaveAttribute("href", "#/anatomia");
  await guide.getByRole("button", { name: "Fazer uma verificação livre" }).click();
  await expect(page.locator("#value")).toBeFocused();
  await expect(page.locator("#result-title")).toHaveCount(0);
});

test("glossário: termos abrem por teclado e toque, fecham com Esc; revogação de registro ≠ revogação de permissão", async ({ page }) => {
  await page.goto("/");
  const term = welcome(page).getByRole("button", { name: /Carteira/ });
  await term.focus();
  await page.keyboard.press("Enter");
  await expect(term).toHaveAttribute("aria-expanded", "true");
  await expect(welcome(page)).toContainText("O AEGIS nunca pede essa chave");
  await page.keyboard.press("Escape");
  await expect(term).toHaveAttribute("aria-expanded", "false");
  await page.locator("details.help > summary").click();
  await page.locator("details.help-glossary > summary").click();
  const g = page.locator(".glossary-list");
  for (const t of ["Carteira", "Token", "Smart contract", "Approve", "Spender", "Revogação no registro", "Revogação de permissão", "Procedência", "Engenharia social", "Atualidade", "Sepolia"]) await expect(g).toContainText(t);
  await expect(g).toContainText("Não devolve o que já foi gasto");
});

test("links diretos e caso do bônus preservados; nenhuma requisição externa", async ({ page }) => {
  const external: string[] = [];
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname !== "127.0.0.1") {
      external.push(u.host);
      return r.abort();
    }
    return r.continue();
  });
  await page.goto("/#/?caso=bonus");
  await expect(page.locator("section.tx-panel")).toHaveAttribute("data-risk", "PERIGO");
  await expect(page.locator("#result-title")).toContainText("Não assine esta solicitação");
  await expect(welcome(page)).toHaveCount(0);
  await page.goto("/#/evidencias/sepolia");
  await expect(page.getByRole("tab", { name: "Sepolia" })).toHaveAttribute("aria-selected", "true");
  expect(external).toEqual([]);
});
