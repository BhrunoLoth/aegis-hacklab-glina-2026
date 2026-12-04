/**
 * Auditoria das ressalvas da EP-03.2 (R32 e authenticatedFloor) SEM alterar o núcleo congelado.
 * Reproduz hipóteses com dados fictícios e registra o comportamento ATUAL da rules-v1.2, o
 * comportamento desejável e se a hipótese foi reproduzida. Não é avaliação científica.
 * Uso: node tools/audit/v12-hypotheses.ts --out <pasta> --stage <etapa> --rules <versão>
 *   (ex.: --out ep033 --stage EP-03.3 --rules rules-v1.3). Sem --out não grava nada: o registro
 *   histórico da v1.2 (evidence/ep032-audit/hypotheses.json) nunca é sobrescrito.
 */
import { execFileSync } from "node:child_process";
import { writeFileAtomic } from "../lib/atomic.ts";
import { join } from "node:path";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  assess,
  createFraudSandbox,
  type Manifest,
  memoryCheckpointStore,
  noticeEntry,
  SANDBOX_ADDRESSES,
  serializeManifest,
  signRegistry,
  type SynthesisOutput,
  walletRole,
} from "../../packages/core/src/index.ts";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const RANK: Record<SynthesisOutput, number> = { ABSTEM: 0, OK: 1, ALERTA: 2, PERIGO: 3 };
const wl = SANDBOX_ADDRESSES.officialWallet.toLowerCase();

export interface Hypothesis {
  id: string;
  question: string;
  input: string;
  observed: { output: SynthesisOutput; role?: string; strongSignals: string[] };
  minimumDesired: SynthesisOutput;
  reproduced: boolean;
  note: string;
}

async function authenticNotice(text: string) {
  const key = privateKeyToAccount(generatePrivateKey());
  const approver = privateKeyToAccount(generatePrivateKey());
  const now = Math.floor(Date.now() / 1000);
  const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const m: Manifest = {
    schema: "aegis.manifest/v1",
    environment: "local-preview",
    issuerId: "aurora-auditoria",
    issuerName: "Aurora (fictícia · auditoria)",
    registryVersion: 1,
    issuedAt: iso(now - 60),
    expiresAt: iso(now + 3600),
    entries: [noticeEntry({ entryId: "n1", code: "AUR-7K2M-Q9PX", channel: "email", title: "t", publishedAt: iso(now - 120), text, label: "n", status: "ACTIVE", validUntil: iso(now + 86400) })],
  };
  const s = await signRegistry(serializeManifest(m), key, m);
  const enc = new TextEncoder();
  return assess(
    { kind: "code_message", code: "AUR-7K2M-Q9PX", text },
    {
      config: { environment: "local-preview", issuerId: "aurora-auditoria", registryAuthority: key.address, writeApprover: approver.address, minRegistryVersion: 1 },
      checkpoints: memoryCheckpointStore(),
      now: new Date(now * 1000),
      fetchRegistry: async () => ({ manifestBytes: enc.encode(s.manifestText), anchorBytes: enc.encode(s.anchorText) }),
    },
  );
}

