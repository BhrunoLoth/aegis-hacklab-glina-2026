/**
 * Execução no conjunto de DESENVOLVIMENTO (DEV-01..20). Não é avaliação.
 * Compara a saída do produto com o gabarito apenas para orientar o ajuste das regras.
 * Uso: node tools/dataset/run-dev.ts [--json]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type DatasetCase, runCase } from "./ep03-adapter.ts";
import { buildEp03Env, DATASET_DIR } from "./ep03-env.ts";

export function loadDevCases(): DatasetCase[] {
  return readFileSync(join(DATASET_DIR, "dev", "dev.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l) as DatasetCase);
}

export async function runDev() {
  const env = await buildEp03Env();
  const rows = [];
  for (const c of loadDevCases()) {
    if (!c.id.startsWith("DEV-")) throw new Error(`caso fora do conjunto de desenvolvimento: ${c.id}`);
    const { out, synthesis } = await runCase(c, env.deps());
    const exp = c.expected as {
      output: string;
      acceptable_outputs: string[];
      provenance: string;
      code_lookup: string;
      text_match: string;
      se_indicators: string[];
      tx: { decoded_function: string | null; risk: string } | null;
    };
    rows.push({
      id: c.id,
      label: c.label as string,
      output: out.output,
      expectedOutput: exp.output,
      acceptable: exp.acceptable_outputs.includes(out.output),
      exact: exp.output === out.output,
      provenanceOk: exp.provenance === out.provenance,
      codeLookupOk: exp.code_lookup === out.code_lookup,
      textMatchOk: exp.text_match === out.text_match,
      indicators: out.se_indicators,
      expectedIndicators: [...exp.se_indicators].sort(),
      txOk: exp.tx === null ? out.tx === null : out.tx?.decoded_function === exp.tx.decoded_function && out.tx?.risk === exp.tx.risk,
      txSummary: out.tx?.summary,
      out,
      reasons: synthesis.reasons,
    });
  }
  return rows;
}

if (process.argv[1]?.endsWith("run-dev.ts")) {
  const rows = await runDev();
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    for (const r of rows) {
      const ind = JSON.stringify(r.indicators) === JSON.stringify(r.expectedIndicators) ? "=" : `${JSON.stringify(r.indicators)} vs ${JSON.stringify(r.expectedIndicators)}`;
      console.log(
        `${r.acceptable ? "OK " : "XX "} ${r.id} ${r.label.padEnd(9)} saída=${r.output.padEnd(6)} gabarito=${r.expectedOutput.padEnd(6)} prov=${r.provenanceOk ? "=" : r.out.provenance} code=${r.codeLookupOk ? "=" : r.out.code_lookup} text=${r.textMatchOk ? "=" : r.out.text_match} tx=${r.txOk ? "=" : JSON.stringify(r.out.tx?.risk)} ind=${ind}`,
      );
    }
    console.log(`aceitáveis: ${rows.filter((r) => r.acceptable).length}/${rows.length}; exatos: ${rows.filter((r) => r.exact).length}/${rows.length}`);
  }
}
