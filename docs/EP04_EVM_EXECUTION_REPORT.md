# EP-04: execução EVM real e local (D10)

- **Data:** 03/12/2026, noite (BRT).
- **Código:** `b06c68c`. **Evidência:** `66b9fb2`. **Integração à interface:** `adf0e48`.
- **Situação:** execução de bytecode real numa EVM local e descartável (EDR em processo), comparada caso a caso com o modelo semântico da EP-04A.
- **Rótulo em toda exibição:** "Execução EVM local registrada (EDR em processo) — não é execução ao vivo nem estado atual de blockchain pública".

## 1. Ambiente e reprodutibilidade

| Item | Valor |
|---|---|
| Motor | EDR 0.26.0 (Hardhat 3.24.0), rede simulada em processo, chainId 31337. Nenhum nó JSON-RPC aberto |
| Compilador | solc **0.8.30+commit.73712a01**. Binário `solc-windows-amd64-v0.8.30+commit.73712a01.exe` com sha256 `ccbd3ed4…911586`, **igual** ao publicado na lista oficial `binaries.soliditylang.org` |
| Configuração | Otimizador ligado (200 execuções), `evmVersion: cancun`, `metadata.bytecodeHash: ipfs` (fixados em `contracts/hardhat.config.ts`) |
| Token de referência | `contracts/src/AegisReferenceToken.sol`, código próprio, ERC-20 mínimo, 6 decimais, oferta fixa de 5.000 aBRL-REF. Fonte sha256 `60383d58…58d7` |
| Bytecode | Criação keccak `0x98cf9490…8cd1`; implantado keccak `0x4bdde788…cc01`. O código implantado **confere com o artefato** (posições de `immutable` mascaradas conforme `immutableReferences`) |
| Contas | Contas de teste **públicas** do simulador: investidor, spender, destinatário e terceiro. Endereços na evidência; nenhuma chave lida ou gravada |
| Isolamento | `evm_snapshot` antes de cada caso e `evm_revert` depois; estado inicial conferido após cada restauração (16/16). Guarda de `fetch`: 0 requisições externas |
| Reprodução | `cd contracts && npx hardhat build && node scripts/evm-execution.ts` |

## 2. Casos e comparação com o modelo semântico

Estado inicial: investidor com 5.000,000000 aBRL-REF e nenhuma permissão.

| Caso | Operação | EVM (recibo) | Gás | Modelo | Concorda |
|---|---|---|---|---|---|
| C01 | transfer 1.500 | sucesso | 51.491 | APLICADO | sim |
| C02 | transfer acima do saldo | revertida (`InsufficientBalance`) | 24.415 | REJEITADO | sim |
| C03 | transfer do saldo exato | sucesso | 46.703 | APLICADO | sim |
| C04 | transfer de 0 | sucesso | 28.755 | APLICADO | sim |
| C05 | transfer para o endereço zero | revertida (`ZeroAddress`) | 21.830 | INVALIDO | sim |
| C06 | approve 2.000 (nenhum saldo se move) | sucesso | 46.122 | APLICADO | sim |
| C07 | approve 300 depois de 2.000 (substitui) | sucesso | 29.022 | APLICADO | sim |
| C08 | approve ilimitado (autoriza, não movimenta) | sucesso | 46.470 | APLICADO | sim |
| C09 | approve(0) revoga a permissão ilimitada | sucesso | 24.186 | APLICADO | sim |
| C10 | approve para o endereço zero | revertida (`ZeroAddress`) | 21.830 | INVALIDO | sim |
| C11 | transferFrom com permissão ilimitada: todo o saldo sai e a permissão continua 2^256-1 | sucesso | 49.490 | APLICADO | sim |
| C12 | transferFrom consome permissão limitada (1.000 → 600) | sucesso | 57.350 | APLICADO | sim |
| C13 | transferFrom acima da permissão | revertida (`InsufficientAllowance`) | 24.878 | REJEITADO | sim |
| C14 | transferFrom acima do saldo, com permissão ilimitada | revertida (`InsufficientBalance`) | 27.198 | REJEITADO | sim |
| C15 | transferFrom sem permissão | revertida (`InsufficientAllowance`) | 24.854 | REJEITADO | sim |
| C16 | calldata truncada (parâmetros malformados) | revertida (decodificação de ABI) | 21.319 | NAO_MODELADO (sem mudança) | sim |

**Resultado:** **16/16 concordam** com o modelo, tanto no status (sucesso × rejeição) quanto no estado final medido (saldos e permissões). **Nenhuma divergência.**

- **Pressupostos da EP-04A confirmados no token de referência:**
  - approve substitui o valor anterior;
  - a permissão ilimitada não diminui com o uso;
  - operações rejeitadas preservam o estado.
- **Autorização × movimentação:** C08 mostra a autorização sem nenhum movimento; C11 mostra a movimentação efetiva feita depois, com aquela autorização.

## 3. Integração ao Transaction Guard (cinco camadas)

| Camada | O que mostra | Origem |
|---|---|---|
| 1. Decodificação da solicitação | Função, parâmetros, contrato e risco | Núcleo (local) |
| 2. Efeito semântico esperado | Antes e depois sobre estado fictício, com o rótulo do modelo | `effects-model.ts` |
| 3. Execução ao vivo no laboratório | "Não disponível nesta demonstração": o motor EVM não é distribuído | — |
| 4. Evidência registrada | Casos correspondentes à operação (por exemplo, approve ilimitado → C08, C11 e C09), com recibo, gás, bloco e concordância com o modelo | `dist/evidence/evm-observations.json`, copiado no build de `evidence/ep04-evm/observations.json` |
| 5. Limites | Token de referência, não o contrato da solicitação; rede simulada; contas fictícias | Texto fixo + limitações da evidência |

A camada aparece no painel da transação e na etapa 4 da Anatomia. Testes de renderização estática e de navegador conferem que **nenhum resultado gravado é apresentado como ao vivo**.

## 4. Limitações

- **Alcance:** o resultado vale para o **token de referência**. Não prova o comportamento de contratos arbitrários (taxas, bloqueios, hooks, proxies, retorno sem revert).
- **Rede:** rede **local simulada**, sem relação com o estado atual de nenhuma blockchain pública.
- **Demonstração pública:** exibe a evidência registrada; a execução só acontece na máquina de desenvolvimento.
- **Sepolia:** as mesmas operações (approve ilimitado, approve(0) e transfer) estão no plano da Sepolia e aguardam aprovação operacional.

## 5. D10

**Proposta: CONCLUÍDO**, com escopo declarado: simulação de saldos e permissões antes e depois, por execução EVM real local, para o token de referência, com comparação ao modelo. A matriz foi atualizada com esse escopo.
