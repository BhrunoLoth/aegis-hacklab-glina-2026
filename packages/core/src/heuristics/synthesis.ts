/**
 * Síntese AEGIS (EP-03): combina as quatro dimensões SEM fundi-las num selo único.
 *   1. Procedência institucional (verify)      2. Integridade/validade/frescor (checks)
 *   3. Indícios de engenharia social (Human Shield)   4. Risco da autorização (Transaction Guard)
 * Produz uma recomendação OK / ALERTA / PERIGO / ABSTEM com justificativas. A política está
 * documentada em docs/human-shield/POLITICA_SINTESE.md e foi ajustada só no conjunto dev.
 * OK nunca significa "seguro": significa que nada verificado contradiz a origem registrada.
 * rules-v1.3: conteúdo autêntico com pedido perigoso (segredo → PERIGO; ambíguo ou pressão para assinar → ALERTA).
 * rules-v1.2: conteúdo autêntico não neutraliza revogação posterior (R31); carteira reconhecida não
 * neutraliza pressão forte no contexto.
 * rules-v1.1: carteiras citadas em mensagens (S3) e alerta para autorização INDETERMINADA com pedido
 * de assinatura (S5). INDETERMINADO continua nunca resultando em OK.
 */
import { analyzeErc20, type TxAnalysis, type TxInput, trustedMetadata } from "../tx/erc20.ts";
import type { Manifest } from "../trust/schema.ts";
import { checkRegistry, type VerificationResult, type VerifyDeps, verify, type WalletUse } from "../trust/verify.ts";
import {
  type Indicator,
  linkIndicators,
  type RegistryContext,
  credentialRequestKind,
  signingRequest,
  textIndicators,
  textWalletIndicators,
  URL_IN_TEXT,
  walletIndicators,
} from "./human-shield.ts";

export type SynthesisOutput = "OK" | "ALERTA" | "PERIGO" | "ABSTEM";

export type AssessInput =
  | { kind: "url"; url: string }
  | { kind: "wallet"; address: string; chainId: number | null; use?: WalletUse; contextText?: string }
  | { kind: "code_message"; code: string; text: string; senderClaim?: string }
  | { kind: "message"; text: string; links?: string[]; senderClaim?: string }
  | { kind: "tx"; tx: TxInput; contextText?: string };

export interface Synthesis {
  output: SynthesisOutput;
  reasons: string[];
  /** Dimensões 1 e 2. */
  verification?: VerificationResult;
  linkVerifications?: VerificationResult[];
  /** Dimensão 3. */
  indicators: Indicator[];
  /** Dimensão 4. */
  tx?: TxAnalysis;
  /** Premissa usada quando a entrada não informa a finalidade da carteira. */
  assumptions: string[];
}

const RANK: Record<SynthesisOutput, number> = { ABSTEM: 0, OK: 1, ALERTA: 2, PERIGO: 3 };
const maxOut = (...o: SynthesisOutput[]) => o.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "ABSTEM" as SynthesisOutput);
const high = (ind: Indicator[]) => ind.filter((i) => i.severity === "alta");
const medium = (ind: Indicator[]) => ind.filter((i) => i.severity === "media");

export function registryContext(manifest: Manifest | null): RegistryContext {
  if (!manifest) return { urls: [], wallets: [] };
  return {
    urls: manifest.entries.flatMap((e) => (e.kind === "url" ? [{ canonical: e.display, status: e.status }] : [])),
    wallets: manifest.entries.flatMap((e) => (e.kind === "wallet" ? [{ address: e.address, chainId: e.chainId, status: e.status }] : [])),
  };
}

async function loadManifest(deps: VerifyDeps): Promise<Manifest | null> {
  try {
    const bytes = await deps.fetchRegistry();
    // Checkpoint descartável: esta leitura só alimenta o contexto; o verify faz o controle real.
    const check = await checkRegistry(bytes, deps.config, { get: () => deps.checkpoints.get(), record: () => {} }, deps.now ?? new Date());
    return check.ok ? check.manifest : null;
  } catch {
    return null;
  }
}

/**
 * rules-v1.2 (R31): piso para conteúdo AUTÊNTICO (comunicado reconhecido). As palavras do emissor
 * já estão autenticadas, então indícios textuais não elevam a saída; mas referências a itens cujo
 * estado ATUAL no registro contradiz a orientação elevam: a revogação autenticada prevalece.
 * - carteira cancelada usada como instrução/autorização (alta) → PERIGO
 * - carteira cancelada sem contexto suficiente (média) → ALERTA
 * - link do texto cancelado no registro → ALERTA
 * Avisos coerentes com o registro (informativos) não elevam.
 */
const AUTH_RISK = "O comunicado corresponde ao registro institucional, mas a ação solicitada apresenta risco.";

