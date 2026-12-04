/**
 * Modo final da avaliação aegis-eval-v13/1.0 (protocolo ep03-eval-protocol/1.2). BLOQUEADO até todas as
 * pré-condições: confirmação literal, schema aprovado, manifesto SELADO e completo, autorização destacada
 * vinculando campanha + hash do conjunto + hash do manifesto, registro de referência APROVADO e fixado por
 * hash, rules-v1.3 íntegra, executor no congelamento final (manifesto v2), ledgers privados resolvendo
 * todas as referências, e journal da campanha consistente.
 * Não altera run-eval-v13.ts nem run-eval.ts (congelamentos anteriores preservados).
 * Resultados ficam FORA do repositório por padrão (selados em diretório privado do operador).
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { REPO_ROOT } from "../../lib/repo.ts";
import { checkFrozenV13, FINAL_CONFIRMATION_V13, manifestEntries } from "../run-eval-v13.ts";
import { runCampaign } from "./campaign.ts";
import { type PrivateLedgers, sha256Hex, V13_DATASET_VERSION, V13_SCHEMA_ID, validateAuthorization, validateManifest, validateV13Bytes, type V13Case } from "./contract.ts";
import { buildReferenceEnv, isApprovedRegistry } from "./env.ts";
import { AMENDMENT_ID, computeMetricsV12, PROTOCOL_V12 } from "./metrics.ts";
import { classifyAll, joinForScoring } from "./score.ts";

export const RULES_COMMIT = "0f77322066167a1eb6cf329fbd9dade9e35cd93b";
export const EXECUTOR_TAG_V2 = "eval-v13-executor-frozen-v2";
export const EXECUTOR_FREEZE_V2 = join("docs", "AEGIS_V13_EXECUTOR_FINAL_FREEZE.md");
/** Congelamento v3: inclui o registro de referência aprovado. A tag só é criada depois da aprovação do participante. */
export const EXECUTOR_TAG_V3 = "eval-v13-executor-frozen-v3";
export const EXECUTOR_FREEZE_V3 = join("docs", "AEGIS_V13_EXECUTOR_FREEZE_V3.md");
/**
 * Pré-condições metodológicas da execução OFICIAL. Enquanto qualquer uma estiver pendente, o modo final é
 * recusado ANTES de abrir a campanha (nenhuma tentativa é consumida). Só o participante altera estes estados,
 * com novo congelamento.
 */
export const OFFICIAL_PRECONDITIONS: ReadonlyArray<{ id: string; satisfied: boolean; text: string }> = [
  { id: "revisao-humana-independente", satisfied: false, text: "revisão humana independente da referência e dos rótulos (o aceite técnico não a substitui)" },
  { id: "tag-v3-aprovada", satisfied: false, text: "aprovação do participante do congelamento v3 e criação da tag eval-v13-executor-frozen-v3" },
];
export const DEFAULT_CAMPAIGN_ROOT = join(homedir(), ".aegis-d10-eval", "campaigns");

/** Registro de schemas do contrato novo (aprovado pelo participante em 04/12/2026, mandato de integração). */
export const V13_SCHEMAS = { [V13_DATASET_VERSION]: { id: V13_SCHEMA_ID, approved: true, fixtureOnly: false } } as const;

/** Congelamento v3 (mesma conferência do v2, com o manifesto v3). */
export function checkExecutorFreezeV3(read = (f: string) => readFileSync(join(REPO_ROOT, f)), doc: string | null = existsSync(join(REPO_ROOT, EXECUTOR_FREEZE_V3)) ? readFileSync(join(REPO_ROOT, EXECUTOR_FREEZE_V3), "utf8") : null) {
  return checkExecutorFreezeV2(read, doc);
}

/** Congelamento final: todos os arquivos listados no manifesto v2 conferem por SHA-256. */
export function checkExecutorFreezeV2(read = (f: string) => readFileSync(join(REPO_ROOT, f)), doc: string | null = existsSync(join(REPO_ROOT, EXECUTOR_FREEZE_V2)) ? readFileSync(join(REPO_ROOT, EXECUTOR_FREEZE_V2), "utf8") : null) {
  if (doc === null) return { ok: false, count: 0, mismatches: ["manifesto de congelamento final ausente"] };
  const entries = manifestEntries(doc);
  const mismatches = entries.filter((e) => {
    try {
      return sha256Hex(read(e.file)) !== e.hash;
    } catch {
      return true;
    }
  }).map((e) => e.file);
  return { ok: entries.length >= 10 && mismatches.length === 0, count: entries.length, mismatches };
}

export interface FinalArgs {
  datasetPath: string;
  manifestPath: string;
  authorizationPath: string;
  ledgersPath: string;
  referenceFixturePath: string;
  confirm: string;
  campaignRoot?: string;
  /** Injeções só para testes com fixtures artificiais. */
  frozen?: () => { ok: boolean; mismatches: string[] };
  executorFreeze?: () => { ok: boolean; mismatches: string[] };
  approvedRegistry?: (sha: string) => boolean;
  expectedCount?: number;
  executorTag?: string;
  /** Injeção só para testes: pré-condições metodológicas simuladas. */
  preconditions?: ReadonlyArray<{ id: string; satisfied: boolean; text: string }>;
}

