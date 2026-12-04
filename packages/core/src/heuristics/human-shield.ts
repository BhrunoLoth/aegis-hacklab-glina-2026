/**
 * Human Shield (D11): regras DETERMINÍSTICAS, locais e explicáveis para indícios de
 * engenharia social em texto e para sinais técnicos conservadores em links e carteiras.
 * - Não visita URLs, não armazena mensagens, não usa IA nem serviços externos.
 * - Presença de indícios NÃO prova fraude; ausência de indícios NÃO prova segurança.
 * - Normalização usada SÓ para casar padrões: minúsculas e remoção de acentos (NFD).
 *   (A verificação de autenticidade de texto continua usando a normalização estrita do trust.)
 * Regras ajustadas exclusivamente com o conjunto de desenvolvimento ep03-v1.0 (DEV-01..20).
 * rules-v1.3 (EP-03.3): papel da carteira por CLÁUSULA e por entidade (negação de A não neutraliza
 *   instrução para B; aviso e instrução na mesma cláusula = contraditório) e tipo do pedido de credencial.
 * rules-v1.2 (EP-03.2): papel da carteira cancelada no texto (instrução × autorização × aviso × menção).
 * rules-v1.1 (EP-03.1): pedidos de OTP/código por SMS/frase de recuperação (S4), descrição de golpe
 * de terceiros em avisos educativos (C3), carteiras citadas em texto (S3) e pedido de assinatura (S5),
 * generalizados a partir das CLASSES de falha da avaliação, sem regras para casos específicos.
 * Catálogo e limitações: docs/human-shield/REGRAS.md.
 */
import { normalizeUrl } from "../trust/url.ts";
import { ADDRESS_RE, isLookalikeAddress } from "../tx/lookalike.ts";

export type ShieldCategory =
  | "urgencia_artificial"
  | "autoridade_alegada"
  | "escassez_exclusividade"
  | "isolamento_sigilo"
  | "solicitacao_credenciais"
  | "mudanca_canal_financeiro"
  | "promessa_ganho"
  | "pressao_assinar"
  | "tecnico_link"
  | "tecnico_carteira";

export type Severity = "alta" | "media" | "informativa";

export interface Indicator {
  ruleId: string;
  category: ShieldCategory;
  severity: Severity;
  evidence: string;
  explanation: string;
  limitation: string;
  guidance: string;
}

interface TextRule {
  id: string;
  category: Exclude<ShieldCategory, "tecnico_link" | "tecnico_carteira">;
  severity: Severity;
  pattern: RegExp;
  /** Exige verbo de pedido/ação na mesma frase. */
  needsRequestVerb?: boolean;
  /** Suprime quando a frase é um aviso de segurança/negação ("nunca pedimos", "não assine"). */
  negatable?: boolean;
  explanation: string;
  limitation: string;
  guidance: string;
}

/** Remove acentos e passa para minúsculas, preservando o comprimento por caractere-base. */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const REQUEST_VERB =
  /\b(informe|informar|informa|envie|enviar|confirme|confirmar|digite|digitar|responda|compartilhe|passe|passar|forneca|fornecer|valide|validar|insira|preencha|clique|acesse|diga|dizer|dite|ditar|leia|ler|repita|repasse|mande|me (fala|fale|passa)|preciso (que|do|da|de)|precisamos (que|do|da|de)|necessario (que )?(informar|confirmar))\b/;
const NEGATION =
  /\b(nunca|jamais|ninguem|nao (pede|pedimos|pedira|solicita|solicitamos|solicitara|envia|enviamos|assine|assina|compartilhe|informe|passe|forneca|envie|digite|diga|repasse|clique|responda))\b|\bnao ha\b/;
/**
 * C3: frase que DESCREVE golpe praticado por terceiros ("mensagens falsas pedindo assinatura"),
 * típica de comunicado educativo. Exige um termo de falsidade/golpe E um verbo de pedido na
 * terceira pessoa/gerúndio; pedido direto ("confirme sua senha") não é suprimido por isso.
 */
