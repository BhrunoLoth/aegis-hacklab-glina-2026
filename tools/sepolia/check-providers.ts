/**
 * Conferência dos provedores RPC candidatos da Sepolia (somente leitura, sem transmitir transação).
 * Consultas: eth_chainId, eth_blockNumber, bloco "finalized", eth_gasPrice, saldo da carteira dedicada de
 * teste (endereço público do próprio projeto), eth_call simples e preflight CORS a partir da origem local.
 * Nenhum dado de usuário é enviado. Grava evidence/sepolia/providers.json.
 * Uso: node tools/sepolia/check-providers.ts <url1> <url2> ...
 */
import { join } from "node:path";
import { writeFileAtomic } from "../lib/atomic.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

export const DEDICATED_WALLET = "0xE35e8994f7A93b726Bb34c579e5794a434621DB8";
const ORIGIN = "http://127.0.0.1:4321";
const urls = process.argv.slice(2);
if (urls.length === 0 || !urls.every((u) => /^https:\/\//.test(u))) {
  console.error("uso: node tools/sepolia/check-providers.ts https://... [https://...]");
  process.exit(2);
}

async function rpc(url: string, method: string, params: unknown[] = []) {
  const t0 = Date.now();
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  let body: { result?: unknown; error?: { message?: string } };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    throw new Error(`HTTP ${res.status} sem JSON-RPC${res.status === 429 ? " (limite de requisições: chave compartilhada esgotada)" : ""}`);
  }
  return { status: res.status, ms: Date.now() - t0, result: body.result, error: body.error?.message ?? null, acao: res.headers.get("access-control-allow-origin"), limit: res.headers.get("x-ratelimit-limit") ?? res.headers.get("ratelimit-limit") };
}

const results: Evidence["results"] = [];
const host = (u: string) => new URL(u).host + (new URL(u).pathname.length > 1 ? new URL(u).pathname.replace(/\/[^/]+$/, "/…") : "");
const summary: Record<string, unknown> = {};
for (const u of urls) {
  const h = host(u);
  try {
    const chain = await rpc(u, "eth_chainId");
    const head = await rpc(u, "eth_blockNumber");
    const fin = await rpc(u, "eth_getBlockByNumber", ["finalized", false]);
    const gas = await rpc(u, "eth_gasPrice");
    const bal = await rpc(u, "eth_getBalance", [DEDICATED_WALLET, "latest"]);
    const call = await rpc(u, "eth_call", [{ to: "0x0000000000000000000000000000000000000000", data: "0x" }, "latest"]);
    let preflight = "falhou";
    try {
      const p = await fetch(u, { method: "OPTIONS", headers: { origin: ORIGIN, "access-control-request-method": "POST", "access-control-request-headers": "content-type" }, signal: AbortSignal.timeout(15_000) });
      preflight = `HTTP ${p.status}; allow-origin=${p.headers.get("access-control-allow-origin") ?? "ausente"}; allow-headers=${p.headers.get("access-control-allow-headers") ?? "ausente"}`;
    } catch (e) {
      preflight = `erro: ${(e as Error).message.slice(0, 60)}`;
    }
    const chainId = typeof chain.result === "string" ? Number.parseInt(chain.result, 16) : null;
    const finalized = (fin.result as { number?: string } | null)?.number;
    const headN = typeof head.result === "string" ? Number.parseInt(head.result, 16) : null;
    const finN = finalized ? Number.parseInt(finalized, 16) : null;
    const gwei = typeof gas.result === "string" ? Number(BigInt(gas.result)) / 1e9 : null;
    const balWei = typeof bal.result === "string" ? BigInt(bal.result) : null;
    summary[h] = { chainId, head: headN, finalized: finN, gasGwei: gwei, balanceWei: balWei?.toString() ?? null };
    results.push(
      { check: `${h}: chainId`, status: chainId === 11155111 ? "PASS" : "FAIL", detail: `${chainId ?? chain.error} (${chain.ms} ms)` },
      { check: `${h}: bloco atual e bloco finalizado`, status: headN !== null && finN !== null ? "PASS" : "FAIL", detail: `atual ${headN ?? head.error}; finalizado ${finN ?? fin.error}; distância ${headN !== null && finN !== null ? headN - finN : "?"} blocos` },
      { check: `${h}: preço do gás`, status: gwei !== null ? "PASS" : "FAIL", detail: gwei !== null ? `${gwei.toFixed(3)} gwei` : String(gas.error) },
      { check: `${h}: saldo da carteira dedicada`, status: balWei !== null ? "PASS" : "FAIL", detail: balWei !== null ? `${balWei} wei` : String(bal.error) },
      { check: `${h}: eth_call disponível`, status: call.error === null || /revert|execution/i.test(String(call.error)) ? "PASS" : "FAIL", detail: call.error ?? "ok" },
      { check: `${h}: CORS para o navegador`, status: chain.acao === "*" || chain.acao === ORIGIN ? "PASS" : "FAIL", detail: `resposta: allow-origin=${chain.acao ?? "ausente"}; preflight: ${preflight}` },
      { check: `${h}: limites anunciados`, status: "PASS", detail: chain.limit ? `cabeçalho de limite: ${chain.limit}` : "nenhum cabeçalho de limite anunciado (conferir termos do provedor)" },
    );
  } catch (e) {
    results.push({ check: `${h}: disponibilidade`, status: "FAIL", detail: (e as Error).message.slice(0, 120) });
  }
}
const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "sepolia-providers",
  stage: "SEPOLIA-READINESS",
  scenario: "Conferência somente leitura dos provedores RPC candidatos da Sepolia (nenhuma transação transmitida)",
  commit: "ver git log",
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node },
  results,
  limitations: ["Instantâneo único: disponibilidade e limites variam.", "Termos de uso conferidos separadamente (documentação do provedor), não por esta consulta."],
};
const { execFileSync } = await import("node:child_process");
evidence.commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileAtomic(join(REPO_ROOT, "evidence", "sepolia", "providers.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
console.log(JSON.stringify(summary));
