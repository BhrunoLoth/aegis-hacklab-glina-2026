# EP-04: proposta técnica (D10 simulação e D13 testnet)

**Situação:** proposta, **não autorizada e não iniciada**. Nada foi instalado, baixado ou executado para esta proposta.
**Base:** ADR-0002 (análise de ferramentas EVM), edital v2 (itens 4.5, 9.5, 13.5) e `docs/EDITAL_DUVIDAS_ANALISE.md` (dúvidas enviadas à organização).

## 1. Objetivos e o que não será declarado sem prova

| Entrega | Objetivo | Não declarar sem evidência executada |
|---|---|---|
| **D10** | Mostrar saldo e permissão **antes e depois** de uma assinatura (transfer, approve, approve(0), transferFrom) em ambiente descartável | "Simulação EVM" sem execução real de bytecode; "saldo previsto" como fato |
| **D13** | Ancorar o hash do registro assinado numa rede de teste, para que o verificador confirme a **atualidade** fora do servidor da empresa | "Atualidade em rede" sem consulta real; testnet como produção |

## 2. Opções compatíveis com as restrições atuais

### D13: ancoragem sem contrato e sem compilador (recomendada)

- **Como funciona:** o hash do manifesto (keccak-256, que já existe) vai no campo `data` de uma transação de valor zero enviada pela própria carteira de teste do emissor na Sepolia, usando apenas **viem** (MIT, já é dependência). Não há contrato, então não há solc.
- **Verificação:** o verificador consulta a transação por RPC de leitura e confere que ela saiu do endereço do emissor, que o hash é o do manifesto e qual é a versão.
- **Atualidade:** o verificador consulta a **mais recente** transação do emissor (ou um índice de versões) e compara com a versão em mãos.
- **Limitações:**
  - uma transação de EOA não impede versões fora de ordem, porque não há contrato aplicando regras. A ordem é conferida pelo verificador (versão crescente, checkpoint);
  - depende de RPC de terceiros (disponibilidade e termos de uso);
  - sem RPC, o resultado volta a "atualidade não confirmada" (invariante I14).
- **Depende de autorização:**
  - carteira de teste exclusiva para isto, com chave descartável sob `~/.aegis-d10-keys`, nunca no chat;
  - ETH de Sepolia por faucet;
  - escolha do provedor de RPC;
  - resposta da organização à pergunta 4 (Sepolia).

### D13: alternativa com contrato

Um contrato de registro com controle de autor e versão crescente cobre a propriedade P-Chain da Master Spec, mas exige compilação:
- **solc (GPL-3.0):** pendente da resposta da organização (perguntas 1 e 2);
- **Vyper (Apache-2.0, a confirmar):** precisaria de nova auditoria de licença e de ambiente Python, sem instalação prévia;
- **bytecode escrito à mão (sem compilador):** viável para um contrato mínimo, mas com risco alto de erro e baixa auditabilidade. Não recomendado.

### D10: execução de efeitos antes e depois

| Opção | Licença | Situação | Avaliação |
|---|---|---|---|
| A. Hardhat 3 + EDR (smoke já executado na EP-00) | MIT (árvore npm) | **Suspenso** pelo participante (copyleft em ferramenta, aguardando organização) | Melhor integração com viem; exige ainda compilar o token, ou seja, solc ou bytecode pronto |
| B. Anvil | MIT/Apache, com crates MPL/CDDL no binário | Suspenso | Dúvida de licença embutida |
| C. EDR standalone | MIT | Não avaliado | Mesmo motor, sem Zod 3 |
| **D. Modelo semântico de efeitos (contingência da Master Spec)** | Código próprio | Viável **hoje**, sem dependência | **Não é execução EVM.** Calcula o efeito esperado de um ERC-20 padrão sobre saldos e permissões fictícios e mostra antes/depois com a ressalva explícita "modelo do padrão ERC-20; contratos reais podem se comportar diferente" |

**Recomendação:**
1. Implementar **D** como camada didática do Transaction Guard. Ela já casa com o efeito visual existente: "seu saldo de 1.500 aBRL → 0", "permissão do endereço X: 0 → ilimitada". Deve ser rotulada como modelo e manter D10 como **PARCIAL**.
2. Se a organização liberar ferramentas locais, executar **A** com o bytecode de um ERC-20 de referência. Só então D10 vira CONCLUÍDO, com evidência de saldo e allowance medidos antes e depois.

## 3. Plano de execução, depois da autorização

| Passo | Entregável | Teste |
|---|---|---|
| 1 | `core/src/tx/effects-model.ts` (modelo semântico, fora das regras congeladas) | Testes para transfer, approve, approve(0), transferFrom, saldo insuficiente, desconhecido → "efeito não modelado" |
| 2 | Interface: antes/depois no painel do Transaction Guard e na etapa 4 da Anatomia | Renderização estática; rótulo "modelo, não execução" obrigatório |
| 3 | Ancoragem D13 (EOA + viem), com script do emissor e verificação no núcleo | Testes de ancoragem ausente, hash divergente, remetente errado, versão menor e RPC indisponível → "não confirmada" |
| 4 | (Condicional) execução EVM local com Hardhat/EDR | Evidência de saldo e allowance medidos; nó apenas em processo ou 127.0.0.1 |

**Estimativa (não validada):** passos 1 e 2, 3 a 4 h; passo 3, 3 a 5 h, mais o tempo de faucet e RPC; passo 4, 3 a 4 h, condicionado à liberação.

## 4. Riscos

- Prazo (04/12, 23h59).
- Dependência de serviços de terceiros (RPC e faucet).
- Confundir modelo semântico com execução EVM. Mitigação: rótulos e testes de texto obrigatórios.
- Chave de teste: descartável, fora do repositório, nunca no chat.
- Testes de segurança continuam só no laboratório local (4.5).
