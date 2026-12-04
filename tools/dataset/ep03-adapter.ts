/**
 * Adaptador do dataset ep03-v1.0 → produto AEGIS.
 * REGRA: usa SOMENTE `input_type` e `input`. Os campos label, label_rationale, expected, tags,
 * scenario, difficulty e origin são gabarito e nunca chegam ao classificador.
 */
import { type AssessInput, assess, type Synthesis, type VerifyDeps } from "@aegis/core";

export interface DatasetCase {
  id: string;
  input_type: "url" | "wallet" | "code_message" | "message" | "erc20_tx";
  input: Record<string, unknown>;
  [gabarito: string]: unknown;
}

/** Extrai apenas o que o produto pode ver. */
export function toAssessInput(c: Pick<DatasetCase, "input_type" | "input">): AssessInput {
  const i = c.input;
  const str = (k: string) => (typeof i[k] === "string" ? (i[k] as string) : undefined);
  switch (c.input_type) {
    case "url":
      return { kind: "url", url: str("url") ?? "" };
    case "wallet": {
      const ctx = str("context_text");
      return {
        kind: "wallet",
        address: str("address") ?? "",
        chainId: typeof i.chainId === "number" ? i.chainId : null,
        ...(ctx ? { contextText: ctx } : {}),
      };
    }
    case "code_message": {
      const sender = str("claimed_sender");
      return { kind: "code_message", code: str("code") ?? "", text: str("message_text") ?? "", ...(sender ? { senderClaim: sender } : {}) };
    }
    case "message": {
      const sender = str("claimed_sender");
      return {
        kind: "message",
        text: str("text") ?? "",
        links: Array.isArray(i.links) ? (i.links.filter((x) => typeof x === "string") as string[]) : [],
        ...(sender ? { senderClaim: sender } : {}),
      };
    }
    case "erc20_tx": {
      const ctx = str("context_text");
      return {
        kind: "tx",
        tx: {
          chainId: typeof i.chainId === "number" ? i.chainId : Number.NaN,
          from: str("from") ?? "",
          to: str("to") ?? "",
          value: str("value") ?? "",
          data: str("data") ?? "",
        },
        ...(ctx ? { contextText: ctx } : {}),
      };
    }
  }
}

const DATASET_CATEGORIES = new Set([
  "urgencia_artificial",
  "autoridade_alegada",
  "isolamento_sigilo",
  "solicitacao_credenciais",
  "mudanca_canal_financeiro",
  "promessa_ganho",
  "pressao_assinar",
]);

/** Saída no vocabulário do dataset (para comparação com o gabarito, fora do classificador). */
export function toDatasetOutput(s: Synthesis, inputType: DatasetCase["input_type"]) {
  const v = s.verification;
  const provenance =
    inputType === "erc20_tx"
      ? "NAO_APLICAVEL"
      : inputType === "message"
        ? v?.state === "RECOGNIZED"
          ? "RECOGNIZED"
          : s.linkVerifications && s.linkVerifications.length > 0
            ? (s.linkVerifications.find((x) => x.state !== "RECOGNIZED")?.state ?? "RECOGNIZED")
            : "INCONCLUSIVE"
        : (v?.state ?? "INCONCLUSIVE");
  const codeLookup =
    inputType !== "code_message"
      ? "NAO_APLICAVEL"
      : v?.state === "REVOKED"
        ? "REVOKED"
        : v?.notice
          ? v.reasons.some((r) => /venceu/.test(r))
            ? "EXPIRED"
            : "FOUND"
          : v?.state === "INCONCLUSIVE"
            ? "MALFORMED"
            : "NOT_FOUND";
  const textMatch =
    inputType !== "code_message" || !v?.notice || v.notice.messageMatch === "NOT_PROVIDED"
      ? "NAO_APLICAVEL"
      : v.notice.messageMatch === "EQUAL"
        ? "EXACT"
        : v.notice.messageMatch === "NORMALIZED_EQUAL" // rules-v1.1 (C1)
          ? "NORMALIZED_EQUAL"
          : "DIVERGENT";
  const riskMap = { BAIXO: "CONFORME", ATENCAO: "ATENCAO", PERIGO: "PERIGO", INDETERMINADO: "INDETERMINADO" } as const;
  return {
    output: s.output,
    provenance,
    code_lookup: codeLookup,
    text_match: textMatch,
    se_indicators: [...new Set(s.indicators.map((i) => i.category).filter((c) => DATASET_CATEGORIES.has(c)))].sort(),
    tx: s.tx
      ? { decoded_function: s.tx.functionName, params: s.tx.params, risk: riskMap[s.tx.risk], summary: s.tx.summary }
      : null,
  };
}

export async function runCase(c: DatasetCase, deps: VerifyDeps) {
  const synthesis = await assess(toAssessInput(c), deps);
  return { synthesis, out: toDatasetOutput(synthesis, c.input_type) };
}
