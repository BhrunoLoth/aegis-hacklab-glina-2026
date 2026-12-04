import { defineConfig } from "hardhat/config";

// Configuração mínima e confiável (somente nossa). Liberada pela ADR-0003 (esclarecimento oficial):
// solc e EDR são ferramentas LOCAIS de desenvolvimento e teste, nunca incorporadas à aplicação distribuída.
// Compilador fixado e configurações explícitas para reprodutibilidade. Sem redes públicas, sem endereços de
// RPC e sem chaves aqui: a eventual publicação em rede de teste usa um script próprio, com aprovação operacional.
export default defineConfig({
  solidity: {
    version: "0.8.30",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "cancun",
      metadata: { bytecodeHash: "ipfs" },
    },
  },
  paths: { sources: "./src" },
});
