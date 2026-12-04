/**
 * Execução única por campanha (aegis-eval-v13/1.0), conforme AEGIS_EVAL_V13_EXECUTOR_INTEGRATION.md.
 *
 * Estado por campanha em <raiz>/<campaign_id>/:
 *   lock          trava exclusiva (criada com O_EXCL; nunca apagada automaticamente se a execução cair)
 *   journal.jsonl histórico append-only com fsync (RECUSADA, INICIADA, FALHA_TECNICA, CONCLUIDA,
 *                 RECONCILIADA, AUDITADA_LIBERACAO)
 *   output.json   saída completa, gravada em temporário + fsync + rename atômico
 *   receipt.json  recibo de conclusão (sha256 da saída, do conjunto, do executor, tentativa)
 * Índice global <raiz>/concluded.jsonl: hashes de conjunto já concluídos em QUALQUER campanha.
 *
 * Política:
 *  - o hash autorizado é conferido nos bytes ANTES de qualquer leitura do conteúdo;
 *  - a campanha fica vinculada ao primeiro hash que iniciou: trocar o arquivo (reserialização, outro
 *    caminho, outro hash) na mesma campanha é recusado; o mesmo conjunto concluído noutra campanha também;
 *  - no máximo 3 INICIADA por campanha (1 + 2 novas tentativas), só depois de FALHA_TECNICA registrada;
 *  - INICIADA sem desfecho (queda do processo) é estado órfão: com saída e recibo íntegros da mesma
 *    tentativa, reconcilia sem reclassificar; sem prova inequívoca, bloqueia até auditoria do custodiante;
 *  - nenhuma métrica parcial é gravada; o resultado só existe completo e selado.
 */
import { randomUUID } from "node:crypto";
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";
import { sha256Hex } from "./contract.ts";

export const MAX_STARTS = 3;
export type JournalStatus = "RECUSADA" | "INICIADA" | "FALHA_TECNICA" | "CONCLUIDA" | "RECONCILIADA" | "AUDITADA_LIBERACAO";
export interface JournalEntry {
  at: string;
  attempt_id: string;
  campaign_id: string;
  status: JournalStatus;
  dataset_sha256: string | null;
  executor_sha256: string;
  protocol: string;
  schema: string;
  authorization_ref: string | null;
  detail: string;
  related_attempt?: string;
  output_sha256?: string;
}

export interface CampaignContext {
  root: string;
  campaignId: string;
  executorSha256: string;
  protocol: string;
  schema: string;
  authorizationRef: string | null;
  now?: () => Date;
}

const dirOf = (c: CampaignContext) => join(c.root, c.campaignId);

