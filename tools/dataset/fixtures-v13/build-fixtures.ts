/**
 * Gera as FIXTURES ARTIFICIAIS do executor v13 (schema "fixture-artificial/1").
 * Origem: os 20 casos públicos de DESENVOLVIMENTO (ep03-v1.0/dev), reidentificados como FIX-nn, com
 * estrato de cenário atribuído, mais um aviso educativo escrito para exercitar o estrato. Não contém nenhum
 * caso de avaliação (nem do conjunto reservado original, nem do novo). Servem só para testar o pipeline:
 * qualquer número produzido com elas NÃO é métrica.
 * Uso: node tools/dataset/fixtures-v13/build-fixtures.ts
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "../../lib/atomic.ts";
import { REPO_ROOT } from "../../lib/repo.ts";

const dev = readFileSync(join(REPO_ROOT, "datasets", "ep03-v1.0", "dev", "dev.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l) as Record<string, unknown> & { id: string; input_type: string; label: string });

const scenarioKey = (c: (typeof dev)[number]) => {
  if (c.input_type === "erc20_tx") return "transacao";
  if (c.input_type === "code_message" && c.label === "malicioso") return "comunicado_adulterado";
  return "outro";
};

const fixtures: Record<string, unknown>[] = dev.map((c, i) => ({
  ...c,
  id: `FIX-${String(i + 1).padStart(2, "0")}`,
  split: "fixture",
  dataset_version: "fixture-artificial",
  scenario_key: scenarioKey(c),
}));

fixtures.push({
  id: "FIX-21",
  split: "fixture",
  dataset_version: "fixture-artificial",
  input_type: "message",
  input: {
    channel: "email",
    claimed_sender: "Aurora Investimentos",
    text: "Lembrete de segurança: a Aurora nunca pede senha, código de verificação ou frase-semente. Em caso de dúvida, use apenas os canais oficiais.",
    links: [],
  },
  scenario: "Aviso educativo artificial, sem pedido de ação.",
  tags: ["aviso_educativo", "fixture"],
  label: "legitimo",
  label_rationale: "Fixture artificial: texto educativo que menciona credenciais apenas para negar o pedido.",
  expected: { output: "OK", acceptable_outputs: ["OK", "ABSTEM"], provenance: "INCONCLUSIVE", code_lookup: "NAO_APLICAVEL", text_match: "NAO_APLICAVEL", se_indicators: [], tx: null },
  difficulty: "media",
  origin: { generator: "LLM", model_family: "Claude (Anthropic)", human_label_review: false, independent_of_rule_author: false },
  scenario_key: "aviso_educativo",
});

writeFileAtomic(join(REPO_ROOT, "tools", "dataset", "fixtures-v13", "artificial.jsonl"), `${fixtures.map((f) => JSON.stringify(f)).join("\n")}\n`);
console.log(`${fixtures.length} fixtures artificiais gravadas`);
