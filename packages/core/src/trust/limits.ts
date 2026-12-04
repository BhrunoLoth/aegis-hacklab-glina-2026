/** Limites explícitos do registro (spec §5: esquema estrito, tamanho limitado). */
export const LIMITS = {
  /** Tamanho máximo do manifesto em bytes UTF-8. */
  manifestMaxBytes: 64 * 1024,
  /** Tamanho máximo da âncora assinada em bytes UTF-8. */
  anchorMaxBytes: 4 * 1024,
  /** Quantidade máxima de entradas no manifesto. */
  maxEntries: 256,
  /** Profundidade máxima de aninhamento JSON. */
  maxDepth: 8,
  /** Comprimento máximo de qualquer string JSON. */
  maxStringLength: 2048,
  /** Comprimento máximo da URL informada pelo usuário. */
  maxUrlLength: 2048,
  /** Tolerância de relógio para issuedAt no futuro (segundos). */
  clockSkewSeconds: 300,
} as const;
