// Suíte da EP-01 (32/32 em 03/12, commit e35d10c), retomada após a ADR-0003 e ajustada às mudanças
// intencionais de interface (resultado recolhe o formulário: "Editar"; rótulos novos; código sem texto).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const EXAMPLES = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "examples");
const WALLET = "0x8bdC9984149A40e4F387ABec7f49b9F5101dfAF0";

// Registra as requisições do navegador: o verificador só pode falar com a própria origem (I13).
// Observação: isto cobre requisições feitas pela página, não prova isolamento de rede do sistema.
function trackRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  return urls;
}

const input = (page: Page) => page.locator("#value");
const result = (page: Page) => page.locator("section.result");

/** Depois de um resultado, o formulário fica recolhido: "Editar" o reabre (comportamento intencional). */
async function reopen(page: Page) {
  const edit = page.getByRole("button", { name: "Editar" });
  if (await edit.isVisible()) await edit.click();
}

async function verifyText(page: Page, text: string) {
  await reopen(page);
  await input(page).fill(text);
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  return result(page);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("note")).toContainText("fictícios");
  await expect(page.getByRole("note")).toContainText("cenário local");
});

test.describe("links", () => {
  test("URL oficial fictícia → Reconhecido, com versão, validade e orientação", async ({
    page,
  }) => {
    const requests = trackRequests(page);
    const r = await verifyText(page, "https://portal.aurora-invest.example/investidor");
    await expect(r).toHaveAttribute("data-state", "RECOGNIZED");
    await expect(r).toContainText("Confere com o registro oficial");
    await expect(r).toContainText("Versão do registro");
    await expect(r).toContainText("não que o investimento seja seguro");
    // M-02: a nota de cenário continua visível, sem negar a âncora publicada na Sepolia.
    await expect(r).toContainText("Cenário fictício: registro de demonstração");
    await expect(r).not.toContainText("sem âncora em blockchain");
    await expect(page.locator("#result-title")).toBeFocused();
    expect(requests.every((u) => u.startsWith("http://127.0.0.1:4321/"))).toBe(true);
    expect(requests.some((u) => u.includes("aurora-invest.example"))).toBe(false);
  });

  test("endereço parecido → Não reconhecido, sem requisição ao endereço informado", async ({
    page,
  }) => {
    const requests = trackRequests(page);
    const r = await verifyText(page, "https://portal.aurora-lnvest.example/investidor");
    await expect(r).toHaveAttribute("data-state", "UNRECOGNIZED");
    expect(requests.some((u) => u.includes("aurora-lnvest"))).toBe(false);
  });

  test("subdomínio e parâmetro alterados → Não reconhecido", async ({ page }) => {
    for (const u of [
      "https://app.portal.aurora-invest.example/investidor",
      "https://aurora-invest.example/comunicados?canal=extra",
    ]) {
      await expect(await verifyText(page, u)).toHaveAttribute("data-state", "UNRECOGNIZED");
    }
  });

  test("campanha revogada → Cancelado pela empresa, com motivo", async ({ page }) => {
    const r = await verifyText(page, "https://promo.aurora-invest.example/campanha-2026");
    await expect(r).toHaveAttribute("data-state", "REVOKED");
    await expect(r).toContainText("Campanha encerrada");
  });

  test("URL com usuário embutido → Inconclusivo, com explicação", async ({ page }) => {
    const r = await verifyText(
      page,
      "https://portal.aurora-invest.example@golpe.example/investidor",
    );
    await expect(r).toHaveAttribute("data-state", "INCONCLUSIVE");
    await expect(r).toContainText("disfarçar o site real");
  });
});

test.describe("carteira", () => {
  test("carteira oficial na rede correta → Reconhecido; outra rede → Não reconhecido", async ({
    page,
  }) => {
    await input(page).fill(WALLET);
    await expect(page.locator("#value-hint")).toContainText("Detectado: carteira");
    const chain = page.getByLabel("Rede da carteira (obrigatório)");
    await chain.selectOption("11155111");
    await page.getByLabel("O que você pretende fazer (obrigatório)").selectOption("deposit");
    await page.getByRole("button", { name: "Verificar", exact: true }).click();
    await expect(result(page)).toHaveAttribute("data-state", "RECOGNIZED");
    await expect(result(page)).toContainText("Sepolia");
    await reopen(page);
    await chain.selectOption("1");
    await page.getByRole("button", { name: "Verificar", exact: true }).click();
    await expect(result(page)).toHaveAttribute("data-state", "UNRECOGNIZED");
    await expect(result(page)).toContainText("outra rede não é equivalente");
  });
});

