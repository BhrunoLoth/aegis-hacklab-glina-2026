# EP-03.1 — Security Hardening (rules-v1.1) · Relatório

Data: 03/12/2026, das 14h24 às 14h45 BRT aproximadamente, dentro do timebox de 90 min. Produto: AEGIS v3.2. Regras: **rules-v1.1**.
Tudo foi local: sem push, publicação ou deploy, sem dependência nova, sem EVM ou Chromium. **O conjunto reservado não foi reexecutado.** A EP-04 não foi iniciada.

## 1. Preservação da versão 1.0

| Item | Estado |
|---|---|
| Congelamento v1.0 `344487d168d6d72c604d3b0aeaec7814f74bf2a6` | Preservado; tag local `rules-v1.0-frozen`. Os 13 hashes originais em `docs/human-shield/CONGELAMENTO.md` não foram editados e são conferidos contra os objetos do Git por `frozen-rules.test.ts` |
| Executor original `run-eval.ts` (sha256 `ce100e3f…`) | **Inalterado.** Ele certifica só a v1.0: na árvore v1.1, o modo final recusa a execução (testado) |
| Protocolo `ep03-eval-protocol/1.0` (sha256 `7e730ca9…`) | Inalterado |
| Dataset ep03-v1.0, evidências brutas (commit `2297317`), relatório de avaliação | Inalterados (`git diff a37973d 53857bc` vazio nesses caminhos) |
| Checkpoint `a37973d` | Tag local `ep03-eval-checkpoint`, criada antes de qualquer alteração |

## 2. Achados corrigidos (por classe, sem regra específica de caso)

| ID | Correção | Testes |
|---|---|---|
| S1 (P0) | Envenenamento de endereço aplicado ao destinatário de `transfer`, ao spender de `approve` e ao destino de `transferFrom`, contra carteiras **e** contratos registrados. `approve(0)` para imitação só informa (revogação não amplia risco). A semelhança é explicada como sinal, não prova | Fronteira do critério (idêntico, 41 caracteres, sufixo diferente); positivos em transfer, approve e transferFrom; negativos (desconhecido sem semelhança continua ATENÇÃO, oficial continua BAIXO) |
| S3 (P0) | Carteiras citadas em mensagens e comunicados são conferidas contra o registro assinado. A rede só é usada quando está explícita, e a ambígua não é presumida. Carteira desconhecida = indício médio, com orientação preventiva e sem acusação → ALERTA. Cancelada ou imitação → alta. Rede divergente → média. Oficial → informativa (não autentica o texto) | Extração e rede (explícita, ausente, ambígua); positivos e negativos (carteira oficial não vira OK nem gera alerta) |
| S4 (P0) | Pedidos de OTP, 2FA, código de N dígitos, código recebido por SMS, frase ou palavras de recuperação e senha, em linguagem natural ("me passa", "preciso que me informe"…) | 5 pedidos efetivos detectados; 4 avisos educativos e um falso amigo ("token aBRL") não detectados |
| S5 (P0) | INDETERMINADO + pedido **efetivo** de assinatura ou autorização → ALERTA. O estado técnico continua INDETERMINADO; sem pedido continua ABSTÉM; nunca OK | Com pedido → ALERTA; sem pedido → ABSTÉM; aviso negado e descrição de golpe não contam |
| S2 (P1) | `transferFrom` de terceiro para o próprio remetente: PERIGO → ATENÇÃO, com explicação (permissão do terceiro, risco de "reembolso"). Nunca BAIXO. Terceiro → desconhecido continua PERIGO | Positivo, três negativos e fronteira (valor nativo + ilimitado não vira BAIXO) |
| C1 (P1) | Estado `NORMALIZED_EQUAL`: difere só em espaçamento ou quebra de linha. Bytes, hashes e assinatura do manifesto intocados. Transformações permitidas e rejeitadas documentadas no changelog | Espaços, NBSP, remoção de espaço, caractere de largura zero, dígito e caixa; comunicado reformatado → RECOGNIZED; link trocado → DIFFERENT |
| C3 (P1) | Frases que descrevem golpe de terceiros ("mensagens falsas pedindo…") não contam como pedido do emissor. Pedido direto na mesma frase continua detectado | Dois avisos suprimidos; dois pedidos diretos mantidos ("devido a fraudes, confirme sua senha") |

## 3. Achados não corrigidos (com justificativa)

| Achado | Motivo |
|---|---|
| Revocação geral dos indícios de urgência e autoridade (recall de 2/8 e 4/9 na avaliação) | Ampliar vocabulário por intuição aumentaria falsos positivos sem dado independente para calibrar. Fica para um novo conjunto de avaliação |
| C2: alfabeto do código (produto Crockford com correção I→1; dataset sem 0, 1, I, L, O, U) | Divergência de especificação, não falha de segurança. Mudar exigiria decisão sobre o formato de código da Master Specification |
| URL oficial com parâmetros (`utm_*`) → ALERTA | Política deliberada de comparação exata (preservada por instrução) |
| `approve(0)` para spender desconhecido → ATENÇÃO | Política deliberada (falta de contexto); preservada |
| Mensagem neutra só com link oficial → ABSTÉM | Política deliberada (texto não autenticado não vira OK); preservada |
| Approve finito alto para spender desconhecido continua ATENÇÃO | Sem critério independente de "valor alto"; o contexto só eleva com indício alto |

## 4. Resultados efetivamente medidos (commit `53857bc`)

