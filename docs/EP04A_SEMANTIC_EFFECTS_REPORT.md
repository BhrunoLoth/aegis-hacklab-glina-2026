# EP-04A: modelo semântico do ERC-20

- **Data:** 03/12/2026, noite (BRT).
- **Commit:** `9ef6d6e`, mais os mutantes em `1c04964`.
- **Rótulo obrigatório**, presente em toda saída do modelo e conferido por teste: **"Modelo semântico do ERC-20 — não constitui execução EVM."**
- **D10:** continua **PARCIAL**. Não há execução EVM; ver `EP04C_EVM_OPTIONS_REPORT.md`.

## 1. O que foi feito

| Peça | Arquivo | Observação |
|---|---|---|
| Modelo | `packages/core/src/tx/effects-model.ts` | Fora das regras congeladas. Não altera a classificação de risco do Transaction Guard |
| Testes do núcleo | `packages/core/test/effects-model.test.ts` | 9 testes |
| Interface | `apps/web/src/semantic-effects.tsx` | No painel da transação (`assessment-view.tsx`) e na etapa 4 da Anatomia (`anatomy.tsx`) |
| Teste da interface (SSR) | `tools/test/web-xss.test.ts` | Rótulo, "ilimitada (2^256-1)", saldo fictício formatado, consequência futura e "Efeito não modelado" |
| Mutantes | `tools/mutation/run-mutations.ts`, escopo `effects` | 5 mutantes, 5 detectados |
| Evidência | `evidence/ep04/semantic-effects.json` | Antes e depois **calculados** em 8 casos |

## 2. Comportamento

- **BigInt em todos os valores**, sem ponto flutuante.
- **Imutabilidade:** o estado de entrada nunca é alterado e cada chamada devolve `before` e `after`.
- **Estados:**

  | Estado | Significado |
  |---|---|
  | `APLICADO` | O efeito foi calculado e aplicado |
  | `REJEITADO` | Saldo ou permissão insuficiente: nada muda, o estado é preservado |
  | `INVALIDO` | Endereço malformado, endereço zero como destino ou spender, ou valor fora de 0..2^256-1 |
  | `NAO_MODELADO` | Operação indeterminada ou contrato fora do registro: o desconhecido não vira efeito inventado |

- **Casos cobertos:**
  - `transfer`, inclusive o saldo exato e o valor zero;
  - `approve` limitado, que substitui o valor anterior em vez de somar;
  - `approve` ilimitado (2^256-1);
  - `approve(0)`;
  - `transferFrom`, que consome a permissão limitada; a ilimitada não diminui;
  - saldo insuficiente, permissão insuficiente, operação desconhecida, endereços e parâmetros inválidos e fronteiras.
- **Saída exibida:**
  - estado inicial fictício declarado (5.000 unidades do token; em `transferFrom`, o dono também tem 1.000 de permissão para o remetente);
  - operação;
  - saldo e permissão antes e depois;
  - entidade autorizada;
  - consequência imediata e futura;
  - pressupostos e limitações.
- **Sem percentuais:** um teste confere que não há "%" nas consequências.

## 3. Pressupostos explícitos do token de referência

Estão em `REFERENCE_TOKEN_ASSUMPTIONS`, exibidos na interface:

1. `transfer` move o valor se houver saldo; caso contrário, rejeita e nada muda.
2. `approve` **substitui** a permissão anterior; `approve(0)` zera.
3. `transferFrom` exige permissão e saldo do dono e consome a permissão usada.
4. Uma permissão igual a 2^256-1 é tratada como ilimitada e **não diminui** com o uso.
5. O endereço zero não pode ser destinatário nem spender.
6. Sem taxas, bloqueios, listas de restrição, hooks ou atualização do contrato.

**Não generalizamos:** contratos reais podem divergir. Um contrato fora do registro resulta em "Efeito não modelado".

## 4. Limitações

- **Não é execução EVM.** Os pressupostos 2 e 4 coincidem com o comportamento conhecido do OpenZeppelin 4.x, mas isso só fica **confirmado** com o teste diferencial modelo × execução proposto na EP-04C.
- **Estado inicial fictício:** não reflete saldos reais e não consulta nenhuma rede.
- **Sem navegador real:** a interface não foi testada em navegador (R28). Os testes são de renderização estática.

## 5. Homologação manual

Em `npm run preview:web`:

- **Início:** o caso do bônus mostra "Antes e depois (modelo)" com o rótulo e "Permissão de … ilimitada (2^256-1)".
- **Revogar permissão:** a permissão passa a 0 e a consequência futura diz "deixa de poder gastar seus tokens".
- **Transação colada de contrato fora do registro:** aparece "Efeito não modelado".
- **Anatomia, etapa 4:** a mesma seção aparece com os valores calculados para a armadilha.