function authenticatedFloor(ind: Indicator[], text = ""): { output: SynthesisOutput; reasons: string[] } {
  const cancelled = ind.filter((i) => i.ruleId === "TEC-CARTEIRA-CANCELADA");
  const revokedLink = ind.some((i) => i.ruleId === "TEC-URL-REVOGADA");
  // rules-v1.3 (P2): o pedido perigoso é avaliado à parte da autenticidade; o mais grave prevalece.
  const cred = credentialRequestKind(text);
  const signPressure = ind.some((i) => i.ruleId === "SE-ASS-01") || textIndicators(text).some((i) => i.ruleId === "SE-ASS-01");
  const reasons: string[] = [];
  let output: SynthesisOutput = "ABSTEM";
  if (cancelled.some((i) => i.severity === "alta")) {
    output = maxOut(output, "PERIGO");
    reasons.push("O comunicado é autêntico, mas orienta uma operação com carteira que a empresa CANCELOU depois: a revogação prevalece.");
  } else if (cancelled.length > 0 || revokedLink) {
    output = maxOut(output, "ALERTA");
    reasons.push("O comunicado é autêntico, mas cita item que hoje consta como cancelado no registro: confirme antes de agir.");
  }
  if (cred === "compartilhar") {
    output = maxOut(output, "PERIGO");
    reasons.push(`${AUTH_RISK} Ele pede para revelar ou transmitir um segredo de acesso (senha, código, frase de recuperação ou chave); não informe.`);
  } else if (cred === "ambiguo") {
    output = maxOut(output, "ALERTA");
    reasons.push(`${AUTH_RISK} Há um pedido envolvendo credenciais cujo contexto não está claro; confirme por um canal oficial antes de agir.`);
  }
  if (signPressure) {
    output = maxOut(output, "ALERTA");
    reasons.push(`${AUTH_RISK} Há pressão para assinar uma operação; confira a transação antes de assinar.`);
  }
  return { output, reasons };
}

/** Mapeia o indício textual mais grave para uma saída mínima (nunca rebaixa outras dimensões). */
function shieldFloor(ind: Indicator[]): SynthesisOutput {
  if (high(ind).length > 0) return "PERIGO";
  if (medium(ind).length >= 2) return "ALERTA";
  return "ABSTEM";
}

