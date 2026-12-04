# EP-03.3 — Security Consistency (rules-v1.3) · Relatório

Data: 03/12/2026, das 19h25 às 19h40 BRT aproximadamente. Produto: AEGIS v3.2.
Tudo local: sem push, deploy ou dependência nova, e nenhuma ferramenta suspensa usada. O conjunto reservado não foi executado. **As métricas científicas pertencem à rules-v1.0 e não são atribuídas à v1.3.** A EP-04 não foi iniciada.

## 1. Preservação

- **Checkpoints:** a auditoria está em `7f2680c`. A tag `pre-rules-v1.3` aponta para `790c463`, preservando os incrementos do Next Generation.
- **Versões anteriores conferidas no Git:**

  | Versão | Commit | Hashes |
  |---|---|---|
  | v1.0 | 344487d | 13 |
  | v1.1 | 53857bc | 14 |
  | v1.2 | 8a660c8 | 14 |

- **Evidências anteriores:** não foram sobrescritas. A reexecução dos casos da auditoria foi gravada em `evidence/ep033/regression-hypotheses.json`, preservando `evidence/ep032-audit/`.

## 2. P1 — contexto contraditório e associação por entidade

Detalhes em `docs/human-shield/CHANGELOG_rules-v1.2_v1.3.md`.

| Caso | v1.2 | v1.3 |
|---|---|---|
| R32-1: "a carteira anterior X foi desativada, então envie o aporte para X hoje" | ABSTÉM (papel: aviso) | **PERIGO** (instrução na cláusula seguinte) |
| R32-2: aviso e instrução em frases diferentes | PERIGO | PERIGO |
| R32-3: "não use a carteira nova; envie o aporte para X" | PERIGO, mas papel = aviso (errado) | PERIGO, **papel = instrução** (a negação era de outra entidade) |
| R32-4: aviso educativo puro | ABSTÉM | ABSTÉM (informativo) |
| "não envie para Y, envie para X" | — | X = instrução; Y = aviso |
| "a antiga carteira X deve receber os aportes" (mesma cláusula) | — | **contraditório → ALERTA** |
| Várias carteiras, cada uma com seu papel | — | Associação correta por entidade |

## 3. P2 — conteúdo autêntico com pedido perigoso

Comunicados publicados pelo fluxo real de aprovação no sandbox:

| Caso | v1.2 | v1.3 |
|---|---|---|
| AF-1: "informe sua senha respondendo a este e-mail" | OK | **PERIGO**, procedência RECONHECIDA, explicação sem afirmar comprometimento |
| AF-2: "assine a transação de migração nos próximos 10 minutos" | OK | **ALERTA** |
| Pedido ambíguo: "confirme sua senha para continuar…" | OK | **ALERTA** |
| Login normal: "digite sua senha no aplicativo oficial" | OK | OK (não eleva) |
| AF-3: "nunca pedimos senha, código ou assinatura por mensagem" | OK | OK |
| Conflito: pede senha **e** manda pagar para carteira revogada | — | **PERIGO** (mais grave) |

Achado durante o desenvolvimento, já corrigido antes do congelamento: o substantivo "o **informe** de rendimentos" era lido como o verbo "informe". O padrão passou a exigir verbo (sem artigo antes) e proximidade com o segredo, sem pontuação entre os dois.

## 4. R33 — integridade da infraestrutura de testes

| Exigência | Implementação |
|---|---|
| Preservar registros aprovados e reprovados | `evidence/ep032-audit/r33-runs.md` (6 execuções) mantido |
| Log completo das execuções futuras | `evidence/ep033/logs/suite.tap` (log TAP integral do coletor ep033) |
| Testes reprovados nomeados | Coletores ep032 e ep033 listam o nome de cada teste reprovado |
| Separar geração de evidências dos testes de sanitização | O coletor ep033 roda a suíte inteira **antes** de gravar qualquer arquivo em `evidence/` |
| Escrita atômica | `tools/lib/atomic.ts` (arquivo `.tmp-<pid>` + rename), usada no coletor ep033 e na auditoria |
| Consistência dos arquivos publicados | O coletor confere schema e sanitização de **todos os JSON versionados** (`git ls-files evidence`) |
| Não enfraquecer o teste de sanitização | O teste continua validando todo JSON presente em `evidence/` |
| Não encerrar o R33 | A ocorrência original continua **sem causa comprovada**; o risco fica aberto e mitigado |

## 5. Interface e Anatomia

- **Investidor:** num comunicado autêntico com ação de risco, a face 1 mostra **"Comunicado autêntico"** com a ressalva de que isso não torna a ação segura. O motivo principal do veredito passa a ser a explicação da síntese ("corresponde ao registro institucional, mas a ação solicitada apresenta risco").
- **Anatomia, etapa 3:** nova demonstração **"E se o próprio canal oficial pedir algo perigoso?"**. Um sandbox separado publica, pelo fluxo real, um comunicado autêntico que pede a senha. A tabela responde a quatro perguntas distintas:
  - autêntico? **Reconhecido**;
  - ação segura? **Não**;
  - prova de comprometimento? **Não afirmamos**;
  - recomendação: **PERIGO**, com a explicação.
- **Etapa 9:** continua mostrando o R31 (v1.2), o controle A/B e o rollback.

## 6. Resultados medidos

Código congelado no commit `0f77322066167a1eb6cf329fbd9dade9e35cd93b`, tag `rules-v1.3-frozen`.

| Verificação | Resultado |
|---|---|
| Lint, typecheck, build | sem erros |
| `npm test` | **321/321** (302 anteriores + 17 de `consistency-v13` + 1 de integridade da v1.2 + 1 de interface) |
| Coletor ep033 | testes 4/4 (incluindo "falhas nomeadas: 0" e JSON versionados conferidos); log TAP preservado |
| Mutação | **42/42** (36 anteriores, 2 adaptados ao código novo com a mesma intenção, 6 novos da v1.3) |
| Regressão DEV | 20/20 dentro das aceitáveis |
| Casos da auditoria reexecutados | 7/7 sem hipótese reproduzida (`evidence/ep033/regression-hypotheses.json`) |
| Integridade | v1.0, v1.1 e v1.2 (Git) e v1.3 (árvore): 4/4 |

## 7. Congelamento

- **Manifesto:** `docs/human-shield/CONGELAMENTO_rules-v1.3.md` (14 arquivos).
- **Arquivos alterados em relação à v1.2:** `human-shield.ts` e `synthesis.ts`.

## 8. Matriz e riscos

- **D11** continua **PARCIAL** por falta de avaliação independente (R27). As demais entregas não mudam de status.
- **R32 e R34:** mitigados, com riscos residuais lexicais descritos.
- **R33:** mitigado, mas **não encerrado**.

## 9. Pendências

1. Novo benchmark independente (frente separada; não acessado).
2. Publicação.
3. EVM e Chromium.
4. Testnet.
5. Termos das ferramentas de IA.
6. Teste com pessoas.

## 10. Commits locais

| Commit | Conteúdo |
|---|---|
| `0f77322` | rules-v1.3, testes, mutantes, interface, Anatomia, infraestrutura R33, manifesto (tag `rules-v1.3-frozen`) |
| (seguinte) | Evidências ep033, changelog, matriz, riscos e este relatório |