const THIRD_PARTY_SCAM =
  /\b(falsa|falsas|falso|falsos|golpe|golpes|golpista|golpistas|fraude|fraudes|fraudulent[ao]s?|criminosos?|impostor(es)?)\b.*\b(pedindo|pedem|solicitando|solicitam|oferecendo|oferecem|prometendo|prometem|exigindo|exigem|que pedem|que solicitam)\b/;

export const TEXT_RULES: TextRule[] = [
  {
    id: "SE-URG-01",
    category: "urgencia_artificial",
    severity: "media",
    pattern:
      // "a partir de hoje" é referência de data, não pressão: só conta "hoje" ligado a prazo.
      /\b((termina|encerra|expira|vence|acaba|ate) hoje|hoje,? (as|ate) \d|urgente|urgencia|imediatamente|agora mesmo|em \d+ (horas?|minutos?)|nos proximos \d+ (minutos?|horas?|dias?)|prazo (de [a-z]+ )?(termina|encerra|expira|acaba)|ultimas? (horas?|chance)|sera (bloquead[oa]|suspens[oa]|cancelad[oa]|encerrad[oa])|bloquead[oa]|evitar o bloqueio)\b/,
    explanation: "Há pressão de tempo (prazo curto, ameaça de bloqueio ou pedido imediato).",
    limitation: "Comunicados legítimos também têm prazos; urgência sozinha não indica golpe.",
    guidance: "Não aja no impulso: confira o comunicado no verificador ou no canal oficial antes do prazo.",
  },
  {
    id: "SE-AUT-02",
    category: "autoridade_alegada",
    severity: "media",
    pattern: /\b(aqui e da|conforme combinado|diretoria|departamento de|central de seguranca|equipe de seguranca|setor de seguranca|seu gerente|gerente de conta)\b/,
    explanation: "O texto invoca uma autoridade ou relacionamento que não pode ser confirmado pela mensagem.",
    limitation: "Mensagens legítimas também citam áreas da empresa; o indício é a alegação sem prova.",
    guidance: "Confirme a identidade por um canal que você já conhece, não pelo contato informado na mensagem.",
  },
  {
    id: "SE-ESC-01",
    category: "escassez_exclusividade",
    severity: "media",
    pattern: /\b(exclusiv[ao]s?|foi selecionad[oa]|vagas limitadas|condicao especial|oportunidade unica|somente (hoje|esta semana)|desta semana)\b/,
    explanation: "O texto sugere oportunidade exclusiva ou escassa.",
    limitation: "Ofertas legítimas podem ter prazo; o indício é a pressão por exclusividade.",
    guidance: "Ofertas reais aparecem nos canais oficiais e podem ser conferidas com calma.",
  },
  {
    id: "SE-SIG-01",
    category: "isolamento_sigilo",
    severity: "media",
    pattern: /\b(sigilo|em segredo|confidencial|nao (comente|conte|compartilhe|fale) (com|para)|so entre nos|discricao)\b/,
    explanation: "Pede sigilo ou isolamento, o que dificulta você consultar outras pessoas ou a empresa.",
    limitation: "Comunicações internas podem ser confidenciais, mas empresas não pedem sigilo a clientes sobre pagamentos.",
    guidance: "Desconfie de pedidos de segredo envolvendo dinheiro; fale com a empresa por um canal oficial.",
  },
  {
    id: "SE-CRED-01",
    category: "solicitacao_credenciais",
    severity: "alta",
    pattern:
      /\b(senhas?|codigo de (verificacao|seguranca|acesso|autenticacao|confirmacao)|codigos? (de )?(\d+|quatro|seis|oito) digitos|codigo (que|enviado|recebido|do sms|por sms|via sms)|codigo (que )?(chegou|voce recebeu|acabou de chegar)|otp|2fa|token|frases?[- ](semente|de recuperacao|secreta)|palavras (de recuperacao|secretas)|chave (privada|de recuperacao)|seed phrase|pin|codigo recebido|12 palavras|24 palavras)\b/,
    needsRequestVerb: true,
    negatable: true,
    explanation: "Pede senha, código de verificação/SMS (OTP), token, frase de recuperação ou chave privada.",
    limitation: "Avisos de segurança citam esses termos para dizer que não são pedidos; frases de negação são ignoradas.",
    guidance: "Nunca informe senha, código, token ou frase-semente. Empresas legítimas não pedem esses dados por mensagem.",
  },
  {
    id: "SE-FIN-01",
    category: "mudanca_canal_financeiro",
    severity: "alta",
    pattern:
      /\b(nova carteira|atualizamos a carteira|carteira (nova|atualizada)|use o endereco abaixo|passam a ser recebidos|conta informada|gestora parceira|transferencia para a conta|novos dados bancarios|dados bancarios atualizados|mudanca da carteira)\b/,
    explanation: "Informa mudança de conta, carteira ou destinatário para pagamentos.",
    limitation: "Mudanças legítimas existem; elas devem constar no registro autenticado da empresa.",
    guidance: "Antes de pagar, confira a nova carteira ou conta no verificador e confirme por canal oficial.",
  },
  {
    id: "SE-GAN-01",
    category: "promessa_ganho",
    severity: "media",
    pattern: /\b(rendimento (adicional )?garantido|retorno garantido|lucro garantido|\d+([.,]\d+)?% ao mes|bonus|liberar (seu )?credito|credito (liberado|extra)|premio|ganhe)\b/,
    negatable: true,
    explanation: "Promete ganho, bônus ou rendimento garantido.",
    limitation: "Comunicados legítimos podem citar campanhas; promessas de ganho garantido são o sinal mais forte.",
    guidance: "Rendimento garantido e bônus inesperados são iscas comuns; confira no canal oficial.",
  },
  {
    id: "SE-ASS-01",
    category: "pressao_assinar",
    severity: "alta",
    pattern: /\b(assine|assinar a transacao|assinatura da transacao|conecte (sua )?carteira|aprove a transacao|assinatura de carteira)\b/,
    negatable: true,
    explanation: "Pressiona para assinar uma transação ou conectar a carteira.",
    limitation: "Operações legítimas exigem assinatura, mas não sob pressão vinda de mensagem.",
    guidance: "Não assine por pedido de mensagem. Confira a transação no Transaction Guard e na plataforma oficial.",
  },
];