test.describe("código e mensagem", () => {
  test("código sozinho → Reconhecido, mostra o texto oficial e avisa para comparar", async ({
    page,
  }) => {
    const r = await verifyText(page, "AUR-7K2M-Q9PX");
    await expect(r).toHaveAttribute("data-state", "RECOGNIZED");
    await expect(r).toContainText("não prova que a mensagem que você recebeu é esta");
    // O texto oficial fica na comparação de mensagens (seção própria, aberta quando só o código foi informado).
    await expect(page.locator(".result-slot blockquote")).toContainText("exclusivamente pelo aplicativo oficial");
    await expect(page.locator(".result-slot")).toContainText("Código encontrado no registro");
    await expect(page.locator(".result-slot")).not.toContainText("Nada contradiz");
  });

  test("mensagem adulterada com código verdadeiro → Não reconhecido com diferença destacada", async ({
    page,
  }) => {
    const forged =
      "Aurora Investimentos informa: a assembleia de cotistas do fundo Aurora Renda (fictício) será realizada em 15/12/2026, às 10h, pelo link https://aurora-assembleia.example/votar.\nNão solicitamos senhas, códigos ou transferências por e-mail.\nCódigo: AUR-7K2M-Q9PX";
    await input(page).fill(forged);
    await expect(
      page.getByRole("button", { name: "Verificar apenas o link contido" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Verificar", exact: true }).click();
    const r = result(page);
    await expect(r).toHaveAttribute("data-state", "UNRECOGNIZED");
    await expect(r).toContainText("DIFERENTE do comunicado oficial");
    await expect(r.locator("mark.received")).toContainText("aurora-assembleia.example");
  });

  test("link contido na mensagem pode ser verificado separadamente", async ({ page }) => {
    await input(page).fill("Atualize em https://aurora-invest.example.golpe.example/login hoje!");
    await page.getByRole("button", { name: "Verificar apenas o link contido" }).click();
    await expect(result(page)).toHaveAttribute("data-state", "UNRECOGNIZED");
    await expect(result(page)).toHaveAttribute("data-subject", "url");
  });

  test("comunicado cancelado → Cancelado pela empresa", async ({ page }) => {
    const r = await verifyText(page, "AUR-3HWD-8T4C");
    await expect(r).toHaveAttribute("data-state", "REVOKED");
  });
});

test.describe("documento PDF (local)", () => {
  test("PDF oficial → Reconhecido; PDF com um valor alterado → Não reconhecido; nada é enviado", async ({
    page,
  }) => {
    const requests = trackRequests(page);
    await page.getByRole("radio", { name: "PDF" }).check();
    const file = page.getByLabel("Documento PDF recebido");
    await file.setInputFiles(join(EXAMPLES, "informe-2026-oficial-ficticio.pdf"));
    await page.getByRole("button", { name: "Verificar", exact: true }).click();
    await expect(result(page)).toHaveAttribute("data-state", "RECOGNIZED");
    await expect(result(page)).toContainText("nada foi enviado");
    await reopen(page);
    await file.setInputFiles(join(EXAMPLES, "informe-2026-alterado-ficticio.pdf"));
    await page.getByRole("button", { name: "Verificar", exact: true }).click();
    await expect(result(page)).toHaveAttribute("data-state", "UNRECOGNIZED");
    expect(
      requests.filter(
        (u) =>
          !/\/(|index\.html|app\.js|chunks\/[\w-]+\.js|styles\.css|registry\/(manifest|anchor)\.json)$/.test(
            new URL(u).pathname,
          ),
      ),
    ).toEqual([]);
    expect(requests.every((u) => new URL(u).origin === "http://127.0.0.1:4321")).toBe(true);
  });
});

test.describe("integridade do registro e acessibilidade", () => {
  test("registro adulterado em trânsito → Registro inválido", async ({ page }) => {
    await page.route("**/registry/manifest.json", async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replace("Portal do investidor", "Portal do lnvestidor");
      await route.fulfill({ response: res, body });
    });
    const r = await verifyText(page, "https://portal.aurora-invest.example/investidor");
    await expect(r).toHaveAttribute("data-state", "INVALID");
    await expect(r).toContainText("alterado depois de assinado");
  });

  test("registro indisponível → Não foi possível conferir", async ({ page }) => {
    await page.route("**/registry/**", (route) => route.abort("failed"));
    const r = await verifyText(page, "https://portal.aurora-invest.example/investidor");
    await expect(r).toHaveAttribute("data-state", "INCONCLUSIVE");
    await expect(r).toContainText("não está disponível");
  });

  test("teclado: Enter verifica e consultas repetidas continuam reconhecidas", async ({ page }) => {
    await input(page).focus();
    await page.keyboard.type("https://aurora-invest.example/comunicados?canal=oficial");
    await page.keyboard.press("Enter");
    await expect(result(page)).toHaveAttribute("data-state", "RECOGNIZED");
    await reopen(page);
    await page.getByRole("button", { name: "Verificar", exact: true }).click();
    await expect(result(page)).toHaveAttribute("data-state", "RECOGNIZED");
  });

  test("seleção manual de tipo prevalece sobre a detecção", async ({ page }) => {
    await page.getByRole("radio", { name: "Código ou mensagem" }).check();
    const r = await verifyText(page, "https://portal.aurora-invest.example/investidor");
    await expect(r).toHaveAttribute("data-subject", "notice");
    await expect(r).toHaveAttribute("data-state", "UNRECOGNIZED");
  });

  test("sem rolagem horizontal na largura da tela", async ({ page }) => {
    await verifyText(page, "AUR-7K2M-Q9PX");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
