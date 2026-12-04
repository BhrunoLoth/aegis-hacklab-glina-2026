/**
 * Homologação automatizada da EP-04 e da execução Web3 local (nenhuma conexão externa, nenhuma transação real).
 * Executa, em ordem, cada verificação e imprime PASS/FAIL. Os passos Web3 regravam as evidências locais
 * correspondentes (evidence/ep04-evm, ep04-registry, sepolia/plan e public-export). Para as demais, use
 * `npm run mutation` e `node tools/evidence/collect-ep04.ts`.
 * Uso: npm run homolog:ep04
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { REPO_ROOT } from "../lib/repo.ts";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const node = process.execPath;
const steps: Array<[string, string, string[]]> = [
  ["Lint", npm, ["run", "lint"]],
  ["Typecheck", npm, ["run", "typecheck"]],
  ["Modelo semântico ERC-20 (EP-04A)", node, ["--test", "packages/core/test/effects-model.test.ts"]],
  ["Interface: rótulo e antes/depois (SSR)", node, ["--test", "tools/test/web-xss.test.ts"]],
  ["Ancoragem com transportes simulados (EP-04B)", node, ["--test", "tools/test/anchoring.test.ts"]],
  ["Script de ancoragem: dry-run", node, ["tools/anchor/publish-anchor.ts"]],
  ["Script de ancoragem: transmissão recusada", node, ["tools/anchor/publish-anchor.ts", "--broadcast"]],
  ["Executor v13 e protocolo 1.1 (fixtures artificiais)", node, ["--test", "tools/test/eval-v13.test.ts"]],
  ["Regras congeladas v1.0–v1.3", node, ["--test", "tools/test/frozen-rules.test.ts", "packages/core/test/version.test.ts"]],
  ["Suíte completa", npm, ["test"]],
  ["Build web", npm, ["run", "build"]],
  // Web3 local (ADR-0003): compilação, execução EVM com comparação ao modelo e testes do registro.
  ["Compilação Solidity (solc 0.8.30)", npm, ["run", "build", "--prefix", "contracts"]],
  ["Execução EVM local × modelo semântico", node, ["contracts/scripts/evm-execution.ts"]],
  ["AegisTrustRegistry local + verificador de atualidade", node, ["contracts/scripts/registry-tests.ts"]],
  ["Plano Sepolia (gás medido localmente)", node, ["contracts/scripts/sepolia.ts", "--plan"]],
  ["Navegador real (Playwright + Chromium local)", node, ["tools/e2e/run.ts", "test", "--reporter=line"]],
  ["Export público conferido (sem publicar)", node, ["tools/export/verify-export.ts"]],
];

let failed = 0;
for (const [name, cmd, args] of steps) {
  // npm no Windows exige shell; os argumentos são constantes deste arquivo (nenhuma entrada externa).
  const r =
    cmd === npm
      ? spawnSync(`${npm} ${args.join(" ")}`, { cwd: REPO_ROOT, encoding: "utf8", shell: true, maxBuffer: 64 * 1024 * 1024 })
      : spawnSync(cmd, args[0]?.startsWith("contracts/") ? [join(REPO_ROOT, args[0]), ...args.slice(1)] : args, { cwd: args[0]?.startsWith("contracts/") ? join(REPO_ROOT, "contracts") : REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  // A transmissão deve ser recusada (código 2); todos os demais passos devem terminar com 0.
  const okExit = name.includes("transmissão recusada") ? r.status === 2 : r.status === 0;
  if (!okExit) failed++;
  console.log(`${okExit ? "PASS" : "FAIL"}  ${name}${okExit ? "" : ` (código ${r.status})\n${(r.stdout + r.stderr).split("\n").slice(-15).join("\n")}`}`);
}
console.log(failed === 0 ? "\nHomologação EP-04: todos os passos aprovados." : `\nHomologação EP-04: ${failed} passo(s) reprovado(s).`);
process.exitCode = failed === 0 ? 0 : 1;
