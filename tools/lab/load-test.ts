/**
 * D12 — carga CONTROLADA no laboratório corrigido, somente em 127.0.0.1, com dados descartáveis.
 * Mede: respostas por status, latência (p50/p95/máx), saúde do serviço durante a carga, acionamento do
 * limitador de requisições (429 + Retry-After), recuperação após a janela, alerta de força bruta e
 * ausência de erros 5xx. Não é teste de DDoS nem de capacidade de produção.
 * Uso: node tools/lab/load-test.ts   → grava evidence/d12/load-test.json
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, login, PASSWORDS, req } from "../../apps/lab/test/helpers.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const quantile = (xs: number[], q: number) => {
  if (xs.length === 0) return Number.NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] as number;
};
const round = (x: number) => Math.round(x * 10) / 10;

export interface LoadResult {
  total: number;
  concurrency: number;
  statusCounts: Record<string, number>;
  latencyMs: { p50: number; p95: number; max: number };
  health: { samples: number; responded: number; ok200: number; limited429: number; server5xx: number; p95Ms: number };
  limiter: { first429At: number | null; retryAfterPresent: boolean };
  recovery: { healthStatusAfterWindow: number };
  bruteForce: { attempts: number; statuses: number[]; alertRaised: boolean; rateLimited: boolean };
  server5xx: number;
}

export async function runLoadTest(opts: { total?: number; concurrency?: number } = {}): Promise<LoadResult> {
  const total = opts.total ?? 600;
  const concurrency = opts.concurrency ?? 30;
  const lab = await launch("fixed");
  try {
    if (!/^http:\/\/127\.0\.0\.1:/.test(lab.url)) throw new Error(`laboratório fora do loopback: ${lab.url}`);
    const ana = await login(lab, "ana.editora", PASSWORDS.ana);

    const statusCounts: Record<string, number> = {};
    const lat: number[] = [];
    let first429At: number | null = null;
    let retryAfterPresent = false;
    let issued = 0;
    let done = false;

    const health = { samples: 0, responded: 0, ok200: 0, limited429: 0, server5xx: 0, lat: [] as number[] };
    const prober = (async () => {
      while (!done) {
        const t0 = performance.now();
        try {
          const r = await fetch(`${lab.url}/health`);
          await r.arrayBuffer();
          health.samples++;
          health.responded++;
          health.lat.push(performance.now() - t0);
          if (r.status === 200) health.ok200++;
          else if (r.status === 429) health.limited429++;
          else if (r.status >= 500) health.server5xx++;
        } catch {
          health.samples++;
        }
        await new Promise((res) => setTimeout(res, 25));
      }
    })();

    const worker = async () => {
      while (issued < total) {
        const n = ++issued;
        const t0 = performance.now();
        const r = await fetch(`${lab.url}/api/documents`, { headers: { cookie: ana } });
        await r.arrayBuffer();
        lat.push(performance.now() - t0);
        statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1;
        if (r.status === 429) {
          first429At ??= n;
          if (r.headers.get("retry-after")) retryAfterPresent = true;
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    done = true;
    await prober;

    // Recuperação: após a janela de 60 s (relógio do laboratório), o serviço volta a responder 200.
    lab.clock.advance(61_000);
    const after = await fetch(`${lab.url}/health`);
    await after.arrayBuffer();

    // Força bruta controlada contra um usuário fictício: 401 até o limiar, depois 429 e alerta na auditoria.
    lab.clock.advance(61_000);
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await req(lab, "POST", "/api/login", { json: { username: "bruno.aprovador", password: `senha-errada-${i}` } });
      statuses.push(r.status);
    }
    lab.clock.advance(61_000);
    const carla = await login(lab, "carla.admin", PASSWORDS.carla);
    const audit = await req(lab, "GET", "/api/audit", { cookie: carla });
    const events = (audit.body.events ?? []) as Array<{ action: string }>;

    const server5xx = Object.entries(statusCounts)
      .filter(([s]) => Number(s) >= 500)
      .reduce((a, [, c]) => a + c, 0);
    return {
      total,
      concurrency,
      statusCounts,
      latencyMs: { p50: round(quantile(lat, 0.5)), p95: round(quantile(lat, 0.95)), max: round(Math.max(...lat)) },
      health: {
        samples: health.samples,
        responded: health.responded,
        ok200: health.ok200,
        limited429: health.limited429,
        server5xx: health.server5xx,
        p95Ms: round(quantile(health.lat, 0.95)),
      },
      limiter: { first429At, retryAfterPresent },
      recovery: { healthStatusAfterWindow: after.status },
      bruteForce: {
        attempts: statuses.length,
        statuses,
        alertRaised: events.some((e) => e.action === "ALERT_BRUTE_FORCE"),
        rateLimited: statuses.includes(429),
      },
      server5xx,
    };
  } finally {
    await lab.dispose();
  }
}

if (process.argv[1]?.endsWith("load-test.ts")) {
  const r = await runLoadTest();
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
  const pass = (b: boolean) => (b ? "PASS" : "FAIL") as "PASS" | "FAIL";
  const e: Evidence = {
    schema: EVIDENCE_SCHEMA_VERSION,
    id: "d12-load-test",
    stage: "D12",
    scenario: `Carga controlada no laboratório corrigido (127.0.0.1): ${r.total} requisições autenticadas, concorrência ${r.concurrency}, sondagem de saúde a cada 25 ms`,
    commit,
    timestamp: new Date().toISOString(),
    tools: { node: process.versions.node },
    results: [
      { check: "respostas por status", status: pass(r.server5xx === 0), detail: JSON.stringify(r.statusCounts) },
      { check: "latência das requisições (ms)", status: "PASS", detail: `p50 ${r.latencyMs.p50} · p95 ${r.latencyMs.p95} · máx ${r.latencyMs.max}` },
      { check: "saúde durante a carga", status: pass(r.health.responded === r.health.samples && r.health.server5xx === 0), detail: `${r.health.responded}/${r.health.samples} sondagens respondidas (${r.health.ok200}× 200, ${r.health.limited429}× 429, ${r.health.server5xx}× 5xx); p95 ${r.health.p95Ms} ms` },
      { check: "limitador acionado com Retry-After", status: pass(r.limiter.first429At !== null && r.limiter.retryAfterPresent), detail: `primeiro 429 na requisição ${r.limiter.first429At}` },
      { check: "recuperação após a janela", status: pass(r.recovery.healthStatusAfterWindow === 200), detail: `GET /health → ${r.recovery.healthStatusAfterWindow}` },
      { check: "força bruta: limitação e alerta", status: pass(r.bruteForce.rateLimited && r.bruteForce.alertRaised), detail: `status ${r.bruteForce.statuses.join(",")}; alerta ALERT_BRUTE_FORCE: ${r.bruteForce.alertRaised}` },
    ],
    limitations: [
      "Carga em loopback numa única máquina; não mede capacidade de produção nem resistência a DDoS.",
      "O limitador é por IP em memória (janela fixa); todas as requisições do teste vêm do mesmo IP.",
      "Latências dependem da máquina; os números são deste ambiente e desta execução.",
    ],
  };
  const problems = validateEvidence(e);
  if (problems.length > 0) throw new Error(problems.join("; "));
  const out = join(REPO_ROOT, "evidence", "d12");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "load-test.json"), `${JSON.stringify(e, null, 2)}\n`);
  console.log(JSON.stringify(r, null, 2));
}