| Verificação | Resultado |
|---|---|
| `npm run lint` | sem erros |
| `npm run typecheck` | sem erros |
| `npm test` | **265/265** (244 anteriores + 20 novos de `hardening-v11.test.ts` + 1 de integridade v1.0/v1.1) |
| `npm run build` | OK |
| `npm run mutation` | **31/31** mutantes detectados: 24 anteriores, 2 com padrão atualizado para o código da v1.1, e 7 novos (S1, S2, S3, S4, S5, C1, C3) |
| Regressão DEV (`run-dev.ts`) | 20/20 dentro das aceitáveis; 18/20 exatos (igual à v1.0) |
| Exemplos do Protocolo do Investidor | 6/6 PERIGO (incluído em `npm test`) |
| Integridade | 13 hashes da v1.0 conferidos no commit 344487d; 14 hashes da v1.1 conferidos na árvore |

Evidências: `evidence/ep031/unit-tests.json`, `dev-regression.json` e `mutation.json`. As evidências da EP-03 em `evidence/ep03/` não foram sobrescritas.

**Não medido:** desempenho da v1.1 no conjunto reservado (não reexecutado, por instrução). Não há nova taxa de detecção, de falsos positivos ou de abstenção para a v1.1.

## 5. Correções nos testes e no ambiente de verificação (transparência)

- **`shield.test.ts`:** o endereço "envenenado" da v1.0 tinha 38 dígitos hex e era aceito por um critério frouxo. Na v1.1 o critério exige formato válido, e o teste passou a usar 40 dígitos.
- **`secrets-evidence.test.ts`:**
  - Achado: o teste de schema das evidências estava **falhando desde o commit `e9cea12`**, porque `dev-metrics.json` e depois `eval-run.json` têm formato próprio do executor. O relatório de prontidão informou 244/244 com uma execução feita **antes** de `dev-metrics.json` ser adicionado, e a suíte não foi rodada de novo antes dos commits seguintes.
  - Correção: os dois arquivos agora são validados por estrutura mínima explícita e por sanitização, numa lista nominal. Não há exceção genérica.
- **`frozen-rules.test.ts`:** verifica a v1.0 contra o Git e a v1.1 contra o novo manifesto. Nenhum controle de integridade foi desabilitado.
- **`run-eval.test.ts`:**
  - O executor não mudou; os testes passaram a conferir a v1.0 contra o Git e a afirmar que a árvore v1.1 é recusada.
  - O caminho de sucesso com fixtures artificiais usa um stub íntegro declarado, e a recusa por regras alteradas continua testada.
- **`run-mutations.ts`:** dois padrões foram atualizados para o código novo e 7 mutantes foram acrescentados.

## 6. Arquivos modificados

- **Regras (congeladas na v1.1):**
  - `packages/core/src/heuristics/human-shield.ts`
  - `packages/core/src/heuristics/synthesis.ts`
  - `packages/core/src/tx/erc20.ts`
  - `packages/core/src/tx/lookalike.ts` (novo)
  - `packages/core/src/trust/subjects.ts`
  - `packages/core/src/trust/verify.ts`
  - `tools/dataset/ep03-adapter.ts`
- **Outros:**
  - `packages/core/src/index.ts`
  - `apps/web/src/result-view.tsx` (rótulo do novo estado)
- **Testes:**
  - `packages/core/test/hardening-v11.test.ts` (novo)
  - `packages/core/test/shield.test.ts`
  - `tools/test/frozen-rules.test.ts`
  - `tools/test/run-eval.test.ts`
  - `tools/test/secrets-evidence.test.ts`
- **Ferramentas:**
  - `tools/mutation/run-mutations.ts`
  - `tools/evidence/collect-ep031.ts` (novo)
- **Documentação:**
  - `docs/human-shield/CONGELAMENTO_rules-v1.1.md`
  - `CHANGELOG_rules-v1.0_v1.1.md`
  - seções v1.1 em `REGRAS.md` (Transaction Guard e Human Shield) e `POLITICA_SINTESE.md`
  - `docs/riscos.md` (R26 atualizado, R27 novo)
  - `docs/matriz-requisitos.md`

## 7. Congelamento da rules-v1.1

- **Commit:** `53857bc9fc26e1a367f00088d0cb995026b7a559` (árvore `51b3402d58ad2811e92a0596327f5ab3e9f170b2`), tag local `rules-v1.1-frozen`.
- **Manifesto:** `docs/human-shield/CONGELAMENTO_rules-v1.1.md`, com 14 arquivos (os 13 da v1.0 e `tx/lookalike.ts`).

## 8. Riscos e matriz

- **R26:** mitigado parcialmente pela v1.1.
- **R27 (novo):** a v1.1 não tem medição independente. Os mesmos 40 casos só serviriam como diagnóstico.
- **Matriz D01–D14:** os status não mudam. D04 continua CONCLUÍDO, com nota da v1.1. D11 continua **PARCIAL**, porque a eficácia da v1.1 não foi medida de forma independente. D08 continua CONCLUÍDO (avaliação da v1.0).

## 9. Commits locais e estado final do Git

| Commit | Conteúdo |
|---|---|
| `53857bc` | Código da rules-v1.1, testes, mutantes, manifesto (tag `rules-v1.1-frozen`) |
| (seguinte) | Evidências `evidence/ep031/`, changelog, documentação de regras, riscos, matriz e este relatório |

Branch `main`, nenhum remoto, árvore limpa após o commit de documentação. Tags locais: `rules-v1.0-frozen`, `ep03-eval-checkpoint` e `rules-v1.1-frozen`.

## 10. Pendências e próxima decisão

1. Decidir se haverá um **novo conjunto de avaliação independente** para medir a v1.1. Idealmente, com geração e rotulagem fora da família Claude e revisão humana.
2. Opcionalmente, uma **reexecução diagnóstica** da v1.1 nos 40 casos, rotulada como não independente. Não foi feita.
3. Revocação de urgência e autoridade e o alfabeto do código (C2) continuam em aberto.
