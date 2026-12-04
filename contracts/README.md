# contracts/

Projeto npm **separado** (lockfile próprio, fora dos workspaces) para execução EVM local descartável (D10) e o registro mínimo em testnet (D13).

Estado EP-00: Hardhat 3.24.0, autorizado condicionalmente só para uso local (ver `docs/decisoes/ADR-0002-ferramenta-evm.md`). Contém apenas uma configuração mínima e o smoke `scripts/evm-smoke.ts`: rede EDR em processo, transferência nativa entre contas locais, snapshot e revert. **Não há compilação Solidity**: o `solc` (GPL-3.0) não deve ser baixado até a organização esclarecer o edital.

```
npm ci --prefix contracts
npm run smoke:evm          # a partir da raiz; grava evidence/ep00/evm-smoke.json
npm run typecheck:contracts
```

Regras:

- A telemetria fica desativada por `HARDHAT_DISABLE_TELEMETRY=true`.
- Não expor nó JSON-RPC.
- As contas locais padrão nunca são usadas em testnet.
- Nenhum teste de segurança, fuzz, carga ou scan contra RPC ou testnet de terceiros.
