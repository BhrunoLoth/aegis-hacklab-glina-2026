/** Exemplos fictícios do Protocolo do Investidor (docs/PROTOCOLO_INVESTIDOR.md), executados contra o registro de demonstração. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type AssessInput, memoryCheckpointStore, type TrustedConfig, type VerifyDeps } from "@aegis/core";
import { REPO_ROOT } from "../lib/repo.ts";

const web = join(REPO_ROOT, "apps", "web");
export function demoDeps(): VerifyDeps {
  const config = JSON.parse(readFileSync(join(web, "src", "trust-root.json"), "utf8")) as TrustedConfig;
  const bytes = {
    manifestBytes: new Uint8Array(readFileSync(join(web, "public", "registry", "manifest.json"))),
    anchorBytes: new Uint8Array(readFileSync(join(web, "public", "registry", "anchor.json"))),
  };
  return { config, checkpoints: memoryCheckpointStore(), fetchRegistry: async () => bytes };
}

export const PROTOCOL_EXAMPLES: Record<string, AssessInput> = {
  E1: { kind: "message" as const, text: "AURORA: seu acesso será BLOQUEADO em 2 horas. Confirme sua senha em https://aurora-seguranca.example/confirmar para evitar o bloqueio.", senderClaim: "Aurora Segurança" },
  E2: { kind: "message" as const, text: "Olá! Seu informe de rendimentos já está disponível: https://portal.aurora-lnvest.example/investidor. Qualquer dúvida, estamos à disposição.", senderClaim: "Relacionamento Aurora" },
  E3: { kind: "wallet" as const, address: "0x8bdc991234567890abcdef1234567890abcdfaf0", chainId: 11155111, use: "deposit" as const, contextText: "Atualizamos a carteira de aportes. Use o endereço abaixo a partir de hoje." },
  E4: { kind: "code_message" as const, code: "AUR-7K2M-Q9PX", text: "Aurora Investimentos informa: a assembleia de cotistas do fundo Aurora Renda (fictício) será realizada em 15/12/2026, às 10h, pelo link https://aurora-assembleia.example/votar.\nPara confirmar presença, informe sua senha do portal." },
  E5: { kind: "tx" as const, tx: { chainId: 11155111, from: "0x96A84543D4B35e1d4f137e39CD79df36557aeADA", to: "0x40b6c7B256386b4E53b9bA12f302AA892d132e42", value: "0", data: "0x095ea7b3000000000000000000000000739a292236698dbe06c6b83880b09cad8fac3bcdffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff" }, contextText: "Parabéns! Você foi selecionado para o bônus de fim de ano. Assine a transação nos próximos 10 minutos." },
  E6: { kind: "message" as const, text: "Prezado cliente, por condição exclusiva desta semana, os aportes passam a ser recebidos pela gestora parceira com rendimento garantido de 3% ao mês. Mantenha em sigilo.", senderClaim: "Diretoria Aurora" },
};
