/** CSP mínima e privacidade da consulta opcional de atualidade em rede. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { decodeFunctionData, encodeFunctionResult, keccak256, toFunctionSelector, type Hex } from "viem";
import { TRUST_REGISTRY_VIEW_ABI, verifyRegistryFreshness, type RegistryRpc } from "@aegis/core";
import { BASE_CSP, buildCsp, type NetworkConfig } from "../../apps/web/src/csp.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const ok: NetworkConfig = { enabled: true, chainId: 11155111, registryContract: "0x" + "1".repeat(40), runtimeCodeHash: "0x" + "a".repeat(64), providers: ["https://ethereum-sepolia-rpc.publicnode.com"] };

test("CSP: desativada não muda nada; ativada acrescenta só a origem exata do provedor aprovado", () => {
  assert.equal(buildCsp({ ...ok, enabled: false }), BASE_CSP);
  const csp = buildCsp(ok);
  assert.match(csp, /connect-src 'self' https:\/\/ethereum-sepolia-rpc\.publicnode\.com;/);
  assert.equal(csp.replace(" https://ethereum-sepolia-rpc.publicnode.com", ""), BASE_CSP, "as demais diretivas são idênticas");
  assert.match(csp, /script-src 'self';/);
});

test("CSP: curinga, http, credenciais, consulta, contrato ausente ou lista vazia são recusados", () => {
  for (const p of ["https://*.publicnode.com", "http://ethereum-sepolia-rpc.publicnode.com", "https://u:p@host.example", "https://host.example/?k=1"]) assert.throws(() => buildCsp({ ...ok, providers: [p] }), /curinga|inválido/, p);
  assert.throws(() => buildCsp({ ...ok, registryContract: null }), /sem contrato/);
  assert.throws(() => buildCsp({ ...ok, providers: [] }), /sem provedores/);
});

test("a configuração versionada libera só o provedor aprovado e o contrato publicado (CSP base no index.html de origem)", () => {
  const cfg = JSON.parse(readFileSync(join(REPO_ROOT, "apps", "web", "src", "network-config.json"), "utf8")) as NetworkConfig;
  const html = readFileSync(join(REPO_ROOT, "apps", "web", "src", "index.html"), "utf8");
  assert.ok(html.includes(BASE_CSP));
  if (!cfg.enabled) return assert.equal(buildCsp(cfg), BASE_CSP);
  assert.deepEqual(cfg.providers, ["https://ethereum-sepolia-rpc.publicnode.com"]);
  assert.equal(cfg.chainId, 11155111);
  assert.equal(buildCsp(cfg), BASE_CSP.replace("connect-src 'self'", "connect-src 'self' https://ethereum-sepolia-rpc.publicnode.com"));
  const dep = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "sepolia", "deployment.json"), "utf8"));
  const reg = dep.operations.find((o: { id: string }) => o.id === "deploy-registry");
  assert.equal(cfg.registryContract?.toLowerCase(), reg.contract.toLowerCase());
  assert.equal(cfg.runtimeCodeHash, reg.runtimeCodeKeccak256);
});

test("privacidade: a consulta só lê funções públicas do contrato com o número da versão; nenhuma entrada do usuário", async () => {
  const contract = ok.registryContract as `0x${string}`;
  const code = "0x6080" as Hex;
  const calls: Array<{ method: string; to?: string; data?: Hex }> = [];
  const allowed = new Set(TRUST_REGISTRY_VIEW_ABI.map((f) => toFunctionSelector(f as never)));
  const rpc: RegistryRpc = {
    label: "gravador",
    chainId: async () => (calls.push({ method: "chainId" }), 11155111),
    blockNumber: async () => (calls.push({ method: "blockNumber" }), 100n),
    code: async (to) => (calls.push({ method: "code", to }), code),
    call: async (to, data) => {
      calls.push({ method: "call", to, data });
      const d = decodeFunctionData({ abi: TRUST_REGISTRY_VIEW_ABI, data });
      const fn = d.functionName;
      const result = fn === "currentVersion" ? 5n : fn === "currentDigest" ? "0x" + "b".repeat(64) : fn === "institution" ? "0x" + "c".repeat(40) : { manifestHash: "0x" + "b".repeat(64), issuedAt: 1n, expiresAt: 2n, blockNumber: 3n, timestamp: 4n };
      return encodeFunctionResult({ abi: TRUST_REGISTRY_VIEW_ABI, functionName: fn as never, result: result as never });
    },
  };
  const r = await verifyRegistryFreshness({ registryVersion: 5, manifestHash: ("0x" + "b".repeat(64)) as Hex }, { chainId: 11155111n, address: contract, runtimeCodeHash: keccak256(code), institution: ("0x" + "c".repeat(40)) as `0x${string}`, finality: { mode: "finalized" } }, [rpc]);
  assert.equal(r.freshness, "VERSAO_CORRENTE_OBSERVADA");
  for (const c of calls.filter((x) => x.method === "call")) {
    assert.equal(c.to?.toLowerCase(), contract.toLowerCase());
    assert.ok(allowed.has((c.data as string).slice(0, 10) as Hex), "só seletores das funções de consulta");
    const d = decodeFunctionData({ abi: TRUST_REGISTRY_VIEW_ABI, data: c.data as Hex });
    for (const a of d.args ?? []) assert.equal(a, 5n, "o único argumento enviado é o número da versão");
  }
  assert.ok(calls.every((c) => ["chainId", "blockNumber", "code", "call"].includes(c.method)));
});

test("o componente de rede não referencia a entrada da pessoa (inspeção do código)", () => {
  const src = readFileSync(join(REPO_ROOT, "apps", "web", "src", "network-freshness.tsx"), "utf8").replace(/\/\*\*[\s\S]*?\*\//, "");
  assert.doesNotMatch(src, /inputFingerprint|AssessInput|contextText|calldata|\.text\b|txRequest|file/);
  assert.match(src, /onClick/, "só consulta quando a pessoa clica");
});