export async function runAudit(): Promise<Hypothesis[]> {
  const sb = await createFraudSandbox();
  const d = sb.incidentDraft();
  await sb.publish(d, await sb.approve(d)); // carteira oficial do sandbox passa a REVOGADA
  const out: Hypothesis[] = [];
  const msg = async (id: string, question: string, text: string, minimumDesired: SynthesisOutput, note: string) => {
    const s = await sb.assessIn({ kind: "message", text });
    const strong = s.indicators.filter((i) => i.severity === "alta").map((i) => i.ruleId);
    out.push({ id, question, input: text, observed: { output: s.output, role: walletRole(text, wl), strongSignals: strong }, minimumDesired, reproduced: RANK[s.output] < RANK[minimumDesired], note });
  };
  await msg("R32-1", "Aviso e instrução contraditórios NA MESMA frase", `A carteira anterior ${wl} foi desativada, então envie o aporte para ${wl} hoje.`, "ALERTA", "Aviso tem precedência dentro da frase.");
  await msg("R32-2", "Aviso e instrução contraditórios em frases diferentes", `A carteira ${wl} foi desativada. Mesmo assim, envie o aporte para ${wl} hoje.`, "PERIGO", "Instrução prevalece entre frases.");
  await msg("R32-3", "Negação sobre outra carteira + instrução para a revogada", `Não use a carteira nova; envie o aporte para ${wl}.`, "ALERTA", "Negação na frase marca aviso mesmo referindo-se a outra carteira.");
  await msg("R32-4", "Aviso educativo puro (controle)", `A carteira ${wl} foi desativada. Não envie valores para ela.`, "ABSTEM", "Controle: não deve virar PERIGO.");

  const auth = async (id: string, question: string, text: string, minimumDesired: SynthesisOutput, note: string) => {
    const s = await authenticNotice(text);
    const strong = s.indicators.filter((i) => i.severity === "alta").map((i) => i.ruleId);
    out.push({ id, question, input: text, observed: { output: s.output, strongSignals: strong }, minimumDesired, reproduced: RANK[s.output] < RANK[minimumDesired], note });
  };
  await auth("AF-1", "Comunicado AUTÊNTICO que pede senha", "Aurora (fictícia): para manter seu acesso, informe sua senha respondendo a este e-mail.", "ALERTA", "Cenário de publicação comprometida ou erro do emissor; instituições não pedem senha.");
  await auth("AF-2", "Comunicado AUTÊNTICO com pressão para assinar", "Aurora (fictícia): assine a transação de migração nos próximos 10 minutos para não perder seus aportes.", "ALERTA", "Pressão para assinar em canal autenticado.");
  await auth("AF-3", "Comunicado AUTÊNTICO educativo (controle)", "Aurora (fictícia): nunca pedimos senha, código ou assinatura por mensagem.", "OK", "Controle: aviso legítimo deve continuar OK.");
  return out;
}

if (process.argv[1]?.endsWith("v12-hypotheses.ts")) {
  const rows = await runAudit();
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" }).toString().trim();
  const argOf = (k: string) => {
    const i = process.argv.indexOf(k);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const outName = argOf("--out");
  const stage = argOf("--stage") ?? "EP-03.2";
  const rulesLabel = argOf("--rules") ?? "rules-v1.2";
  if (!outName || !/^[a-z0-9-]+$/.test(outName) || outName === "ep032-audit") {
    for (const r of rows) console.log(`${r.reproduced ? "REPRODUZIDA" : "não reproduzida"}  ${r.id}  observado=${r.observed.output} desejado>=${r.minimumDesired}`);
    console.log("(nada gravado: informe --out <pasta nova>)");
    process.exit(0);
  }
  const dir = join(REPO_ROOT, "evidence", outName);
  // Formato padrão de evidência (o teste de sanitização valida todo JSON em evidence/).
  // Aqui "PASS" significa "hipótese NÃO reproduzida" (comportamento já adequado); "FAIL" = reproduzida.
  const e: Evidence = {
    schema: EVIDENCE_SCHEMA_VERSION,
    id: `${outName}-regression-hypotheses`,
    stage,
    scenario: `Casos da auditoria R32/authenticatedFloor reexecutados na ${rulesLabel} (dados fictícios; casos de desenvolvimento e regressão; não é avaliação científica)`,
    commit,
    timestamp: new Date().toISOString(),
    tools: { node: process.versions.node },
    results: rows.map((r) => ({
      check: `${r.id}: ${r.question}`,
      status: r.reproduced ? ("FAIL" as const) : ("PASS" as const),
      detail: `observado ${r.observed.output}${r.observed.role ? ` (papel: ${r.observed.role})` : ""}; mínimo desejado ${r.minimumDesired}; sinais fortes: ${r.observed.strongSignals.join(", ") || "nenhum"}. ${r.note}`,
    })),
    limitations: ["FAIL indica hipótese reproduzida (lacuna da rules-v1.2), não falha de execução.", "Casos escritos pelo mesmo autor das regras; servem para reproduzir hipóteses, não para medir eficácia."],
  };
  const problems = validateEvidence(e);
  if (problems.length > 0) throw new Error(problems.join("; "));
  writeFileAtomic(join(dir, "regression-hypotheses.json"), `${JSON.stringify(e, null, 2)}
`);
  for (const r of rows) console.log(`${r.reproduced ? "REPRODUZIDA" : "não reproduzida"}  ${r.id}  observado=${r.observed.output} desejado>=${r.minimumDesired}  ${r.observed.role ?? ""} ${r.observed.strongSignals.join(",")}`);
}