export async function assess(input: AssessInput, deps: VerifyDeps): Promise<Synthesis> {
  const manifest = await loadManifest(deps);
  const ctx = registryContext(manifest);
  const reasons: string[] = [];
  const assumptions: string[] = [];

  switch (input.kind) {
    case "url": {
      const v = await verify({ kind: "url", value: input.url }, deps);
      const ind = linkIndicators([input.url], ctx).filter((i) => i.ruleId !== "TEC-URL-OFICIAL");
      let output: SynthesisOutput;
      if (v.state === "RECOGNIZED") output = "OK";
      else if (v.state === "UNRECOGNIZED") output = high(ind).length > 0 ? "PERIGO" : "ALERTA";
      else if (v.state === "REVOKED") output = "ALERTA";
      else if (v.state === "INCONCLUSIVE") output = high(ind).length > 0 ? "PERIGO" : ind.length > 0 ? "ALERTA" : "ABSTEM";
      else output = "ALERTA"; // INVALID / STALE: não há confirmação
      reasons.push(`Procedência do link: ${v.state}.`);
      return { output, reasons, verification: v, indicators: ind, assumptions };
    }

    case "wallet": {
      const use = input.use ?? "deposit";
      if (!input.use) assumptions.push("Finalidade não informada: avaliada como envio de aporte (deposit).");
      const v = await verify(
        { kind: "wallet", address: input.address, ...(input.chainId !== null ? { chainId: input.chainId } : {}), use },
        deps,
      );
      const ind = [
        ...(/^0x[0-9a-fA-F]{40}$/.test(input.address) ? walletIndicators(input.address, input.chainId, ctx) : []),
        ...(input.contextText ? textIndicators(input.contextText) : []),
      ];
      let output: SynthesisOutput;
      // rules-v1.2: carteira reconhecida não neutraliza pressão forte no contexto (sem compensação).
      if (v.state === "RECOGNIZED") output = maxOut("OK", input.contextText ? shieldFloor(textIndicators(input.contextText)) : "ABSTEM");
      else if (v.state === "REVOKED") output = "PERIGO";
      else if (v.state === "UNRECOGNIZED") output = high(ind).length > 0 ? "PERIGO" : "ALERTA";
      else if (v.state === "INCONCLUSIVE") output = high(ind).length > 0 ? "PERIGO" : "ABSTEM";
      else output = "ALERTA";
      reasons.push(`Procedência da carteira: ${v.state}.`);
      return { output, reasons, verification: v, indicators: ind, assumptions };
    }

    case "code_message": {
      const v = await verify({ kind: "notice", code: input.code, text: input.text }, deps);
      if (v.state === "INCONCLUSIVE" && /formato/.test(v.reasons.join(" "))) {
        // Código malformado: avalia apenas como mensagem.
        const asMsg = await assess({ kind: "message", text: input.text, ...(input.senderClaim ? { senderClaim: input.senderClaim } : {}) }, deps);
        return { ...asMsg, reasons: ["Código em formato inválido; avaliado como mensagem.", ...asMsg.reasons] };
      }
      const links = input.text.match(URL_IN_TEXT) ?? [];
      const ind = [
        ...textIndicators(input.text),
        ...linkIndicators(links, ctx).filter((i) => i.ruleId !== "TEC-URL-OFICIAL"),
        ...textWalletIndicators(input.text, ctx).filter((i) => i.severity !== "informativa"),
      ];
      // rules-v1.2: informativos entram para o piso de conteúdo autêntico (avisos não elevam).
      const allWallet = textWalletIndicators(input.text, ctx);
      let output: SynthesisOutput;
      if (v.state === "RECOGNIZED") {
        const floor = authenticatedFloor([...ind, ...allWallet], input.text);
        output = maxOut("OK", floor.output);
        reasons.push(...floor.reasons);
      } else if (v.state === "REVOKED") output = high(ind).length > 0 ? "PERIGO" : "ALERTA";
      else if (v.state === "UNRECOGNIZED") output = high(ind).length > 0 ? "PERIGO" : "ALERTA";
      else if (v.state === "INCONCLUSIVE") output = maxOut("ABSTEM", shieldFloor(ind));
      else output = "ALERTA";
      reasons.push(`Procedência do comunicado: ${v.state}${v.notice ? `; mensagem corresponde: ${v.notice.messageMatch}` : ""}.`);
      return { output, reasons, verification: v, indicators: ind, assumptions };
    }

    case "message": {
      const textLinks = input.text.match(URL_IN_TEXT) ?? [];
      const links = [...new Set([...(input.links ?? []), ...textLinks].map((l) => l.replace(/[.,;:]+$/, "")))];
      const byText = await verify({ kind: "notice", text: input.text }, deps);
      if (byText.state === "RECOGNIZED" && byText.notice?.messageMatch === "EQUAL") {
        // rules-v1.2 (R31): texto autêntico não neutraliza o estado atual das referências.
        const refInd = [...textWalletIndicators(input.text, ctx), ...linkIndicators(links, ctx).filter((i) => i.ruleId !== "TEC-URL-OFICIAL")];
        const floor = authenticatedFloor(refInd, input.text);
        return {
          output: maxOut("OK", floor.output),
          reasons: ["Texto idêntico a um comunicado registrado e válido.", ...floor.reasons],
          verification: byText,
          indicators: [...textIndicators(input.text), ...refInd.filter((i) => i.severity !== "informativa")],
          assumptions,
        };
      }
      const linkVerifications = await Promise.all(links.map((l) => verify({ kind: "url", value: l }, deps)));
      const linkInd = linkIndicators(links, ctx);
      const walletInd = textWalletIndicators(input.text, ctx).filter((i) => i.severity !== "informativa");
      const ind = [
        ...textIndicators(input.text, { ...(input.senderClaim ? { senderClaim: input.senderClaim } : {}), senderUnverified: true }),
        ...linkInd.filter((i) => i.ruleId !== "TEC-URL-OFICIAL"),
        ...walletInd,
      ];
      const textOnly = ind.filter((i) => i.category !== "tecnico_link");
      let output: SynthesisOutput;
      if (high(ind).length > 0) output = "PERIGO";
      else if (medium(ind).length >= 2) output = "ALERTA";
      else if (linkInd.some((i) => i.ruleId !== "TEC-URL-OFICIAL")) output = "ALERTA";
      else if (walletInd.length > 0) output = "ALERTA"; // S3: carteira não confirmada pelo registro
      else if (textOnly.length === 1 && links.length === 0) output = "ABSTEM";
      else output = "ABSTEM";
      if (walletInd.length > 0) reasons.push("A mensagem cita carteira que o registro autenticado não confirma.");
      reasons.push(
        links.length > 0
          ? `Links verificados sem visitá-los: ${linkVerifications.map((x) => x.state).join(", ")}.`
          : "Mensagem sem link nem código verificável: a origem não pode ser confirmada.",
      );
      return { output, reasons, verification: byText, linkVerifications, indicators: ind, assumptions };
    }

    case "tx": {
      const tx = analyzeErc20(input.tx, manifest ? trustedMetadata(manifest) : { tokens: [], spenders: [], wallets: [] });
      if (!manifest) tx.reasons.unshift("Registro autenticado indisponível: sem metadados confiáveis.");
      const ind = input.contextText ? textIndicators(input.contextText) : [];
      const txOut: SynthesisOutput =
        tx.risk === "BAIXO" ? "OK" : tx.risk === "ATENCAO" ? "ALERTA" : tx.risk === "PERIGO" ? "PERIGO" : "ABSTEM";
      let output = maxOut(txOut, shieldFloor(ind));
      reasons.push(`Risco da autorização: ${tx.risk}.`);
      // S5: não interpretar a operação + pedido efetivo de assinatura → alerta explícito (não PERIGO).
      if (tx.risk === "INDETERMINADO" && input.contextText && signingRequest(input.contextText)) {
        output = maxOut(output, "ALERTA");
        reasons.push("Há um pedido para assinar/autorizar uma operação que o AEGIS não conseguiu interpretar: não prossiga sem confirmação independente.");
      }
      return { output, reasons, indicators: ind, tx, assumptions };
    }
  }
}
