# EP-03.2 — Trust Consistency Hardening (rules-v1.2) · Relatório

Data: 03/12/2026, das 17h39 às 17h55 BRT aproximadamente. Produto: AEGIS v3.2.
Tudo local: sem push, deploy ou dependência nova; nenhuma ferramenta suspensa usada. O conjunto reservado não foi executado. **As métricas científicas pertencem à rules-v1.0 e não são atribuídas à v1.2.** A EP-04 não foi iniciada.

## 1. Pré-verificações e preservação

| Item | Resultado |
|---|---|
| HEAD e Git | `b2c3b74`, árvore limpa |
| Checkpoint | Tag local `excellence-checkpoint` |
| rules-v1.0 | 13 hashes conferidos contra o commit 344487d |
| rules-v1.1 | 14 hashes conferidos contra o commit 53857bc (manifesto inalterado) |
| Evidências anteriores | Preservadas; as novas estão em `evidence/ep032/` |

## 2. Causa raiz do R31 e auditoria

Detalhes em `docs/human-shield/CHANGELOG_rules-v1.1_v1.2.md`. Em resumo:
- A v1.1 devolvia OK **incondicionalmente** em dois caminhos: comunicado reconhecido (código) e mensagem idêntica a comunicado. Os indícios eram exibidos, mas não decidiam.
- A auditoria achou um **terceiro** caminho de compensação: carteira reconhecida ignorava pressão forte no contexto, como um pedido de senha.
- Os demais caminhos não permitem compensação: URL, transação, comunicado revogado ou não reconhecido, e atualidade local, que leva ressalva obrigatória.

## 3. Correção (rules-v1.2)

- **`walletRole`:** diferencia instrução de pagamento, solicitação de autorização, aviso ou orientação de revogação e menção (contexto insuficiente). Analisa só as frases que citam a carteira, e o aviso prevalece.
- **`TEC-CARTEIRA-CANCELADA`:** gravidade conforme o papel: alta para instrução ou autorização, média para menção, informativa para aviso coerente com o registro.
- **`authenticatedFloor`:** no conteúdo autêntico, a revogação autenticada prevalece. Instrução ou autorização para carteira revogada dá PERIGO; menção ou link cancelado dá ALERTA. A procedência continua RECONHECIDA, preservando a autenticidade histórica.
- **Carteira reconhecida:** o contexto com sinal forte eleva a recomendação.
- **Sem pontuação agregada:** a saída é sempre o máximo entre pisos, nunca uma soma que compense.

### Invariantes garantidos e onde são testados

| Invariante | Teste |
|---|---|
| Autenticidade não implica segurança | `consistency-v12`: comunicado autêntico depois da revogação → PERIGO |
| Assinatura válida não implica atualidade | `consistency-v12`: carteira reconhecida tem `freshness = NOT_CONFIRMED_LOCAL`; a interface mostra a ressalva (`web-xss`) |
| Registro reconhecido não implica autorização adequada | `consistency-v12` (transferência para carteira revogada → PERIGO); `hardening-v11` |
| Ausência de sinais não implica ausência de fraude | Interface: "Nenhum sinal pelas regras", com a ressalva; "Não analisado" sem texto (`web-xss`) |
| Atualidade desconhecida ≠ confirmada | Face 2 em tom próprio (`web-xss`) |
| Revogação autenticada prevalece | `consistency-v12`, `sandbox` |
| Indeterminado nunca aprova | `consistency-v12` (contexto tranquilizador continua ≠ OK), `hardening-v11` |
| Educativo ≠ solicitação financeira | `consistency-v12` (aviso sem sinal alto, sem PERIGO), `walletRole` |

## 4. Anatomia de uma fraude, atualizada

A etapa 9 ganhou a tabela **"O mesmo comunicado oficial, antes e depois da revogação"**, com resultados reais do núcleo calculados no navegador sobre os registros v1 e v2 do sandbox:
1. Comunicado autêntico (v1).
2. Carteira reconhecida (v1).
3. Revogação autenticada (etapas 7 e 8).
4. Comunicado continua autêntico (v2).
5. Instrução deixa de ser adequada (carteira cancelada, sinal forte).
6. Recomendação muda de OK para PERIGO.
7. Reapresentação do registro v1 é recusada (rollback).

## 5. Resultados medidos (commit `8a660c86bd0915a450b83884dbf7aea79c192819`)

