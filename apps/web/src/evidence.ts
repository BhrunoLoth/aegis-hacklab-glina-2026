/**
 * Resumo das evidências versionadas, gerado no BUILD (apps/web/build.ts → dist/evidence/banca.json).
 * Nenhuma métrica é digitada na interface: tudo vem deste arquivo.
 */
import { useEffect, useState } from "react";

export interface Prop {
  k: number;
  n: number;
  value: number | null;
  wilson95: [number, number] | null;
}
export interface EvidenceRow {
  check: string;
  status: string;
  detail: string;
}
export interface EvidenceSummary {
  generatedFrom: string;
  evaluation: {
    rules: string;
    protocol: string;
    timestamp: string;
    evalFileSha256: string;
    n: number;
    confusionMatrix: Record<string, Record<string, number>>;
    sensitivityGlobal: Prop;
    falseReassurance: Prop;
    legitimateAlertsInadequate: Prop;
    acceptableAccuracy: Prop;
    exactAccuracy: Prop;
    seRecall: Prop;
    limitations: string[];
  };
  lab: { scenario: string; commit: string; checks: number; pass: number; timestamp: string; rows: EvidenceRow[] };
  incident: { scenario: string; commit: string; timestamp: string; steps: EvidenceRow[]; limitations: string[] };
  rulesV11: { tests: string[]; mutants: string; commit: string; testsCommit: string; testsRun: string; testsPassed: string; testsTimestamp: string; historicalTests: string };
  matrix: Array<{ id: string; title: string; priority: string; status: string }>;
  /** Execução EVM LOCAL registrada (EP-04): não é execução ao vivo. */
  evm?: {
    label: string;
    commit: string;
    timestamp: string;
    engine: string;
    compiler: string;
    runtimeMatchesArtifact: boolean;
    cases: Array<{ id: string; title: string; status: string; gasUsed: string; agrees: boolean }>;
    summary: { cases: number; agreements: number; divergences: string[]; allRestored?: boolean; externalRequests?: number };
    limitations: string[];
  };
  /** Publicação na Sepolia (rede de teste) e atestação somente leitura. */
  sepolia?: {
    label: string;
    registry: string | null;
    token: string | null;
    anchored: { registryVersion: number; manifestHash: string };
    operations: Array<{ id: string; txHash: string; blockNumber: string }>;
    freshness: { freshness: string; observed?: { block: string; currentVersion: number; providers: string[] } };
    attestation: { timestamp: string; rows: EvidenceRow[]; limitations: string[] };
  };
  /** Homologação em navegador real (Playwright/Chromium local). */
  browser?: { scenario: string; commit: string; timestamp: string; total: number; pass: number; failed: number; skipped: number };
}

export const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;
export const showProp = (p: Prop) =>
  p.value === null || !p.wilson95 ? `${p.k}/${p.n} (não aplicável)` : `${p.k}/${p.n} = ${pct(p.value)} [IC 95%: ${pct(p.wilson95[0])}–${pct(p.wilson95[1])}]`;
export const fmtDate = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

let cache: Promise<EvidenceSummary> | null = null;

export function useEvidence(): { data: EvidenceSummary | null; error: boolean } {
  const [data, setData] = useState<EvidenceSummary | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    cache ??= fetch("./evidence/banca.json", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<EvidenceSummary>) : Promise.reject(new Error(String(r.status)))));
    cache
      .then((j) => alive && setData(j))
      .catch(() => {
        cache = null;
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}
