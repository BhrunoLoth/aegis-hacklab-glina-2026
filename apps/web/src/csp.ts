/**
 * CSP da demo. connect-src só ganha origens externas quando a consulta opcional em rede está ATIVADA e
 * configurada com contrato publicado; cada origem precisa ser https, exata (sem caminho, sem curinga).
 * As demais diretivas nunca mudam.
 */
export const BASE_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";

export interface NetworkConfig {
  enabled: boolean;
  chainId: number;
  registryContract: string | null;
  runtimeCodeHash: string | null;
  providers: string[];
}

export function providerOrigins(cfg: NetworkConfig): string[] {
  if (!cfg.enabled) return [];
  if (!cfg.registryContract || !/^0x[0-9a-fA-F]{40}$/.test(cfg.registryContract) || !cfg.runtimeCodeHash || !/^0x[0-9a-f]{64}$/.test(cfg.runtimeCodeHash)) throw new Error("consulta em rede ativada sem contrato e hash de código fixados");
  if (cfg.providers.length === 0) throw new Error("consulta em rede ativada sem provedores");
  return cfg.providers.map((p) => {
    if (/[*\s]/.test(p)) throw new Error(`provedor com curinga ou espaço: ${p}`);
    const u = new URL(p);
    if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) throw new Error(`provedor inválido (exige https, sem credenciais, consulta ou fragmento): ${p}`);
    return u.origin;
  });
}

export function buildCsp(cfg: NetworkConfig): string {
  const origins = [...new Set(providerOrigins(cfg))];
  return origins.length === 0 ? BASE_CSP : BASE_CSP.replace("connect-src 'self'", `connect-src 'self' ${origins.join(" ")}`);
}
