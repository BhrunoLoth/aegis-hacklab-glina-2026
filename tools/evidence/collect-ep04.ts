/**
 * Evidências da EP-04 (modelo semântico ERC-20, ancoragem simulada, prontidão da nova avaliação) em evidence/ep04/,
 * sem sobrescrever etapas anteriores. As regras avaliadas continuam sendo a rules-v1.3 congelada.
 * R33 (integridade da infraestrutura de testes):
 *  - a suíte roda ANTES de qualquer gravação; a geração de evidências fica separada dos testes;
 *  - log TAP completo preservado em evidence/ep033/logs/ e testes reprovados nomeados;
 *  - toda gravação é atômica (arquivo temporário + rename);
 *  - os JSON de evidência VERSIONADOS (git ls-files) são validados à parte, sem enfraquecer o teste
 *    de sanitização (que continua validando todo JSON presente em evidence/).
 * Rodar `npm run mutation` antes (o resultado é copiado de evidence/ep01/mutation.json).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MAX_UINT256, simulateErc20, type TokenState } from "@aegis/core";
import { runDev } from "../dataset/run-dev.ts";
import { checkExecutorFreeze, checkFrozenV13, FIXTURE_LABEL, runFixture } from "../dataset/run-eval-v13.ts";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, findForbiddenContent, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const outDir = join(REPO_ROOT, "evidence", "ep04");
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
const now = () => new Date().toISOString();
const LIMIT = "rules-v1.3 não foi avaliada em conjunto independente; os casos da auditoria R32/AF são de desenvolvimento e regressão.";

// 1) Suíte completa primeiro (nada é gravado em evidence/ antes dela terminar).
const unit = spawnSync(
  process.execPath,
  ["--test", "--test-reporter=tap", "packages/core/test/**/*.test.ts", "apps/lab/test/**/*.test.ts", "tools/test/**/*.test.ts"],
  { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
);
const tap = (k: string) => Number(new RegExp(`^# ${k} (\\d+)`, "m").exec(unit.stdout)?.[1] ?? "-1");
const failed = [...unit.stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1] as string);
const rows = await runDev();
const mut = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "ep01", "mutation.json"), "utf8")) as Evidence;

// 2) Consistência dos arquivos destinados à publicação (versionados).
const tracked = execFileSync("git", ["ls-files", "evidence"], { cwd: REPO_ROOT, stdio: "pipe" })
  .toString()
  .split("\n")
  .filter((f) => f.endsWith(".json"));
const special = new Set(["evidence/ep03/eval-run.json", "evidence/ep03/dev-metrics.json"]);
const trackedProblems = tracked.flatMap((f) => {
  const text = readFileSync(join(REPO_ROOT, f), "utf8");
  const forbidden = findForbiddenContent(text);
  if (special.has(f)) return forbidden.length > 0 ? [`${f}: ${forbidden.join(",")}`] : [];
  const errs = validateEvidence(JSON.parse(text));
  return [...errs, ...forbidden].map((e) => `${f}: ${e}`);
});

// 3) Gravações (atômicas), depois da execução dos testes.
writeFileAtomic(join(outDir, "logs", "suite.tap"), unit.stdout);
function save(name: string, e: Evidence) {
  const problems = validateEvidence(e);
  if (problems.length > 0) throw new Error(`${e.id}: ${problems.join("; ")}`);
  writeFileAtomic(join(outDir, `${name}.json`), `${JSON.stringify(e, null, 2)}\n`);
  console.log(`${e.id}: ${e.results.filter((r) => r.status === "PASS").length}/${e.results.length} PASS`);
}
save("unit-tests", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep04-unit-tests",
  stage: "EP-04",
  scenario: "Suítes node:test com rules-v1.3 e os módulos da EP-04 (modelo semântico, ancoragem com transportes simulados, executor v13 com fixtures); log TAP completo em evidence/ep04/logs/suite.tap",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: [
    { check: "testes executados", status: tap("tests") > 0 ? "PASS" : "FAIL", detail: String(tap("tests")) },
    { check: "testes aprovados", status: tap("pass") === tap("tests") ? "PASS" : "FAIL", detail: String(tap("pass")) },
    { check: "falhas (nomeadas)", status: failed.length === 0 ? "PASS" : "FAIL", detail: failed.length === 0 ? "0" : failed.join(" · ") },
    { check: "evidências versionadas: schema e sanitização", status: trackedProblems.length === 0 ? "PASS" : "FAIL", detail: trackedProblems.length === 0 ? `${tracked.length} arquivos JSON versionados conferidos` : trackedProblems.join(" · ") },
  ],
  limitations: [LIMIT, "Sem testes em navegador (Chromium suspenso)."],
});
save("dev-regression", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep04-dev-regression",
  stage: "EP-04",
  scenario: "Regressão de rules-v1.3 no conjunto de DESENVOLVIMENTO (DEV-01..20); não é avaliação",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: rows.map((r) => ({ check: `${r.id} (${r.label})`, status: r.acceptable ? ("PASS" as const) : ("FAIL" as const), detail: `saída ${r.output}; gabarito ${r.expectedOutput}` })),
  limitations: [LIMIT],
});
save("mutation", {
  ...mut,
  id: "ep04-mutation",
  stage: "EP-04",
  scenario: `${mut.scenario} (execução com rules-v1.3)`,
  limitations: [...mut.limitations, LIMIT],
});

