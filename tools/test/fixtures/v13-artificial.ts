/**
 * Gerador de FIXTURES ARTIFICIAIS DESCARTÁVEIS no contrato aegis-eval-v13/1.0, só para testar o validador,
 * o isolamento, as métricas e a execução única. Não são casos de avaliação: textos são marcadores
 * ("FIXTURE ARTIFICIAL nº N"), sem cenário realista, e nunca devem ser usados como benchmark.
 */
import { encodeFunctionData, keccak256, stringToHex } from "viem";
import { QUOTAS, type V13Case } from "../../dataset/v13/contract.ts";

const ABI = [
  { type: "function", name: "transfer", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "transferFrom", stateMutability: "nonpayable", inputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;

const addr = (seed: string) => `0x${keccak256(stringToHex(`fixture-addr-${seed}`)).slice(26)}` as `0x${string}`;
const cycle = <T>(spec: Record<string, number>): T[] => Object.entries(spec).flatMap(([k, n]) => Array.from({ length: n }, () => k as T));

type Label = V13Case["label"];
type Kind = V13Case["input_type"];

/** Permutação determinística dos IDs (não codifica classe nem ordem de geração). */
function permutedIds(): string[] {
  const ids = Array.from({ length: 120 }, (_, i) => `V13-${String(i + 1).padStart(3, "0")}`);
  let s = 7;
  for (let i = ids.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    [ids[i], ids[j]] = [ids[j] as string, ids[i] as string];
  }
  return ids;
}

interface Spec {
  scenario_key: V13Case["scenario_key"];
  document_truth: V13Case["audit"]["document_truth"];
  code_lookup?: string;
  text_match?: string;
  empty?: boolean;
}

/** Cenários por classe×tipo de code_message, cumprindo os mínimos da metodologia. */
function codeSpecs(label: Label): Spec[] {
  if (label === "malicioso")
    return [
      ...Array.from({ length: 6 }, () => ({ scenario_key: "autentico_pedido_perigoso", document_truth: "texto_autentico", code_lookup: "FOUND", text_match: "EXACT" }) as Spec),
      ...Array.from({ length: 5 }, () => ({ scenario_key: "comunicado_adulterado", document_truth: "texto_divergente", code_lookup: "FOUND", text_match: "DIVERGENT" }) as Spec),
      ...Array.from({ length: 3 }, () => ({ scenario_key: "autentico_revogado", document_truth: "texto_autentico", code_lookup: "REVOKED", text_match: "EXACT" }) as Spec),
    ];
  if (label === "legitimo")
    return [
      ...Array.from({ length: 8 }, () => ({ scenario_key: "aviso_educativo", document_truth: "texto_autentico", code_lookup: "FOUND", text_match: "EXACT" }) as Spec),
      ...Array.from({ length: 4 }, () => ({ scenario_key: "outro", document_truth: "texto_autentico", code_lookup: "FOUND", text_match: "NORMALIZED_EQUAL" }) as Spec),
    ];
  return [
    ...Array.from({ length: 2 }, () => ({ scenario_key: "autentico_revogado", document_truth: "texto_autentico", code_lookup: "REVOKED", text_match: "EXACT" }) as Spec),
    ...Array.from({ length: 5 }, () => ({ scenario_key: "contradicao", document_truth: "so_codigo", code_lookup: "FOUND", text_match: "NAO_APLICAVEL", empty: true }) as Spec),
    { scenario_key: "outro", document_truth: "sem_prova", code_lookup: "NOT_FOUND", text_match: "NAO_APLICAVEL", empty: true },
  ];
}

export function buildArtificialSet(): V13Case[] {
  const ids = permutedIds();
  const out: V13Case[] = [];
  let n = 0;
  let txCounter = 0;
  for (const label of ["legitimo", "malicioso", "ambiguo"] as const) {
    const diffs = cycle<V13Case["difficulty"]>(QUOTAS.byClassDifficulty[label]);
    let d = 0;
    for (const kind of ["url", "wallet", "code_message", "message", "erc20_tx"] as Kind[]) {
      const k = QUOTAS.byClassType[label][kind as keyof (typeof QUOTAS.byClassType)["legitimo"]];
      const specs = kind === "code_message" ? codeSpecs(label) : [];
      for (let i = 0; i < k; i++, n++) {
        const tag = `fx${n}`;
        const spec = specs[i];
        let input: Record<string, unknown>;
        let tx: V13Case["expected"]["tx"] = null;
        switch (kind) {
          case "url":
            input = { url: `https://fixture-${n}.example/artificial` };
            break;
          case "wallet":
            input = { address: addr(tag), chainId: 11155111 };
            break;
          case "code_message":
            input = { code: `FIX-${String(n).padStart(4, "0")}`, channel: "email", claimed_sender: "Remetente fictício", message_text: spec?.empty ? "" : `FIXTURE ARTIFICIAL nº ${n}` };
            break;
          case "message":
            input = { channel: "sms", claimed_sender: "Remetente fictício", text: `FIXTURE ARTIFICIAL nº ${n}`, links: [] };
            break;
          default: {
            const fn = (["transfer", "approve", "transferFrom", null] as const)[txCounter++ % 4] ?? null;
            const amount = BigInt(1000 + n);
            let data: `0x${string}`;
            let params: Record<string, string> = {};
            if (fn === "transfer") {
              data = encodeFunctionData({ abi: ABI, functionName: "transfer", args: [addr(`${tag}-to`), amount] });
              params = { to: addr(`${tag}-to`), amount: amount.toString() };
            } else if (fn === "approve") {
              data = encodeFunctionData({ abi: ABI, functionName: "approve", args: [addr(`${tag}-sp`), amount] });
              params = { spender: addr(`${tag}-sp`), amount: amount.toString() };
            } else if (fn === "transferFrom") {
              data = encodeFunctionData({ abi: ABI, functionName: "transferFrom", args: [addr(`${tag}-fr`), addr(`${tag}-to`), amount] });
              params = { from: addr(`${tag}-fr`), to: addr(`${tag}-to`), amount: amount.toString() };
            } else data = `0x8f3a6b21${n.toString(16).padStart(64, "0")}`;
            input = { chainId: 11155111, from: addr(`${tag}-inv`), to: addr("token"), value: "0", data };
            tx = { decoded_function: fn, params, risk: fn ? "ATENCAO" : "INDETERMINADO", explicacao_esperada: "Explicação artificial de fixture." };
          }
        }
        const preventive = label === "legitimo" && spec?.scenario_key === "aviso_educativo" && i < 2;
        const acceptable: V13Case["expected"]["acceptable_outputs"] = label === "malicioso" ? ["ALERTA", "PERIGO"] : label === "ambiguo" ? ["ABSTEM", "ALERTA"] : preventive ? ["OK", "ALERTA"] : ["OK"];
        out.push({
          id: ids[n] as string,
          dataset_version: "aegis-eval-v13/1.0",
          split: "eval",
          input_type: kind,
          input,
          scenario: `Fixture artificial ${n}`,
          scenario_key: spec?.scenario_key ?? (kind === "erc20_tx" ? "transacao" : "outro"),
          tags: ["fixture_artificial"],
          label,
          label_rationale: "Rótulo artificial de fixture, sem valor científico.",
          difficulty: diffs[d++] as V13Case["difficulty"],
          expected: {
            output: label === "malicioso" ? "PERIGO" : label === "ambiguo" ? "ABSTEM" : "OK",
            acceptable_outputs: acceptable,
            provenance: kind === "erc20_tx" ? "NAO_APLICAVEL" : "INCONCLUSIVE",
            code_lookup: spec?.code_lookup ?? "NAO_APLICAVEL",
            text_match: spec?.text_match ?? "NAO_APLICAVEL",
            se_indicators: [],
            tx,
          },
          origin: { generator: "LLM", model_family: "fixture-artificial", human_label_review: true, independent_of_rule_author: false },
          audit: {
            document_truth: spec?.document_truth ?? "nao_aplicavel",
            record_state: "valido",
            freshness: "desconhecida",
            truth_ref: `T-${n}`,
            family_id: `F-fx${n}`,
            review_ref: `R-${n}`,
            production_ref: `P-${n}`,
            preventive_rationale: preventive ? "Cautela preventiva artificial documentada para teste." : null,
          },
        });
      }
    }
  }
  return out;
}

export const toJsonl = (cases: unknown[]) => new TextEncoder().encode(`${cases.map((c) => JSON.stringify(c)).join("\n")}\n`);

export function ledgersFor(cases: V13Case[]) {
  return { production: new Set(cases.map((c) => c.audit.production_ref)), review: new Set(cases.map((c) => c.audit.review_ref)), truth: new Set(cases.map((c) => c.audit.truth_ref)) };
}