function appendDurable(file: string, line: string) {
  const fd = openSync(file, "a");
  try {
    writeSync(fd, `${line}\n`);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

/** Escrita atômica e durável: temporário + fsync + rename. */
export function writeDurableAtomic(file: string, data: string) {
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  const fd = openSync(tmp, "wx");
  try {
    writeSync(fd, data);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, file);
}

export function readJournal(c: CampaignContext): JournalEntry[] {
  const f = join(dirOf(c), "journal.jsonl");
  if (!existsSync(f)) return [];
  return readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as JournalEntry);
}

function record(c: CampaignContext, e: Omit<JournalEntry, "at" | "campaign_id" | "executor_sha256" | "protocol" | "schema" | "authorization_ref">) {
  mkdirSync(dirOf(c), { recursive: true });
  const entry: JournalEntry = { at: (c.now ?? (() => new Date()))().toISOString(), campaign_id: c.campaignId, executor_sha256: c.executorSha256, protocol: c.protocol, schema: c.schema, authorization_ref: c.authorizationRef, ...e };
  appendDurable(join(dirOf(c), "journal.jsonl"), JSON.stringify(entry));
  return entry;
}

export class CampaignRefused extends Error {}

function refuse(c: CampaignContext, attemptId: string, datasetSha: string | null, detail: string): never {
  record(c, { attempt_id: attemptId, status: "RECUSADA", dataset_sha256: datasetSha, detail });
  throw new CampaignRefused(`execução recusada: ${detail}`);
}

export interface CampaignState {
  bound: string | null;
  concluded: boolean;
  starts: number;
  orphan: JournalEntry | null;
}

/** Estado derivado só do journal (append-only). */
export function campaignState(c: CampaignContext): CampaignState {
  const j = readJournal(c);
  const terminal = new Set(j.filter((e) => ["FALHA_TECNICA", "CONCLUIDA", "RECONCILIADA", "AUDITADA_LIBERACAO"].includes(e.status)).map((e) => e.related_attempt ?? e.attempt_id));
  const starts = j.filter((e) => e.status === "INICIADA");
  return {
    bound: starts[0]?.dataset_sha256 ?? null,
    concluded: j.some((e) => e.status === "CONCLUIDA" || e.status === "RECONCILIADA"),
    starts: starts.length,
    orphan: starts.find((s) => !terminal.has(s.attempt_id)) ?? null,
  };
}

const concludedIndex = (root: string) => join(root, "concluded.jsonl");
function concludedElsewhere(root: string, datasetSha: string, campaignId: string): string | null {
  if (!existsSync(concludedIndex(root))) return null;
  const hit = readFileSync(concludedIndex(root), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { campaign_id: string; dataset_sha256: string })
    .find((x) => x.dataset_sha256 === datasetSha && x.campaign_id !== campaignId);
  return hit?.campaign_id ?? null;
}

export interface Receipt {
  campaign_id: string;
  attempt_id: string;
  dataset_sha256: string;
  output_sha256: string;
  executor_sha256: string;
  protocol: string;
  completed_at: string;
}

/** Tenta reconciliar um órfão: só com saída e recibo íntegros da MESMA tentativa e do mesmo conjunto. */
function tryReconcile(c: CampaignContext, orphan: JournalEntry): boolean {
  const out = join(dirOf(c), "output.json");
  const rec = join(dirOf(c), "receipt.json");
  if (!existsSync(out) || !existsSync(rec)) return false;
  const r = JSON.parse(readFileSync(rec, "utf8")) as Receipt;
  const ok = r.attempt_id === orphan.attempt_id && r.dataset_sha256 === orphan.dataset_sha256 && r.output_sha256 === sha256Hex(readFileSync(out)) && r.campaign_id === c.campaignId;
  if (!ok) return false;
  record(c, { attempt_id: randomUUID(), status: "RECONCILIADA", dataset_sha256: orphan.dataset_sha256, related_attempt: orphan.attempt_id, output_sha256: r.output_sha256, detail: "saída e recibo íntegros da tentativa órfã: journal finalizado sem nova classificação" });
  appendDurable(concludedIndex(c.root), JSON.stringify({ campaign_id: c.campaignId, dataset_sha256: orphan.dataset_sha256 }));
  return true;
}

/** Auditoria do custodiante libera um órfão SEM prova (conta como tentativa técnica consumida). */
export function releaseOrphanAfterAudit(c: CampaignContext, auditRef: string) {
  const st = campaignState(c);
  if (!st.orphan) throw new Error("não há tentativa órfã");
  if (auditRef.trim().length < 3) throw new Error("referência de auditoria obrigatória");
  record(c, { attempt_id: randomUUID(), status: "AUDITADA_LIBERACAO", dataset_sha256: st.orphan.dataset_sha256, related_attempt: st.orphan.attempt_id, detail: `liberação após auditoria do custodiante: ${auditRef}` });
  const lock = join(dirOf(c), "lock");
  if (existsSync(lock)) unlinkSync(lock);
}

export type Fault = "apos_inicio" | "apos_metricas" | "apos_saida" | "apos_recibo";

export interface RunArgs<T> {
  bytes: Uint8Array;
  authorizedSha256: string;
  /** Pré-checagens adicionais (contrato, manifesto, freeze) — rodam depois da conferência do hash. */
  precheck: () => string[];
  /** Processamento completo; qualquer exceção invalida o lote inteiro. */
  process: () => Promise<T>;
  serialize: (result: T, attemptId: string) => string;
  /** Só para testes de recuperação: simula queda do processo no ponto indicado. */
  fault?: Fault;
}

export class SimulatedCrash extends Error {}

export async function runCampaign<T>(c: CampaignContext, a: RunArgs<T>): Promise<{ attemptId: string; receipt: Receipt }> {
  const attemptId = randomUUID();
  mkdirSync(dirOf(c), { recursive: true });
  // 1) Integridade dos bytes antes de qualquer leitura de conteúdo.
  const sha = sha256Hex(a.bytes);
  if (!/^[0-9a-f]{64}$/.test(a.authorizedSha256)) refuse(c, attemptId, sha, "hash autorizado ausente ou malformado");
  if (sha !== a.authorizedSha256) refuse(c, attemptId, sha, `hash dos bytes (${sha}) difere do autorizado`);
  // 2) Trava exclusiva por campanha.
  const lockFile = join(dirOf(c), "lock");
  let lockFd: number;
  try {
    lockFd = openSync(lockFile, "wx");
  } catch {
    // Trava de uma tentativa que caiu depois de gravar saída e recibo íntegros: reconcilia sem reclassificar.
    const holder = (() => {
      try {
        return (JSON.parse(readFileSync(lockFile, "utf8")) as { attempt_id?: string }).attempt_id ?? null;
      } catch {
        return null;
      }
    })();
    const st = campaignState(c);
    if (st.orphan && holder === st.orphan.attempt_id && tryReconcile(c, st.orphan)) {
      unlinkSync(lockFile);
      return refuse(c, attemptId, sha, "tentativa órfã reconciliada pelo recibo; campanha concluída: execução única");
    }
    return refuse(c, attemptId, sha, "trava da campanha ativa ou órfã (outra execução em curso ou queda sem auditoria)");
  }
  writeSync(lockFd, JSON.stringify({ attempt_id: attemptId, pid: process.pid }));
  fsyncSync(lockFd);
  closeSync(lockFd);
  let crashed = false;
  try {
    const st = campaignState(c);
    if (st.orphan && !tryReconcile(c, st.orphan)) refuse(c, attemptId, sha, `tentativa órfã ${st.orphan.attempt_id} sem prova inequívoca: bloqueada até auditoria do custodiante`);
    const st2 = campaignState(c);
    if (st2.concluded) refuse(c, attemptId, sha, "campanha já concluída: execução única");
    if (st2.bound && st2.bound !== sha) refuse(c, attemptId, sha, "campanha vinculada a outro conjunto: troca de hash não é permitida");
    const other = concludedElsewhere(c.root, sha, c.campaignId);
    if (other) refuse(c, attemptId, sha, `conjunto já concluído na campanha ${other}`);
    if (st2.starts >= MAX_STARTS) refuse(c, attemptId, sha, `limite de ${MAX_STARTS} inícios atingido`);
    const pre = a.precheck();
    if (pre.length > 0) refuse(c, attemptId, sha, `pré-condições: ${pre.slice(0, 5).join("; ")}`);

    // 3) Início durável antes de classificar.
    const prev = readJournal(c).filter((e) => e.status === "FALHA_TECNICA" || e.status === "AUDITADA_LIBERACAO").at(-1);
    record(c, { attempt_id: attemptId, status: "INICIADA", dataset_sha256: sha, detail: "início durável", ...(prev ? { related_attempt: prev.related_attempt ?? prev.attempt_id } : {}) });
    if (a.fault === "apos_inicio") {
      crashed = true;
      throw new SimulatedCrash("queda simulada após INICIADA");
    }
    let result: T;
    try {
      result = await a.process();
    } catch (e) {
      record(c, { attempt_id: randomUUID(), status: "FALHA_TECNICA", dataset_sha256: sha, related_attempt: attemptId, detail: (e as Error).message.slice(0, 200) });
      throw e;
    }
    if (a.fault === "apos_metricas") {
      crashed = true;
      throw new SimulatedCrash("queda simulada após o cálculo das métricas");
    }
    // 4) Saída completa e atômica; recibo; conclusão.
    const output = a.serialize(result, attemptId);
    writeDurableAtomic(join(dirOf(c), "output.json"), output);
    if (a.fault === "apos_saida") {
      crashed = true;
      throw new SimulatedCrash("queda simulada após gravar a saída, antes do recibo");
    }
    const receipt: Receipt = { campaign_id: c.campaignId, attempt_id: attemptId, dataset_sha256: sha, output_sha256: sha256Hex(output), executor_sha256: c.executorSha256, protocol: c.protocol, completed_at: (c.now ?? (() => new Date()))().toISOString() };
    writeDurableAtomic(join(dirOf(c), "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
    if (a.fault === "apos_recibo") {
      crashed = true;
      throw new SimulatedCrash("queda simulada após o recibo, antes de anotar a conclusão");
    }
    record(c, { attempt_id: randomUUID(), status: "CONCLUIDA", dataset_sha256: sha, related_attempt: attemptId, output_sha256: receipt.output_sha256, detail: "saída selada" });
    appendDurable(concludedIndex(c.root), JSON.stringify({ campaign_id: c.campaignId, dataset_sha256: sha }));
    return { attemptId, receipt };
  } finally {
    // Numa queda real a trava permaneceria; o teste reproduz isso não liberando a trava.
    if (!crashed && existsSync(lockFile)) unlinkSync(lockFile);
  }
}
