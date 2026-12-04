/**
 * Semelhança visual de endereços EVM (envenenamento de endereço, rules-v1.1).
 * Critério conservador e independente de rede: mesmos 6 primeiros e 4 últimos dígitos hex,
 * endereço diferente. Semelhança NÃO prova fraude; é sinal forte de imitação.
 */
export const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

export function isLookalikeAddress(candidate: string, registered: string): boolean {
  if (!ADDRESS_RE.test(candidate) || !ADDRESS_RE.test(registered)) return false;
  const a = candidate.toLowerCase();
  const r = registered.toLowerCase();
  return a !== r && a.slice(2, 8) === r.slice(2, 8) && a.slice(-4) === r.slice(-4);
}