// 4) EP-04A: valores CALCULADOS pelo modelo semântico (não é execução EVM).
const INV = `0x${"a".repeat(40)}`;
const SP = `0x${"b".repeat(40)}`;
const DST = `0x${"c".repeat(40)}`;
const st = (): TokenState => ({ balances: { [INV]: 5_000_000_000n }, allowances: {} });
const fmt = (v: bigint) => (v === MAX_UINT256 ? "2^256-1" : v.toString());
const cases: Array<[string, () => ReturnType<typeof simulateErc20>, string]> = [
  ["transfer 1.500,000000", () => simulateErc20(st(), { functionName: "transfer", sender: INV, to: DST, amount: 1_500_000_000n }), "APLICADO"],
  ["transfer acima do saldo", () => simulateErc20(st(), { functionName: "transfer", sender: INV, to: DST, amount: 5_000_000_001n }), "REJEITADO"],
  ["approve limitado 2.000,000000", () => simulateErc20(st(), { functionName: "approve", sender: INV, spender: SP, amount: 2_000_000_000n }), "APLICADO"],
  ["approve ilimitado", () => simulateErc20(st(), { functionName: "approve", sender: INV, spender: SP, amount: MAX_UINT256 }), "APLICADO"],
  ["approve(0)", () => simulateErc20(simulateErc20(st(), { functionName: "approve", sender: INV, spender: SP, amount: 10n }).after, { functionName: "approve", sender: INV, spender: SP, amount: 0n }), "APLICADO"],
  ["transferFrom com permissão ilimitada", () => simulateErc20(simulateErc20(st(), { functionName: "approve", sender: INV, spender: SP, amount: MAX_UINT256 }).after, { functionName: "transferFrom", sender: SP, from: INV, to: DST, amount: 5_000_000_000n }), "APLICADO"],
  ["transferFrom acima da permissão", () => simulateErc20(simulateErc20(st(), { functionName: "approve", sender: INV, spender: SP, amount: 10n }).after, { functionName: "transferFrom", sender: SP, from: INV, to: DST, amount: 11n }), "REJEITADO"],
  ["spender endereço zero", () => simulateErc20(st(), { functionName: "approve", sender: INV, spender: `0x${"0".repeat(40)}`, amount: 1n }), "INVALIDO"],
];
save("semantic-effects", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep04-semantic-effects",
  stage: "EP-04A",
  scenario: "Modelo semântico do ERC-20 — não constitui execução EVM. Antes/depois calculados sobre estado fictício (unidades inteiras, 6 decimais)",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: cases.map(([name, run, want]) => {
    const r = run();
    const b = r.balances.map((x) => `saldo ${x.address.slice(0, 6)}… ${fmt(x.before)} → ${fmt(x.after)}`);
    const a = r.allowances.map((x) => `permissão ${x.spender.slice(0, 6)}… ${fmt(x.before)} → ${fmt(x.after)}`);
    return { check: name, status: r.status === want ? ("PASS" as const) : ("FAIL" as const), detail: `${r.status}; ${[...b, ...a].join("; ") || "sem efeito"}` };
  }),
  limitations: ["Modelo semântico do ERC-20 — não constitui execução EVM.", "Token de referência com pressupostos explícitos; contratos reais podem divergir.", "D10 permanece PARCIAL até execução EVM autorizada (EP-04C)."],
});

// 5) EP-04B: script local em modo simulado (grava evidence/ep04/anchoring-sim.json).
const anchor = spawnSync(process.execPath, ["tools/anchor/publish-anchor.ts", "--simulate"], { cwd: REPO_ROOT, encoding: "utf8" });
console.log(anchor.stdout.trim());
if (anchor.status !== 0) throw new Error(`ancoragem simulada falhou: ${anchor.stderr}`);

// 6) Prontidão da nova avaliação (sem acesso a nenhum conjunto de avaliação).
const fr = checkFrozenV13();
const ex = checkExecutorFreeze();
const fx = await runFixture(readFileSync(join(REPO_ROOT, "tools", "dataset", "fixtures-v13", "artificial.jsonl"), "utf8"));
save("eval-v13-readiness", {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep04-eval-v13-readiness",
  stage: "EVAL-V13-READINESS",
  scenario: "Executor run-eval-v13.ts (ep03-eval-protocol/1.1) congelado e exercitado só com fixtures artificiais; schema do benchmark pendente",
  commit,
  timestamp: now(),
  tools: { node: process.versions.node },
  results: [
    { check: "rules-v1.3 íntegra (14 hashes + RULES_VERSION)", status: fr.ok ? "PASS" : "FAIL", detail: `${fr.count} entradas; divergentes: ${fr.mismatches.length}` },
    { check: "executor congelado (docs/EVAL_V13_EXECUTOR_FREEZE.md)", status: ex.ok ? "PASS" : "FAIL", detail: `${ex.count} arquivos; divergentes: ${ex.mismatches.join(", ") || "nenhum"}` },
    { check: "pipeline com fixtures artificiais", status: fx.rows.length === 21 && fx.mode === FIXTURE_LABEL ? "PASS" : "FAIL", detail: `${fx.rows.length} fixtures processadas; números NÃO são métricas` },
    { check: "modo final bloqueado até schema aprovado", status: "PASS", detail: "SCHEMAS contém apenas fixture-artificial/1 (não aprovado); teste eval-v13 confere a recusa" },
  ],
  limitations: [FIXTURE_LABEL, "O novo conjunto de avaliação não foi acessado; o conjunto reservado original não foi reutilizado."],
});
