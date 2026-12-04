# ADR-0003: retomada das ferramentas após o esclarecimento da organização

- **Status:** ACEITA. Decisão do participante em 03/12/2026, 21h36 BRT ("GO — FULL WEB3 EXECUTION").
- **Substitui:** a suspensão da ADR-0002 §10 (opção 2) e as suspensões de `tools/suspended.ts` (R01, R02 e R04).
- **Registro interno:** `docs/internal/RESPOSTA_ORGANIZACAO_SANITIZADA.md` (fora do export público).

## 1. Contexto

As ferramentas EVM (Hardhat/EDR/Anvil), o solc e o Chromium de testes estavam suspensos. O edital veda copyleft em componentes "empregados na Solução" e não tratava das ferramentas usadas só no desenvolvimento. As dúvidas foram enviadas à organização (`docs/EDITAL_DUVIDAS_ANALISE.md`).

## 2. Esclarecimentos recebidos

Fonte: transcrição sanitizada da mensagem da organização, encaminhada pelo participante em 04/12/2026 (`docs/internal/RESPOSTA_ORGANIZACAO_TRANSCRICAO.md`, sha256 `c492aa0e…2f2f`). **Não é documento oficial assinado nem verificação independente da origem.**

1. Ferramentas de desenvolvimento, compilação e testes locais podem ter licença copyleft, desde que não sejam incorporadas nem distribuídas na solução entregue.
2. Solidity, ferramentas EVM, Chromium de testes e Biome podem ser usados nessas condições.
3. O laboratório vulnerável pode permanecer exclusivamente local.
4. A demonstração pública deve mostrar a aplicação funcional corrigida, sem instalação nem cadastro.
5. É permitido publicar contratos próprios e transações fictícias na Sepolia.
6. Testes de segurança continuam restritos ao laboratório próprio e isolado.
7. Ferramentas de IA usadas só para pesquisa e discussão, sem incorporação de resultados, ficam fora da garantia específica do item 9.4, mas devem constar na declaração de IA.
8. A página do projeto pode ser editada até 04/12/2026, 23h59 BRT.

**Condições adicionais da transcrição:** (a) ferramentas de desenvolvimento listadas nos detalhes do projeto com suas licenças; (b) nenhum trecho delas no repositório ou na demo; (c) MPL-2.0/GPL dentro da aplicação entregue cai na vedação; (d) publicar o código vulnerável é opcional; (e) revisão por IA com trechos aproveitados é resultado incorporado (9.4); (f) check-in: formulário submetido.

## 3. Decisão

| Ferramenta | Situação | Condição de uso | Como é garantida |
|---|---|---|---|
| Hardhat 3.24.0 / EDR 0.26.0 | Liberado (já instalado em `contracts/`, sem atualização) | Só desenvolvimento e testes locais, em processo, sem JSON-RPC aberto e com telemetria desativada | `contracts/` fora dos workspaces, com lockfile próprio; o build web falha se empacotar `contracts/` (`web-build-guard`); o export público não leva `node_modules`, artefatos nem binários (`verify-export`) |
| solc 0.8.30 (GPL-3.0) | Liberado e baixado pelo Hardhat (sha256 confere com a lista oficial) | Compilador local; nunca distribuído | O bytecode gerado é artefato do nosso código, não o compilador. Cache fora do repositório |
| Playwright 1.65.2 + Chromium headless (rev. 1255, já baixado) | Liberado | Só testes locais em 127.0.0.1 | Não entra no bundle nem no export |
| Biome | Liberado, mas **não reinstalado** | — | O lint continua com ESLint (R14). Nenhuma dependência nova |
| Anvil | Não adotado | — | Desnecessário com o EDR já instalado |

**O que esta decisão não autoriza:**
- incorporar componente copyleft à aplicação distribuída;
- instalar dependências arbitrárias ou atualizar pacotes indiscriminadamente (nenhuma dependência foi adicionada nem atualizada nesta etapa);
- alterar a rules-v1.3 congelada;
- publicar externamente (push, deploy ou Sepolia) sem aprovação operacional específica.

## 4. Consequências

- **R01, R02 e R04:** passam de bloqueio a uso local controlado. O risco residual é de engano na fronteira de distribuição, mitigado pelos testes citados.
- **D10:** pode ser concluído com execução EVM real local (`EP04_EVM_EXECUTION_REPORT.md`).
- **D13:** pode usar o contrato próprio na Sepolia, depois da aprovação operacional (`SEPOLIA_DEPLOYMENT_READINESS.md`).
- **Navegador:** a homologação em navegador volta a ser executável (`BROWSER_HOMOLOGATION_REPORT.md`).