| Verificação | Resultado |
|---|---|
| Lint e typecheck | sem erros |
| `npm test` | **300/300** (282 anteriores + 17 de consistência + 1 de integridade da v1.1) |
| Testes de consistência (`consistency-v12.test.ts`) | 17/17 |
| Mutação | **36/36** (31 anteriores + 5 da v1.2) |
| Regressão DEV | 20/20 dentro das aceitáveis |
| Integridade | v1.0 (Git) 13/13, v1.1 (Git) 14/14, v1.2 (árvore) 14/14 |
| Build | OK |
| Evidências | `evidence/ep032/unit-tests.json` (3/3), `dev-regression.json` (20/20), `mutation.json` (36/36) |

**Transparência (R33):** a primeira execução do coletor registrou 299/300, com uma falha intermitente não identificada. Quatro execuções seguintes deram 300/300, e a evidência versionada é da execução 300/300. A suspeita é sensibilidade a tempo no teste de carga D12.

Cenários testados, conforme pedido:

| Cenário | Resultado |
|---|---|
| Comunicado reconhecido com instrução para carteira revogada | PERIGO; autenticidade preservada |
| Comunicado reconhecido com carteira válida | OK |
| Comunicado educativo que menciona carteira revogada | Sem sinal alto; não é PERIGO |
| Revogação legítima de permissão (`approve(0)` ao contrato registrado) | OK |
| Atualidade desconhecida | Declarada (`NOT_CONFIRMED_LOCAL`) |
| Ausência de mensagem | Sem indícios; interface mostra "Não analisado" |
| Contexto ambíguo (só o endereço) | ALERTA |
| Tentativa de rollback | `REGRESSION_DETECTED` |
| Conflito entre dimensões | Carteira reconhecida + pedido de senha → PERIGO; transação indeterminada + contexto tranquilizador ≠ OK |
| Isolamento sandbox × produto | Já coberto por `sandbox.test.ts`, mantido |

## 6. Congelamento

- **Commit:** `8a660c86bd0915a450b83884dbf7aea79c192819` (árvore `c0b5aa4a…`), tag local `rules-v1.2-frozen`.
- **Manifesto:** `docs/human-shield/CONGELAMENTO_rules-v1.2.md` (14 arquivos).
- **Arquivos alterados em relação à v1.1:** `heuristics/human-shield.ts` e `heuristics/synthesis.ts`. Os demais 12 permanecem idênticos.

## 7. Matriz e riscos

- **D11** continua **PARCIAL**, sem medição independente. D04 e as demais entregas não mudam de status. `MATRIZ_COBERTURA_D10.md` foi atualizada.
- **R31:** mitigado na v1.2.
- **R32 (novo):** limites lexicais de `walletRole`.
- **R33 (novo):** teste intermitente.
- **R27** continua aberto, agora cobrindo a v1.2.

## 8. Roteiro de homologação do cenário corrigido

Execute `npm run preview:web` e abra **http://127.0.0.1:4321/#/anatomia**.

1. **Etapa 1:** "Conferir com o AEGIS" → PERIGO, comparação "Divergência real".
2. **Etapa 2:** "Verificar assinatura" → Reconhecido; "Adulterar 1 byte" → Registro inválido.
3. **Etapa 6:** os dois ataques → recusados, com motivos.
4. **Etapa 7:** "Assinar como aprovador" → verificação aprovada, digest exibido.
5. **Etapa 8:** "Publicar versão 2" → faixa v1 (carteira ativa) → v2 (CANCELADA).
6. **Etapa 9:** "Reverificar a carteira". Confira na tabela:
   - autenticidade: Reconhecido nas duas colunas;
   - carteira: Reconhecido → Cancelado;
   - instrução: "Sim" → "Não: orienta enviar para carteira cancelada";
   - recomendação: **OK → PERIGO**.
7. **Etapa 9:** "Reapresentar o registro v1" → recusado como retrocesso de versão.
8. **Painel lateral:** carteira oficial Cancelado; imitadora Não reconhecido.
9. "Reiniciar com novas chaves" e repetir: a autoridade muda (outro endereço) e o resultado se repete.

No verificador (`#/`), cole como mensagem um texto que cite a carteira oficial do sandbox. Isso não se aplica ao registro de demonstração do produto, cuja carteira continua ativa; os cenários de carteira revogada estão cobertos por testes automatizados.

## 9. Commits locais

| Commit | Conteúdo |
|---|---|
| `8a660c8` | rules-v1.2, testes, mutantes, Anatomia, manifesto (tag `rules-v1.2-frozen`) |
| (seguinte) | Evidências `ep032`, changelog, matriz, riscos, documentação das regras e este relatório |

Branch `main`, sem remoto, árvore limpa após o commit de documentação. Próximo passo, a decidir pelo participante: avaliação independente da v1.2.