const SENTENCE = /[^.!?\n]+[.!?\n]?/g;

/** Indícios textuais. `senderClaim` é o remetente alegado (entrada do usuário, não autenticada). */
export function textIndicators(text: string, opts: { senderClaim?: string; senderUnverified?: boolean } = {}): Indicator[] {
  const out: Indicator[] = [];
  const sentences = (fold(text).match(SENTENCE) ?? []).map((s) => s.trim()).filter(Boolean);
  for (const rule of TEXT_RULES) {
    for (const s of sentences) {
      const m = rule.pattern.exec(s);
      if (!m) continue;
      if (rule.needsRequestVerb && !REQUEST_VERB.test(s)) continue;
      if (rule.negatable && (NEGATION.test(s) || THIRD_PARTY_SCAM.test(s))) continue;
      out.push({
        ruleId: rule.id,
        category: rule.category,
        severity: rule.severity,
        evidence: `“…${m[0]}…”`,
        explanation: rule.explanation,
        limitation: rule.limitation,
        guidance: rule.guidance,
      });
      break;
    }
  }
  // Remetente alegado (institucional ou de cargo) sem autenticação disponível.
  if (opts.senderUnverified && opts.senderClaim) {
    const sc = fold(opts.senderClaim);
    if (/\b(aurora|seguranca|diretoria|gerente|relacionamento|central|suporte|banco|atendimento)\b/.test(sc) && !out.some((i) => i.category === "autoridade_alegada")) {
      out.push({
        ruleId: "SE-AUT-01",
        category: "autoridade_alegada",
        severity: "media",
        evidence: `remetente alegado: “${opts.senderClaim.slice(0, 60)}”`,
        explanation: "A mensagem se apresenta em nome da empresa ou de um cargo, mas isso não foi confirmado pelo registro.",
        limitation: "O nome do remetente é facilmente falsificável; ele não indica, sozinho, nem fraude nem legitimidade.",
        guidance: "Confirme a origem pelo verificador (código do comunicado) ou por um canal oficial conhecido.",
      });
    }
  }
  return out;
}