export function loadLedgers(path: string): PrivateLedgers {
  const j = JSON.parse(readFileSync(path, "utf8")) as { production: string[]; review: string[]; truth: string[] };
  return { production: new Set(j.production), review: new Set(j.review), truth: new Set(j.truth) };
}

export async function runFinalV13Amended(a: FinalArgs) {
  const problems: string[] = [];
  if (a.confirm !== FINAL_CONFIRMATION_V13) throw new Error("avaliação recusada: confirmação literal ausente ou incorreta");
  const pending = (a.preconditions ?? OFFICIAL_PRECONDITIONS).filter((p) => !p.satisfied);
  if (pending.length > 0) throw new Error(`avaliação recusada: pré-condições metodológicas pendentes: ${pending.map((p) => p.text).join("; ")}`);
  const bytes = readFileSync(a.datasetPath);
  const datasetSha = sha256Hex(bytes);
  const manifestBytes = readFileSync(a.manifestPath);
  const manifest = JSON.parse(manifestBytes.toString("utf8")) as { campaign_id?: string; reference_environment?: { registry_sha256?: string } };
  const lineCount = bytes.toString("utf8").split("\n").length - 1;
  problems.push(...validateManifest(manifest, { datasetSha256: datasetSha, lineCount, byteCount: bytes.length, rulesCommit: RULES_COMMIT, executorTag: a.executorTag ?? EXECUTOR_TAG_V3 }).map((e) => e.message));
  const campaignId = typeof manifest.campaign_id === "string" ? manifest.campaign_id : "sem-campanha";
  const auth = existsSync(a.authorizationPath) ? JSON.parse(readFileSync(a.authorizationPath, "utf8")) : null;
  problems.push(...validateAuthorization(auth, campaignId, datasetSha, sha256Hex(manifestBytes)).map((e) => e.message));
  const regSha = sha256Hex(readFileSync(a.referenceFixturePath));
  if (manifest.reference_environment?.registry_sha256 !== regSha) problems.push("registro de referência difere do fixado no manifesto");
  if (!(a.approvedRegistry ?? isApprovedRegistry)(regSha)) problems.push("registro de referência não aprovado (decisão pendente do participante)");
  const frozen = (a.frozen ?? (() => checkFrozenV13()))();
  if (!frozen.ok) problems.push(`rules-v1.3 alterada: ${frozen.mismatches.join(", ")}`);
  const exec = (a.executorFreeze ?? (() => checkExecutorFreezeV3()))();
  if (!exec.ok) problems.push(`executor fora do congelamento final: ${exec.mismatches.join(", ")}`);
  if (!existsSync(a.ledgersPath)) problems.push("ledgers privados ausentes");
  if (problems.length > 0 && campaignId === "sem-campanha") throw new Error(`avaliação recusada: ${problems.join("; ")}`);

  const executorSha = sha256Hex(readFileSync(join(REPO_ROOT, "tools", "dataset", "v13", "final.ts")));
  const ctx = { root: a.campaignRoot ?? DEFAULT_CAMPAIGN_ROOT, campaignId, executorSha256: executorSha, protocol: `${PROTOCOL_V12}+${AMENDMENT_ID}`, schema: V13_SCHEMA_ID, authorizationRef: auth?.participant_ref ?? null };
  let cases: V13Case[] = [];
  return runCampaign(ctx, {
    bytes,
    authorizedSha256: typeof auth?.authorized_dataset_sha256 === "string" ? auth.authorized_dataset_sha256 : "",
    precheck: () => {
      if (problems.length > 0) return problems;
      const r = validateV13Bytes(bytes, { expectedCount: a.expectedCount ?? 120, ledgers: loadLedgers(a.ledgersPath) });
      cases = r.cases;
      return r.errors.map((e) => `${e.layer} ${e.where}: ${e.message}`);
    },
    process: async () => {
      const env = await buildReferenceEnv(a.referenceFixturePath, regSha, campaignId);
      const preds = await classifyAll(cases, env);
      const rows = joinForScoring(cases, preds);
      return { env, rows, metrics: computeMetricsV12(rows) };
    },
    serialize: (r, attemptId) =>
      `${JSON.stringify(
        {
          schema: "aegis.eval-run/v3",
          protocol: PROTOCOL_V12,
          amendment: AMENDMENT_ID,
          rulesUnderEvaluation: "rules-v1.3",
          caseSchema: V13_SCHEMA_ID,
          campaign_id: campaignId,
          attempt_id: attemptId,
          dataset_sha256: datasetSha,
          reference: { registry_sha256: r.env.registrySha256, reference_time_utc: r.env.referenceTimeUtc, registry_version: r.env.registryVersion },
          rows: r.rows.map((x) => ({ id: x.id, label: x.label, output: x.output, expectedOutput: x.expected.output, acceptable: x.expected.acceptable_outputs.includes(x.output), got: x.got, gotTxParams: x.gotTxParams, reasons: x.reasons })),
          metrics: r.metrics,
        },
        null,
        2,
      )}\n`,
  });
}
