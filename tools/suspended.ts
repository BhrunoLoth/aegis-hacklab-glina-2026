/**
 * Controle de ferramentas suspensas por pendência de licenciamento.
 *
 * Histórico: suspensas em 03/12/2026 (05h06 BRT; R01, R04, R14). LIBERADAS em 03/12/2026 (noite) após
 * esclarecimento oficial da organização: ferramentas de desenvolvimento, compilação e testes locais podem
 * ter licença copyleft desde que NÃO sejam incorporadas nem distribuídas na solução (ADR-0003).
 * A liberação não autoriza empacotar nenhuma delas no bundle web nem no export público
 * (verificado por teste em tools/test e pelo exportador).
 */
export type ToolName = "biome" | "chromium" | "evm";

/** Ferramentas ainda bloqueadas (nenhuma após ADR-0003). */
export const SUSPENDED_TOOLS: Partial<Record<ToolName, string>> = {};

/** Condição de uso de cada ferramenta liberada. */
export const RELEASED_TOOLS: Record<ToolName, string> = {
  biome: "Liberado (ADR-0003), mas não reinstalado: o lint usa ESLint (R14)",
  chromium: "Chromium de testes do Playwright: somente testes locais, nunca distribuído (ADR-0003)",
  evm: "Hardhat 3 / EDR / solc: somente desenvolvimento e testes locais em contracts/, nunca no bundle (ADR-0003)",
};

export function assertNotSuspended(tool: ToolName): void {
  const reason = SUSPENDED_TOOLS[tool];
  if (!reason || process.env.AEGIS_ALLOW_SUSPENDED === tool) return;
  console.error(`Execução suspensa: ${reason}.`);
  process.exit(2);
}

if (process.argv[1]?.endsWith("suspended.ts") && process.argv[2]) {
  assertNotSuspended(process.argv[2] as ToolName);
}
