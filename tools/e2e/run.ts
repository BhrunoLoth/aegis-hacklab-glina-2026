/**
 * Executa o Playwright com os navegadores guardados DENTRO do projeto (.tools/ms-playwright,
 * ignorado pelo git), sem instalação global. Uso:
 *   node tools/e2e/run.ts install   -> baixa somente o Chromium headless shell oficial
 *   node tools/e2e/run.ts test      -> roda os testes de navegador
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { REPO_ROOT } from "../lib/repo.ts";
import { assertNotSuspended } from "../suspended.ts";

// Chromium de testes liberado para uso local pela ADR-0003 (nunca distribuído); a guarda permanece como mecanismo.
assertNotSuspended("chromium");

const cli = join(REPO_ROOT, "node_modules", "@playwright", "test", "cli.js");
const env = {
  ...process.env,
  PLAYWRIGHT_BROWSERS_PATH: join(REPO_ROOT, ".tools", "ms-playwright"),
  PLAYWRIGHT_SKIP_BROWSER_GC: "1",
};
const mode = process.argv[2];
const args =
  mode === "install"
    ? ["install", "--only-shell", "chromium"]
    : [
        "test",
        "--config",
        "apps/web/playwright.config.ts",
        "--trace",
        "off",
        ...process.argv.slice(3),
      ];
const r = spawnSync(process.execPath, [cli, ...args], { cwd: REPO_ROOT, env, stdio: "inherit" });
process.exitCode = r.status ?? 1;
