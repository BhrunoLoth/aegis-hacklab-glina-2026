/**
 * Consulta OPCIONAL de atualidade em rede (contrato AegisTrustRegistry). Só aparece quando
 * network-config.json estiver ativado com contrato publicado; só roda quando a pessoa clica.
 * Privacidade: envia aos provedores aprovados apenas leituras públicas do contrato (rede, bloco, código,
 * versão corrente, digest corrente, instituição e o registro da VERSÃO do manifesto já verificado).
 * Nunca envia a entrada da pessoa (mensagem, PDF, carteira, transação) nem impressões digitais dela.
 */
import { httpRegistryRpc, type RegistryFreshnessResult, verifyRegistryFreshness } from "@aegis/core";
import { useState } from "react";
import { type NetworkConfig, providerOrigins } from "./csp.ts";
import { Icon } from "./icons.tsx";
import networkConfig from "./network-config.json" with { type: "json" };

export const PRIVACY_NOTE =
  "Consulta opcional: envia aos provedores aprovados só leituras públicas do contrato do registro (versão nº e digest). Não envia sua mensagem, PDF, carteira ou transação. O provedor pode ver dados técnicos da conexão, como IP e horário.";

const LABEL: Record<RegistryFreshnessResult["freshness"], string> = {
  VERSAO_CORRENTE_OBSERVADA: "Versão corrente observada no contrato",
  VERSAO_SUPERADA: "Versão superada: existe registro mais novo",
  NAO_CONFIRMADA: "Atualidade não confirmada",
};

export function NetworkFreshness({
  registryVersion,
  manifestHash,
  institution,
  config = networkConfig as NetworkConfig,
  onResult,
}: {
  registryVersion: number;
  manifestHash: string;
  institution: string;
  config?: NetworkConfig;
  /** Fonte única: o resultado sobe para o veredito, a dimensão 2, a ficha e o indicador global. */
  onResult?: (r: RegistryFreshnessResult) => void;
}) {
  const [state, setState] = useState<"idle" | "busy" | RegistryFreshnessResult>("idle");
  if (!config.enabled) return null;
  const origins = providerOrigins(config);
  const run = async () => {
    setState("busy");
    const rpcs = config.providers.map((p, i) => httpRegistryRpc(p, origins[i] ?? p));
    const r = await verifyRegistryFreshness(
      { registryVersion, manifestHash: manifestHash as `0x${string}` },
      { chainId: BigInt(config.chainId), address: config.registryContract as `0x${string}`, runtimeCodeHash: config.runtimeCodeHash as `0x${string}`, institution: institution as `0x${string}`, finality: { mode: "finalized" } },
      rpcs,
    );
    setState(r);
    onResult?.(r);
  };
  return (
    <div className="net-fresh">
      <p className="meta">
        <Icon name="link" size={14} /> {PRIVACY_NOTE}
      </p>
      {state === "idle" && (
        <button type="button" className="btn-ghost" onClick={() => void run()}>
          Consultar atualidade na rede (opcional)
        </button>
      )}
      {state === "busy" && <p role="status">Consultando o contrato na rede…</p>}
      {typeof state === "object" && (
        <p data-freshness={state.freshness}>
          <strong>{LABEL[state.freshness]}</strong>
          {state.observed ? ` · rede ${state.observed.chainId}, bloco finalizado ${state.observed.block}, versão corrente ${state.observed.currentVersion}` : ""}
          {state.failure ? ` · ${state.failure === "RPC_INDISPONIVEL" ? "rede indisponível: a verificação local continua válida" : state.failure === "REDE_INCORRETA" ? "rede incorreta" : "provedores divergentes"}` : ""}. Vale para essa rede e esse bloco; não é frescor absoluto.
        </p>
      )}
    </div>
  );
}