const HOMOGLYPHS: Array<[RegExp, string]> = [
  [/rn/g, "m"],
  [/vv/g, "w"],
  [/0/g, "o"],
  [/1/g, "l"],
];

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0] as number;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j] as number;
      dp[j] = Math.min((dp[j] as number) + 1, (dp[j - 1] as number) + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length] as number;
}

export interface RegistryContext {
  urls: Array<{ canonical: string; status: "ACTIVE" | "REVOKED" }>;
  wallets: Array<{ address: string; chainId: number; status: "ACTIVE" | "REVOKED" }>;
}

/** Marca: primeiro termo (≥ 4 letras) do rótulo registrável de cada host registrado. */
function brandTokens(ctx: RegistryContext): string[] {
  const set = new Set<string>();
  for (const u of ctx.urls) {
    const labels = new URL(u.canonical).hostname.split(".");
    const registrable = labels[labels.length - 2] ?? "";
    const first = registrable.split("-")[0] ?? "";
    if (first.length >= 4) set.add(first);
  }
  return [...set];
}

export const URL_IN_TEXT = /\bhttps?:\/\/[^\s<>"')]+/gi;

/** Sinais técnicos conservadores de links (sem visitar nenhum endereço). */
export function linkIndicators(links: string[], ctx: RegistryContext): Indicator[] {
  const out: Indicator[] = [];
  const regHosts = [...new Set(ctx.urls.map((u) => new URL(u.canonical).hostname))];
  const brands = brandTokens(ctx);
  const seen = new Set<string>();
  for (const raw of links) {
    const link = raw.replace(/[.,;:]+$/, "");
    if (seen.has(link)) continue;
    seen.add(link);
    const n = normalizeUrl(link);
    const push = (ruleId: string, severity: Severity, explanation: string, limitation: string, guidance: string) =>
      out.push({ ruleId, category: "tecnico_link", severity, evidence: link.slice(0, 120), explanation, limitation, guidance });
    if (!n.ok) {
      push(
        "TEC-URL-INSEGURA",
        n.reason === "CREDENCIAIS_EMBUTIDAS" ? "alta" : "media",
        `Link em formato inseguro ou ambíguo (${n.reason}).`,
        "Alguns links legítimos antigos usam http; o formato sozinho não prova golpe.",
        "Não abra o link; procure o endereço oficial no verificador.",
      );
      continue;
    }
    const reg = ctx.urls.find((u) => u.canonical === n.canonical);
    if (reg?.status === "ACTIVE") {
      push("TEC-URL-OFICIAL", "informativa", "Link idêntico a um endereço registrado e ativo.", "Um link oficial dentro de uma mensagem não autentica o restante do texto.", "Mesmo assim, confira o pedido da mensagem no canal oficial.");
      continue;
    }
    if (reg?.status === "REVOKED") {
      push("TEC-URL-REVOGADA", "alta", "Link registrado, mas CANCELADO pela empresa.", "—", "Não use este link.");
      continue;
    }
    const host = n.host;
    if (regHosts.includes(host)) {
      push("TEC-URL-NAO-REGISTRADA", "media", "Domínio oficial, mas este caminho exato não consta no registro.", "Páginas novas podem ainda não ter sido registradas.", "Navegue a partir do endereço oficial registrado, não pelo link recebido.");
      continue;
    }
    const sub = regHosts.find((r) => host.startsWith(`${r}.`));
    if (sub) {
      push("TEC-URL-SUBDOMINIO-ENGANOSO", "alta", `O domínio oficial (${sub}) aparece como subdomínio de OUTRO domínio.`, "—", "Este link leva a outro site; não informe dados.");
      continue;
    }
    const folded = HOMOGLYPHS.reduce((s, [re, rep]) => s.replace(re, rep), host);
    const similar = regHosts.find((r) => r !== host && (levenshtein(host, r) <= 2 || folded === r));
    if (similar) {
      push("TEC-URL-SEMELHANTE", "alta", `Domínio parecido com o oficial (${similar}), mas diferente.`, "Domínios distintos podem coincidir por acaso; aqui a semelhança é alta.", "Não abra; use o endereço oficial registrado.");
      continue;
    }
    const brand = brands.find((b) => host.includes(b));
    if (brand) {
      push("TEC-URL-MARCA-NAO-REGISTRADA", "media", `O link usa o nome “${brand}” em um domínio que não consta no registro.`, "Outras empresas podem ter nomes parecidos.", "Confira o endereço no verificador antes de abrir.");
      continue;
    }
    push("TEC-URL-DESCONHECIDA", "media", "Link para um domínio que não consta no registro da empresa.", "Pode ser um site legítimo de terceiros; o AEGIS não visita o link.", "Não informe dados nem pague a partir deste link.");
  }
  return out;
}

/** Sinais técnicos de carteira: envenenamento de endereço e rede divergente. */
export function walletIndicators(address: string, chainId: number | null | undefined, ctx: RegistryContext): Indicator[] {
  const a = address.toLowerCase();
  const out: Indicator[] = [];
  for (const w of ctx.wallets) {
    const r = w.address.toLowerCase();
    if (r === a && w.chainId !== chainId) {
      out.push({
        ruleId: "TEC-CARTEIRA-REDE",
        category: "tecnico_carteira",
        severity: "media",
        evidence: `${address} na rede ${chainId ?? "não informada"}`,
        explanation: `O endereço está registrado, mas em outra rede (chainId ${w.chainId}).`,
        limitation: "O mesmo endereço pode existir em várias redes com donos e efeitos diferentes.",
        guidance: "Envie somente na rede registrada; confirme a rede com a empresa.",
      });
    } else if (isLookalikeAddress(address, w.address)) {
      out.push({
        ruleId: "TEC-CARTEIRA-SEMELHANTE",
        category: "tecnico_carteira",
        severity: "alta",
        evidence: `${address} × registrada ${w.address}`,
        explanation: "Começo e fim iguais aos de uma carteira oficial, mas o meio é diferente: padrão de envenenamento de endereço.",
        limitation: "Coincidências são raras, mas possíveis.",
        guidance: "Compare o endereço inteiro com o do verificador. Não copie endereços do histórico ou de mensagens.",
      });
    }
  }
  return out;
}

// ───────────────────────────── rules-v1.1 ─────────────────────────────

const SIGN_REQUEST = /\b(assine|assinar|aprove|aprovar|autorize|autorizar|confirme|confirmar|conecte|conectar|permita|permitir)\b/;

/**
 * S5: o texto contém um pedido EFETIVO de assinatura/autorização (não negado e não descrição de
 * golpe de terceiros). Usado só para impedir que uma transação INDETERMINADA fique sem alerta.
 */
export function signingRequest(text: string): boolean {
  const sentences = (fold(text).match(SENTENCE) ?? []).map((x) => x.trim()).filter(Boolean);
  return sentences.some((x) => SIGN_REQUEST.test(x) && !NEGATION.test(x) && !THIRD_PARTY_SCAM.test(x));
}

const ADDRESS_IN_TEXT = /\b0x[0-9a-fA-F]{40}\b/g;
const CHAIN_NAMES: Array<[RegExp, number]> = [
  [/\bsepolia\b/, 11155111],
  [/\bholesky\b/, 17000],
  [/\bpolygon\b/, 137],
  [/\b(ethereum (mainnet|rede principal)|mainnet)\b/, 1],
];

/** Endereços EVM citados no texto (únicos, na forma em que aparecem). */
export function addressesInText(text: string): string[] {
  const seen = new Map<string, string>();
  for (const m of text.match(ADDRESS_IN_TEXT) ?? []) if (ADDRESS_RE.test(m) && !seen.has(m.toLowerCase())) seen.set(m.toLowerCase(), m);
  return [...seen.values()];
}

/** Rede citada explicitamente no texto (chainId ou nome). Ambígua ou ausente → null (não presume). */
export function chainIdInText(text: string): number | null {
  const t = fold(text);
  const found = new Set<number>();
  for (const m of t.matchAll(/\bchain ?id\s*:?\s*(\d{1,10})\b/g)) found.add(Number(m[1]));
  for (const [re, id] of CHAIN_NAMES) if (re.test(t)) found.add(id);
  return found.size === 1 ? ([...found][0] as number) : null;
}

/**
 * S3: confere carteiras citadas numa mensagem contra o registro autenticado.
 * Sem rede identificada, não presume rede: só afirma o que vale para todas (ausência total do
 * registro, semelhança visual, registro em rede específica a confirmar).
 */
export function textWalletIndicators(text: string, ctx: RegistryContext): Indicator[] {
  const out: Indicator[] = [];
  const chainId = chainIdInText(text);
  const netText = chainId === null ? "rede não identificada no texto" : `rede ${chainId}`;
  for (const address of addressesInText(text)) {
    const a = address.toLowerCase();
    const exact = ctx.wallets.filter((w) => w.address.toLowerCase() === a);
    const look = ctx.wallets.find((w) => isLookalikeAddress(address, w.address));
    const push = (ruleId: string, severity: Severity, explanation: string, limitation: string, guidance: string) =>
      out.push({ ruleId, category: "tecnico_carteira", severity, evidence: `${address} (${netText})`, explanation, limitation, guidance });
    if (exact.length === 0 && look) {
      push(
        "TEC-CARTEIRA-SEMELHANTE",
        "alta",
        `A carteira citada começa e termina como a carteira oficial ${look.address}, mas é diferente: padrão de envenenamento de endereço.`,
        "Coincidências são raras, mas possíveis; a semelhança não prova fraude.",
        "Não envie valores. Compare o endereço inteiro com o do verificador AEGIS.",
      );
      continue;
    }
    if (exact.length === 0) {
      push(
        "TEC-CARTEIRA-NAO-REGISTRADA",
        "media",
        "A carteira citada na mensagem não consta no registro autenticado da empresa (em nenhuma rede).",
        "Uma carteira desconhecida não prova golpe: pode ser de terceiros legítimos. Ela só não pode ser confirmada como da empresa.",
        "Antes de enviar qualquer valor, confira a carteira no verificador e confirme por um canal oficial que você já conhece.",
      );
      continue;
    }
    const sameChain = chainId === null ? [] : exact.filter((w) => w.chainId === chainId);
    if (chainId !== null && sameChain.length === 0) {
      push(
        "TEC-CARTEIRA-REDE",
        "media",
        `O endereço está registrado, mas em outra rede (chainId ${exact.map((w) => w.chainId).join(", ")}).`,
        "O mesmo endereço pode existir em várias redes com efeitos diferentes.",
        "Envie somente na rede registrada; confirme a rede com a empresa.",
      );
      continue;
    }
    const considered = chainId === null ? exact : sameChain;
    if (considered.every((w) => w.status === "REVOKED")) {
      // rules-v1.2 (R31): a gravidade depende do PAPEL da carteira no texto.
      const role = walletRole(text, address);
      const nets = considered.map((w) => w.chainId).join(", ");
      if (role === "instrucao" || role === "autorizacao") {
        push(
          "TEC-CARTEIRA-CANCELADA",
          "alta",
          `O texto ${role === "instrucao" ? "orienta enviar valores para" : "pede autorização financeira envolvendo"} uma carteira que consta no registro como CANCELADA pela empresa (rede ${nets}).`,
          "A orientação pode ter sido válida no passado; a revogação autenticada posterior prevalece.",
          "Não envie valores nem autorize nada para esta carteira. Consulte a carteira vigente no verificador.",
        );
      } else if (role === "contraditorio") {
        push(
          "TEC-CARTEIRA-CANCELADA",
          "media",
          `O texto mistura aviso e instrução sobre uma carteira que consta no registro como CANCELADA (rede ${nets}).`,
          "A mensagem é contraditória; isso não prova fraude, mas não permite agir com segurança.",
          "Não envie valores nem autorize nada para esta carteira. Confirme por um canal oficial que você já conhece.",
        );
      } else if (role === "aviso") {
        push(
          "TEC-CARTEIRA-CANCELADA-AVISO",
          "informativa",
          `O texto informa que uma carteira está desativada/cancelada, e o registro confirma o cancelamento (rede ${nets}).`,
          "Um aviso coerente com o registro não autentica o restante da mensagem.",
          "Não use a carteira cancelada; confira a carteira vigente no verificador.",
        );
      } else {
        push(
          "TEC-CARTEIRA-CANCELADA",
          "media",
          `O texto cita uma carteira que consta no registro como CANCELADA (rede ${nets}), sem deixar claro o que se pede.`,
          "Sem contexto suficiente para saber se é instrução, histórico ou aviso.",
          "Não envie valores para esta carteira. Confirme por um canal oficial que você já conhece.",
        );
      }
      continue;
    }
    push(
      "TEC-CARTEIRA-REGISTRADA",
      "informativa",
      chainId === null
        ? `A carteira consta no registro (rede ${considered.map((w) => w.chainId).join(", ")}), mas a mensagem não diz a rede.`
        : "A carteira citada consta no registro, nesta rede.",
      "Uma carteira oficial citada numa mensagem não autentica o restante do texto.",
      chainId === null ? "Envie somente na rede registrada e confirme o pedido no canal oficial." : "Mesmo assim, confirme o pedido da mensagem no canal oficial.",
    );
  }
  return out;
}

// ───────────────────────────── rules-v1.2 (EP-03.2) ─────────────────────────────

export type WalletRole = "instrucao" | "autorizacao" | "aviso" | "contraditorio" | "mencao";

const ROLE_AVISO =
  /\b(desativad[ao]s?|cancelad[ao]s?|revogad[ao]s?|revogue|revogar|revogacao|substituid[ao]s?|anterior|antiga|encerrad[ao]s?|bloquead[ao]s?|nao pertence|nunca|nao (envie|use|utilize|transfira|deposite|pague|aprove|autorize|assine))\b/;
/** Verbos de pagamento/autorização NEGADOS: contam como aviso, nunca como instrução. */
const NEGATED_ACTION = /\b(nao|nunca|jamais) (envie|enviar|use|usar|utilize|utilizar|transfira|transferir|deposite|depositar|pague|pagar|aprove|aprovar|autorize|autorizar|assine|assinar|permita|conceda)\b/g;
const ROLE_AUTH = /\b(aprove|aprovar|autorize|autorizar|assine|assinar|permita|permitir|approve|allowance|conceda|conceder)\b/;
const ROLE_INSTR =
  /\b(envie|enviar|enviad[ao]s?|envio|transfira|transferir|transferencia|deposite|depositar|deposito|pague|pagar|pagamento|aportes?|use|usar|utilize|utilizar|destino|receber|recebid[ao]s?)\b/;
/** Separadores de cláusula: pontuação interna e conectivos que encadeiam ações distintas. */
const CLAUSE_SPLIT = /[,;:]|\b(?:entao|mas|porem|contudo|todavia|mesmo assim|por isso|logo|depois)\b/;

/** Papel numa única cláusula que cita a carteira. */
function clauseRole(c: string): WalletRole {
  const aviso = ROLE_AVISO.test(c);
  const rest = c.replace(NEGATED_ACTION, " ");
  const auth = ROLE_AUTH.test(rest);
  const instr = ROLE_INSTR.test(rest);
  if (aviso && (auth || instr)) return "contraditorio";
  if (aviso) return "aviso";
  if (auth) return "autorizacao";
  if (instr) return "instrucao";
  return "mencao";
}

/**
 * Papel de uma carteira no texto (rules-v1.3). Só as CLÁUSULAS que citam o endereço contam, então
 * uma negação sobre outra carteira não neutraliza a instrução para esta (associação por entidade).
 * Verbos negados ("não envie") contam como aviso, não como instrução. Agregação, do mais grave:
 * instrução ou autorização inequívoca em alguma cláusula → instrução/autorização (PERIGO se a
 * carteira estiver revogada); aviso e instrução na MESMA cláusula → contraditório (ALERTA);
 * só avisos → aviso (informativo); nada relevante → menção (contexto insuficiente).
 */
export function walletRole(text: string, address: string): WalletRole {
  const a = address.toLowerCase();
  const clauses = (fold(text).match(SENTENCE) ?? [])
    .flatMap((x) => x.split(CLAUSE_SPLIT))
    .map((x) => (x ?? "").trim())
    .filter((x) => x.includes(a));
  if (clauses.length === 0) return "mencao";
  const roles = clauses.map(clauseRole);
  if (roles.includes("instrucao")) return "instrucao";
  if (roles.includes("autorizacao")) return "autorizacao";
  if (roles.includes("contraditorio")) return "contraditorio";
  if (roles.includes("aviso")) return "aviso";
  return "mencao";
}

export type CredentialRequestKind = "compartilhar" | "autenticar_canal_oficial" | "ambiguo";

/** Pedido para REVELAR/TRANSMITIR o segredo: verbo de envio próximo do objeto (senha, código…). */
const SHARE_REQUEST = [
  // Verbo (não substantivo: "o informe") seguido do segredo, sem pontuação entre eles.
  /(?<!\b(?:o|do|no|um|seu|ao|pelo|este|esse) )\b(informe|informar|informa|envie|enviar|compartilhe|passe|passar|diga|dizer|dite|ditar|leia|repita|repasse|forneca|fornecer|mande|me passa|me fala|me fale)\b(?:\s+[^\s,;:.]+){0,4}?\s+(?:senhas?|codigos?|token|otp|2fa|frases?|chave|pin|palavras)\b/,
  /\b(respond(a|er|endo)|por (e-?mail|sms|mensagem|telefone|whatsapp))\b.*\b(senhas?|codigos?|token|otp|frases?|chave|pin)\b/,
  /\b(senhas?|codigos?|token|otp|frases?|chave|pin)\b.*\b(respond(a|er|endo)|por (e-?mail|sms|mensagem|telefone|whatsapp))\b/,
  /\b(preciso|precisamos)\b.*\b(senhas?|codigos?|token|otp|frases?|chave|pin)\b/,
];
const OFFICIAL_LOGIN =
  /\b(digite|insira|acesse|entre|preencha|faca login|confirme)\b.*\b(no|pelo|em seu|no seu) (portal|aplicativo|app|site|internet banking)( oficial)?\b/;

/**
 * rules-v1.3 (P2): tipo do pedido de credencial nas frases em que SE-CRED-01 dispararia
 * (padrão + verbo de pedido, sem negação nem descrição de golpe de terceiros).
 * - compartilhar: pede para REVELAR/TRANSMITIR o segredo (responder, informar, passar…);
 * - autenticar_canal_oficial: orienta login normal em portal/aplicativo, sem pedir o segredo;
 * - ambiguo: há pedido, mas o contexto não permite distinguir.
 * Retorna null se não houver pedido de credencial.
 */
export function credentialRequestKind(text: string): CredentialRequestKind | null {
  const rule = TEXT_RULES.find((r) => r.id === "SE-CRED-01");
  if (!rule) return null;
  const sentences = (fold(text).match(SENTENCE) ?? []).map((x) => x.trim()).filter(Boolean);
  let kind: CredentialRequestKind | null = null;
  for (const x of sentences) {
    if (!rule.pattern.test(x) || !REQUEST_VERB.test(x) || NEGATION.test(x) || THIRD_PARTY_SCAM.test(x)) continue;
    if (SHARE_REQUEST.some((re) => re.test(x))) return "compartilhar";
    if (OFFICIAL_LOGIN.test(x)) kind ??= "autenticar_canal_oficial";
    else kind = "ambiguo";
  }
  return kind;
}
