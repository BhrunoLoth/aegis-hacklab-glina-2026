/**
 * Transaction Guard com registro autenticado: busca e valida o registro (mesmos controles
 * criptográficos, temporais, de rede e de rollback do verificador) e só então usa seus
 * metadados de tokens, carteiras e spenders. Registro inválido → INDETERMINADO.
 */
import { checkRegistry, type VerifyDeps } from "../trust/verify.ts";
import { analyzeErc20, type TxAnalysis, type TxInput, trustedMetadata } from "./erc20.ts";

export async function guardTransaction(
  input: TxInput,
  deps: VerifyDeps,
): Promise<TxAnalysis & { registryVersion?: number }> {
  const now = deps.now ?? new Date();
  let bytes;
  try {
    bytes = await deps.fetchRegistry();
  } catch {
    return analyzeErc20(input, { tokens: [], spenders: [], wallets: [] });
  }
  const check = await checkRegistry(bytes, deps.config, deps.checkpoints, now).catch(() => null);
  if (!check || !check.ok) {
    const r = analyzeErc20(input, { tokens: [], spenders: [], wallets: [] });
    return {
      ...r,
      risk: "INDETERMINADO",
      reasons: ["Registro autenticado indisponível ou inválido: sem metadados confiáveis de tokens.", ...r.reasons],
    };
  }
  if (now.getTime() > Date.parse(check.manifest.expiresAt)) {
    const r = analyzeErc20(input, trustedMetadata(check.manifest));
    return {
      ...r,
      risk: r.risk === "BAIXO" ? "ATENCAO" : r.risk,
      reasons: ["O registro está expirado: metadados podem estar desatualizados.", ...r.reasons],
      registryVersion: check.manifest.registryVersion,
    };
  }
  deps.checkpoints.record({ version: check.manifest.registryVersion, hash: check.manifestHash });
  return { ...analyzeErc20(input, trustedMetadata(check.manifest)), registryVersion: check.manifest.registryVersion };
}
