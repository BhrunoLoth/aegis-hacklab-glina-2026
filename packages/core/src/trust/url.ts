/**
 * Normalização conservadora de URL (spec §6). Política P0:
 * - somente https, porta padrão, sem credenciais embutidas, sem espaços/controles;
 * - host normalizado pelo parser WHATWG (minúsculas, IDN em punycode); ponto final rejeitado;
 * - caminho, query e fragmento (#...) PRESERVADOS como serializados pelo parser. O fragmento
 *   não vai ao servidor, mas em aplicações SPA pode mudar a tela/rota; por isso faz parte da
 *   comparação e nunca é descartado em silêncio;
 * - comparação por igualdade exata da forma canônica — nunca prefixo, sufixo ou "contém";
 * - nenhuma requisição, redirecionamento ou navegação para a URL informada.
 */
import { LIMITS } from "./limits.ts";

export type UrlRejection =
  | "VAZIA"
  | "LONGA_DEMAIS"
  | "CARACTERES_INVALIDOS"
  | "SEM_ESQUEMA"
  | "MALFORMADA"
  | "NAO_HTTPS"
  | "CREDENCIAIS_EMBUTIDAS"
  | "PORTA_NAO_PADRAO"
  | "HOST_AMBIGUO";

export type NormalizedUrl =
  | { ok: true; canonical: string; host: string; hasFragment: boolean }
  | { ok: false; reason: UrlRejection };

export const URL_REJECTION_TEXT: Record<UrlRejection, string> = {
  VAZIA: "Nenhum endereço foi informado.",
  LONGA_DEMAIS: "O endereço é longo demais para ser conferido.",
  CARACTERES_INVALIDOS: "O endereço contém espaços ou caracteres de controle.",
  SEM_ESQUEMA: "Informe o endereço completo, começando com https://.",
  MALFORMADA: "O texto informado não é um endereço web válido.",
  NAO_HTTPS: "Endereços sem HTTPS não são reconhecidos pelo registro.",
  CREDENCIAIS_EMBUTIDAS:
    "O endereço contém usuário ou senha embutidos (ex.: https://nome@site). Esse formato é usado para disfarçar o site real.",
  PORTA_NAO_PADRAO: "O endereço usa uma porta fora do padrão e não é reconhecido.",
  HOST_AMBIGUO: "O nome do site está em formato ambíguo (ex.: ponto final ou vazio).",
};

export function normalizeUrl(input: string): NormalizedUrl {
  const raw = input.trim();
  if (raw.length === 0) return { ok: false, reason: "VAZIA" };
  if (raw.length > LIMITS.maxUrlLength) return { ok: false, reason: "LONGA_DEMAIS" };
  // eslint-disable-next-line no-control-regex -- rejeição explícita de caracteres de controle
  if (/[\s\u0000-\u001f\u007f]/.test(raw)) return { ok: false, reason: "CARACTERES_INVALIDOS" };
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) return { ok: false, reason: "SEM_ESQUEMA" };

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "MALFORMADA" };
  }
  if (url.protocol !== "https:") return { ok: false, reason: "NAO_HTTPS" };
  // Detecta "@" na autoridade mesmo com usuário vazio (ex.: https://@host), que o parser descarta.
  const authority = raw.slice(raw.indexOf("//") + 2).split(/[/?#]/, 1)[0] ?? "";
  if (url.username || url.password || authority.includes("@")) {
    return { ok: false, reason: "CREDENCIAIS_EMBUTIDAS" };
  }
  if (url.port !== "") return { ok: false, reason: "PORTA_NAO_PADRAO" };
  const host = url.hostname;
  if (host.length === 0 || host.endsWith(".") || host.includes("..")) {
    return { ok: false, reason: "HOST_AMBIGUO" };
  }
  const path = url.pathname === "" ? "/" : url.pathname;
  return {
    ok: true,
    canonical: `https://${host}${path}${url.search}${url.hash}`,
    host,
    hasFragment: url.hash !== "",
  };
}
