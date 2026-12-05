import { copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { BASE_CSP, buildCsp, type NetworkConfig } from "./src/csp.ts";

const root = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(root, "..", "..");

/**
 * Fronteira §4: o bundle web não pode conter código de apps/lab, tools/ ou contracts/,
 * nem módulos node:*. Recebe as entradas do metafile do esbuild (relativas ao cwd).
 */
export function findForbiddenInputs(inputs: string[], cwd = process.cwd()): string[] {
  return inputs.filter((p) => {
    if (p.startsWith("node:")) return true;
    const rel = relative(repoRoot, resolve(cwd, p)).split(sep).join("/");
    return rel.startsWith("apps/lab/") || rel.startsWith("tools/") || rel.startsWith("contracts/");
  });
}

/**
 * Desempenho (PERFORMANCE_REPORT.md): o zod 4 reexporta TODAS as traduções de mensagens (`z.locales`, ~40
 * idiomas) e isso impede a eliminação de código morto. O AEGIS não usa `z.locales`; a tradução padrão
 * (inglês) continua configurada pelo próprio zod, que a importa diretamente de `locales/en.js`.
 * Este plugin substitui apenas o índice de traduções por um módulo que exporta `en`. Nenhum arquivo do
 * zod nem das regras congeladas é alterado; a substituição é conferida por teste (web-build-guard).
 */
export const zodLocalesEnOnly: Plugin = {
  name: "zod-locales-en-only",
  setup(b) {
    b.onResolve({ filter: /^\.\.\/locales\/index\.js$/ }, (a) => (/[\\/]zod[\\/]/.test(a.importer) ? { path: join(dirname(a.importer), "..", "locales", "en.js"), namespace: "zod-locales-en" } : undefined));
    b.onLoad({ filter: /.*/, namespace: "zod-locales-en" }, (a) => ({ contents: `export { default as en } from ${JSON.stringify(a.path.split(sep).join("/"))};`, loader: "js", resolveDir: dirname(a.path) }));
  },
};

export async function bundleWeb(entry: string, outfile: string): Promise<string[]> {
  const result = await build({
    entryPoints: [entry],
    // Divisão por rota: Anatomia e Trust Explorer viram blocos carregados sob demanda (mesma origem; CSP inalterada).
    outdir: dirname(outfile),
    entryNames: basename(outfile, extname(outfile)),
    chunkNames: "chunks/[name]-[hash]",
    splitting: true,
    plugins: [zodLocalesEnOnly],
    bundle: true,
    format: "esm",
    platform: "browser",
    target: ["es2022"],
    minify: true,
    sourcemap: false,
    legalComments: "external",
    metafile: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  const inputs = Object.keys(result.metafile.inputs);
  const forbidden = findForbiddenInputs(inputs);
  if (forbidden.length > 0) {
    throw new Error(`Build web importou módulos proibidos: ${forbidden.join(", ")}`);
  }
  return inputs;
}

/** Totais de TESTES do Playwright (não linhas do arquivo de evidência, que somam também as linhas-resumo). */
function browserTotals(rows: Array<{ check: string; detail?: string }>): { pass: number; failed: number; skipped: number; total: number } {
  const m = /(\d+) aprovados, (\d+) reprovados, (\d+) pulados/.exec(rows.find((r) => r.check === "totais do Playwright")?.detail ?? "");
  if (!m) throw new Error("evidence/browser/homolog.json sem a linha 'totais do Playwright' no formato esperado");
  const [pass, failed, skipped] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return { pass, failed, skipped, total: pass + failed + skipped };
}

/**
 * Página "Para a banca": resumo gerado no BUILD a partir das evidências versionadas reais
 * (nada digitado à mão na interface). Sem textos de casos reservados: só métricas e contagens.
 */
export async function bancaSummary(): Promise<unknown> {
  const json = async (p: string) => JSON.parse(await readFile(join(repoRoot, p), "utf8"));
  const evalRun = await json("evidence/ep03/eval-run.json");
  const beforeAfter = await json("evidence/ep02/before-after.json");
  // Versão publicada: suíte e mutação da candidata final. A suíte EP-04 (366 testes, commit 32d4e9d) é histórica e só dá o commit das rules-v1.3.
  const unit = await json("evidence/release-candidate/unit-tests.json");
  const mutation = await json("evidence/release-candidate/mutation.json");
  const unitEp04 = await json("evidence/ep04/unit-tests.json");
  const incident = await json("evidence/ep03/incident-exercise.json");
  const matrixMd = await readFile(join(repoRoot, "docs", "matriz-requisitos.md"), "utf8");
  const evm = await json("evidence/ep04-evm/observations.json");
  const sepDep = await json("evidence/sepolia/deployment.json");
  const sepAtt = await json("evidence/sepolia/attestation.json");
  const browser = await json("evidence/browser/homolog.json");
  const matrix = matrixMd
    .split("\n")
    .filter((l) => /^\|\s*D\d{2}\s*\|/.test(l))
    .map((l) => {
      const c = l.split("|").map((x) => x.trim());
      return { id: c[1], title: c[2], priority: c[3], status: c[4] };
    });
  type Res = { status: string };
  return {
    generatedFrom: "evidências versionadas do repositório (gerado no build)",
    evaluation: {
      rules: "rules-v1.0 (commit 344487d)",
      protocol: evalRun.protocol,
      timestamp: evalRun.timestamp,
      evalFileSha256: evalRun.evalFileSha256,
      n: evalRun.metrics.n,
      confusionMatrix: evalRun.metrics.confusionMatrix,
      sensitivityGlobal: evalRun.metrics.sensitivityGlobal,
      falseReassurance: evalRun.metrics.falseReassurance,
      legitimateAlertsInadequate: evalRun.metrics.legitimateAlertsInadequate,
      acceptableAccuracy: evalRun.metrics.acceptableAccuracy,
      exactAccuracy: evalRun.metrics.exactAccuracy,
      seRecall: evalRun.metrics.agreement.seIndicatorsMicro.recall,
      limitations: evalRun.limitations,
    },
    lab: {
      scenario: beforeAfter.scenario,
      commit: String(beforeAfter.commit).slice(0, 7),
      checks: beforeAfter.results.length,
      pass: (beforeAfter.results as Res[]).filter((r) => r.status === "PASS").length,
      timestamp: beforeAfter.timestamp,
      rows: (beforeAfter.results as Array<{ check: string; status: string; detail?: string }>).map((r) => ({ check: r.check, status: r.status, detail: r.detail ?? "" })),
    },
    incident: {
      scenario: incident.scenario,
      commit: String(incident.commit).slice(0, 7),
      timestamp: incident.timestamp,
      steps: (incident.results as Array<{ check: string; status: string; detail?: string }>).map((r) => ({ check: r.check, status: r.status, detail: r.detail ?? "" })),
      limitations: incident.limitations,
    },
    rulesV11: {
      tests: unit.results.map((r: { check: string; detail: string }) => `${r.check}: ${r.detail}`),
      mutants: `${(mutation.results as Res[]).filter((r) => r.status === "PASS").length}/${mutation.results.length}`,
      commit: String(unitEp04.commit).slice(0, 7),
      testsCommit: String(unit.commit).slice(0, 7),
      testsRun: (unit.results as Array<{ check: string; detail: string }>).find((r) => r.check === "testes executados")?.detail ?? "",
      testsPassed: (unit.results as Array<{ check: string; detail: string }>).find((r) => r.check === "testes aprovados")?.detail ?? "",
      testsTimestamp: unit.timestamp,
      historicalTests: (unitEp04.results as Array<{ check: string; detail: string }>).find((r) => r.check === "testes executados")?.detail ?? "",
    },
    matrix,
    evm: {
      label: evm.label,
      commit: String(evm.commit).slice(0, 7),
      timestamp: evm.timestamp,
      engine: `${evm.engine.runtime} · EDR ${evm.engine.edr} · chainId ${evm.engine.chainId}`,
      compiler: evm.compiler.longVersion,
      runtimeMatchesArtifact: evm.contract.runtimeMatchesArtifact,
      cases: (evm.cases as Array<{ id: string; title: string; receipt: { status: string; gasUsed: string }; agrees: boolean }>).map((c) => ({ id: c.id, title: c.title, status: c.receipt.status, gasUsed: c.receipt.gasUsed, agrees: c.agrees })),
      summary: evm.summary,
      limitations: evm.limitations,
    },
    sepolia: {
      label: sepDep.label,
      registry: (sepDep.operations as Array<{ id: string; contract?: string }>).find((o) => o.id === "deploy-registry")?.contract ?? null,
      token: (sepDep.operations as Array<{ id: string; contract?: string }>).find((o) => o.id === "deploy-token")?.contract ?? null,
      anchored: sepDep.anchored,
      operations: (sepDep.operations as Array<{ id: string; txHash: string; blockNumber: string }>).map((o) => ({ id: o.id, txHash: o.txHash, blockNumber: o.blockNumber })),
      freshness: sepDep.freshness,
      attestation: { timestamp: sepAtt.timestamp, rows: (sepAtt.results as Array<{ check: string; status: string; detail?: string }>).map((r) => ({ check: r.check, status: r.status, detail: r.detail ?? "" })), limitations: sepAtt.limitations },
    },
    browser: {
      scenario: browser.scenario,
      commit: String(browser.commit).slice(0, 7),
      timestamp: browser.timestamp,
      ...browserTotals(browser.results as Array<{ check: string; detail?: string }>),
    },
  };
}

export async function buildWeb(): Promise<void> {
  const out = join(root, "dist");
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const inputs = await bundleWeb(join(root, "src", "main.tsx"), join(out, "app.js"));
  // CSP gerada da configuração de rede (inalterada enquanto a consulta opcional estiver desativada).
  const html = await readFile(join(root, "src", "index.html"), "utf8");
  const csp = buildCsp(JSON.parse(await readFile(join(root, "src", "network-config.json"), "utf8")) as NetworkConfig);
  if (!html.includes(BASE_CSP)) throw new Error("index.html sem a CSP base esperada");
  await writeFile(join(out, "index.html"), html.replace(BASE_CSP, csp));
  await copyFile(join(root, "src", "styles.css"), join(out, "styles.css"));
  await cp(join(root, "public"), out, { recursive: true });
  await mkdir(join(out, "evidence"), { recursive: true });
  await writeFile(join(out, "evidence", "banca.json"), `${JSON.stringify(await bancaSummary(), null, 2)}\n`);
  // Registro da execução EVM LOCAL (EP-04): exibido como evidência registrada, nunca como execução ao vivo.
  await copyFile(join(repoRoot, "evidence", "ep04-evm", "observations.json"), join(out, "evidence", "evm-observations.json"));
  console.log(`build web ok: ${inputs.length} módulos de entrada, saída em apps/web/dist`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildWeb();
}
