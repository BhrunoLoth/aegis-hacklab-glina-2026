import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { assess, memoryCheckpointStore, type TrustedConfig, type VerifyDeps } from "@aegis/core";
import { REPO_ROOT } from "../lib/repo.ts";
import { PROTOCOL_EXAMPLES } from "../demo/protocol-examples.ts";

// Fluxos de exemplo da interface executados com o REGISTRO DE DEMONSTRAÇÃO publicado (sem navegador).
const web = join(REPO_ROOT, "apps", "web");
const config = JSON.parse(readFileSync(join(web, "src", "trust-root.json"), "utf8")) as TrustedConfig;
const bytes = {
  manifestBytes: new Uint8Array(readFileSync(join(web, "public", "registry", "manifest.json"))),
  anchorBytes: new Uint8Array(readFileSync(join(web, "public", "registry", "anchor.json"))),
};
const deps = (): VerifyDeps => ({ config, checkpoints: memoryCheckpointStore(), fetchRegistry: async () => bytes });
const src = readFileSync(join(web, "src", "main.tsx"), "utf8");
const TOKEN = /const TOKEN = "(0x[0-9a-fA-F]{40})"/.exec(src)?.[1] as string;
const INVESTOR = /const INVESTOR = "(0x[0-9a-fA-F]{40})"/.exec(src)?.[1] as string;
const txExamples = [...src.matchAll(/data: "(0x[0-9a-f]+)"/g)].map((m) => m[1] as string);

test("exemplos de transação da interface produzem os riscos esperados no registro de demonstração", async () => {
  assert.equal(txExamples.length, 5);
  const risks = [];
  for (const [i, data] of txExamples.entries()) {
    const to = i === 4 ? "0x739a292236698DBe06C6B83880B09CAd8fAc3bCd" : TOKEN;
    const s = await assess({ kind: "tx", tx: { chainId: 11155111, from: INVESTOR, to, value: "0", data } }, deps());
    risks.push(s.tx?.risk);
  }
  assert.deepEqual(risks, ["BAIXO", "PERIGO", "BAIXO", "BAIXO", "INDETERMINADO"]);
});

test("carteira oficial com finalidade de aporte → OK; mensagem com pressão e senha → PERIGO", async () => {
  const w = await assess({ kind: "wallet", address: "0x8bdC9984149A40e4F387ABec7f49b9F5101dfAF0", chainId: 11155111, use: "deposit" }, deps());
  assert.equal(w.output, "OK");
  const m = await assess(
    { kind: "message", text: "AURORA: seu acesso será BLOQUEADO em 2 horas. Confirme sua senha em https://aurora-seguranca.example/confirmar para evitar o bloqueio." },
    deps(),
  );
  assert.equal(m.output, "PERIGO");
});

// Exemplos fictícios do Protocolo do Investidor: mantêm docs/PROTOCOLO_INVESTIDOR.md fiel ao produto.

test("exemplos fictícios do protocolo do investidor recebem PERIGO, com os indícios documentados", async () => {
  const got: Record<string, string> = {};
  for (const [k, c] of Object.entries(PROTOCOL_EXAMPLES)) {
    const s = await assess(c, deps());
    got[k] = `${s.output} ${s.indicators.filter((i) => i.severity !== "informativa").map((i) => i.ruleId).join(",")}`;
  }
  assert.equal(got.E3?.split(" ")[0], "PERIGO");
  assert.match(got.E3 ?? "", /TEC-CARTEIRA-SEMELHANTE/);
  for (const k of ["E1", "E2", "E4", "E5", "E6"]) assert.equal(got[k]?.split(" ")[0], "PERIGO", k);
});

test("EP-04A: exemplos da interface no modelo semântico — bônus vira permissão ilimitada calculada; contrato fora do registro não é modelado", async () => {
  const { effectsFromAnalysis, MAX_UINT256 } = await import("@aegis/core");
  const state = { balances: { [INVESTOR.toLowerCase()]: 5_000_000_000n }, allowances: {} };
  const bonus = await assess({ kind: "tx", tx: { chainId: 11155111, from: INVESTOR, to: TOKEN, value: "0", data: txExamples[1] as string } }, deps());
  const r = effectsFromAnalysis(bonus.tx as NonNullable<typeof bonus.tx>, state);
  assert.equal(r.status, "APLICADO");
  assert.equal(r.allowances[0]?.after, MAX_UINT256);
  assert.equal(r.balances[0]?.after, 5_000_000_000n, "nenhum saldo muda na concessão");
  const unknown = await assess({ kind: "tx", tx: { chainId: 11155111, from: INVESTOR, to: "0x739a292236698DBe06C6B83880B09CAd8fAc3bCd", value: "0", data: txExamples[4] as string } }, deps());
  assert.equal(effectsFromAnalysis(unknown.tx as NonNullable<typeof unknown.tx>, state).status, "NAO_MODELADO");
});
