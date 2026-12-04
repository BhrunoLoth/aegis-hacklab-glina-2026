/**
 * Formato mínimo de evidência sanitizada (spec §4: schema, commit, instante, cenário,
 * resultados e versão de ferramenta). Somente evidências que passam por validateEvidence
 * podem ser versionadas em evidence/.
 */
export const EVIDENCE_SCHEMA_VERSION = "aegis.evidence/v1" as const;

export interface Evidence {
  schema: typeof EVIDENCE_SCHEMA_VERSION;
  id: string;
  stage: string;
  scenario: string;
  commit: string;
  timestamp: string;
  tools: Record<string, string>;
  results: Array<{ check: string; status: "PASS" | "FAIL" | "SKIPPED"; detail?: string }>;
  limitations: string[];
}

const FORBIDDEN_PATTERNS: Array<[string, RegExp]> = [
  ["chave PEM", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  [
    "segredo hexadecimal rotulado",
    /(private[_ -]?key|secret|mnemonic|seed[_ -]?phrase)["']?\s*[:=]\s*["']?(0x)?[0-9a-fA-F]{64}/i,
  ],
  ["caminho absoluto de usuário (Windows)", /[A-Za-z]:\\\\?Users\\\\?/],
  ["caminho absoluto de usuário (Unix)", /\/(home|Users)\/[^/\s"]+/],
  ["campo sensível", /"(password|senha|token|cookie|authorization|signature)"\s*:/i],
];

export function findForbiddenContent(text: string): string[] {
  return FORBIDDEN_PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);
}

export function validateEvidence(value: unknown): string[] {
  const errors: string[] = [];
  if (typeof value !== "object" || value === null) return ["evidência não é objeto"];
  const e = value as Record<string, unknown>;
  if (e.schema !== EVIDENCE_SCHEMA_VERSION) errors.push("schema inválido");
  for (const k of ["id", "stage", "scenario", "commit", "timestamp"]) {
    if (typeof e[k] !== "string" || (e[k] as string).length === 0) errors.push(`campo ${k}`);
  }
  if (typeof e.timestamp === "string" && Number.isNaN(Date.parse(e.timestamp))) {
    errors.push("timestamp não é ISO 8601");
  }
  if (typeof e.tools !== "object" || e.tools === null) errors.push("campo tools");
  if (!Array.isArray(e.results) || e.results.length === 0) errors.push("campo results");
  if (!Array.isArray(e.limitations)) errors.push("campo limitations");
  errors.push(...findForbiddenContent(JSON.stringify(value)).map((n) => `conteúdo proibido: ${n}`));
  return errors;
}
