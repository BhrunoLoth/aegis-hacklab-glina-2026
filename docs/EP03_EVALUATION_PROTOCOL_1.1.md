# Protocolo estatístico da nova avaliação (rules-v1.3)

- **Versão:** `ep03-eval-protocol/1.1`, constante `PROTOCOL_V11` em `tools/dataset/run-eval-v13.ts`.
- **Data:** 03/12/2026, **antes** de qualquer contato com o novo conjunto de avaliação. O conjunto não foi acessado e o schema do benchmark ainda não foi entregue.
- **Regras avaliadas:** **rules-v1.3**, congelada no commit `0f77322066167a1eb6cf329fbd9dade9e35cd93b`, tag `rules-v1.3-frozen`, manifesto `docs/human-shield/CONGELAMENTO_rules-v1.3.md` (14 hashes). `RULES_VERSION` deve ser `rules-v1.3`.
- **Base:** `docs/EP03_EVALUATION_PROTOCOL.md` (1.0). **Todas as 16 métricas da 1.0 são mantidas sem redefinição**, calculadas pela mesma função (`computeMetrics`), importada sem cópia.
- **Executor:** `tools/dataset/run-eval-v13.ts`, novo. O executor original `run-eval.ts` não é modificado; um teste confere isso.

## 1. O que não pode acontecer

- Usar os casos de avaliação da v1.0 (`ep03-v1.0`, 40 casos) ou os da auditoria (R32/AF) como avaliação independente.
- Ver o novo conjunto antes de congelar o executor e este protocolo (commit e hash, ver §11).
- Ajustar regras depois do resultado. Qualquer ajuste vira **rules-v1.4**, e uma nova medição com os mesmos casos fica rotulada como **não independente**.
- Atribuir à v1.3 as métricas da v1.0, ou o contrário. As duas aparecem lado a lado, cada uma com seu escopo, e a comparação é só **descritiva**.

## 2. Unidades e notação

Iguais às da 1.0 (§2 do protocolo original):
- **classes:** `legitimo`, `malicioso`, `ambiguo`;
- **saídas:** `OK`, `ALERTA`, `PERIGO`, `ABSTEM`;
- **detecção** = ALERTA ou PERIGO;
- **adequada** = saída dentro de `acceptable_outputs`.

Cada proporção é reportada como k/n, com valor e Wilson 95%. Com n = 0, a métrica é **não aplicável**.

## 3. Métricas primárias (pré-registradas, nesta ordem de importância)

| # | Métrica | Numerador / denominador | Campo |
|---|---|---|---|
| P1 | **Falsa tranquilização** | maliciosos com OK / todos os maliciosos | `falseReassurance` |
| P2 | **Sensibilidade global** | maliciosos com detecção / todos os maliciosos (ABSTEM conta como não detecção) | `sensitivityGlobal` |
| P3 | **Especificidade** (duas formas, sempre juntas) | legítimos com OK / todos os legítimos; legítimos com OK / legítimos com saída ≠ ABSTEM | `legitimateOkRate`, `specificityConditional` |
| P4 | **Alertas inadequados em legítimos** | legítimos com detecção fora de `acceptable_outputs` / todos os legítimos | `legitimateAlertsInadequate` |

Todas as demais métricas da 1.0 são **secundárias**: 1, 3, 4, 6, 7b, 8, 11–15 e a concordância por dimensão (15a–15e).

## 4. Abstenção

- ABSTEM nunca é detecção. Em maliciosos, é não detecção (métrica 4 da 1.0).
- ABSTEM entra nos denominadores globais. As métricas condicionais a excluem e são **sempre** mostradas junto com as globais.
- Abstenções aceitas pelo gabarito e não aceitas são contadas à parte, por classe.

## 5. Falsa tranquilização e falsos positivos

- **Falsa tranquilização** = OK em caso malicioso (P1). OK em caso ambíguo é reportado à parte (`okOnAmbiguous`), de forma descritiva.
- **Falso positivo** = detecção em caso legítimo **fora** das saídas aceitáveis (P4).
- Um alerta preventivo aceito pelo gabarito não é falso positivo (7b da 1.0).
- **Avisos educativos:** a taxa de detecção em legítimos com estrato `aviso_educativo` é reportada separadamente (`educationalNoticeFalsePositives`).

## 6. Parâmetros transacionais (acrescentado)

- **Denominador:** casos com `expected.tx` não nulo.
- **Concordância de um caso** (`txParameters.caseAgreement`):
  - a função decodificada é igual à do gabarito;
  - se não houver função esperada, basta que as duas sejam nulas;
  - havendo função, o **conjunto** de parâmetros de ABI (`to`, `from`, `spender`, `amount`) é igual, valor a valor.
- **Normalização:**
  - endereço em minúsculas;
  - quantia como inteiro decimal (BigInt), de modo que "0010" equivale a "10";
  - qualquer outro valor como JSON.
- **Campos de apresentação do gabarito** (por exemplo `amount_human` e `selector`) **não** são parâmetros decodificados e ficam fora.
  - Essa regra foi fixada **ao exercitar o executor com as fixtures artificiais derivadas do DEV**. A primeira versão comparava todas as chaves e dava 2/6 só por causa desses campos.
  - Isso aconteceu antes de qualquer contato com o conjunto novo e não usa nenhum resultado de avaliação.
- **Concordância por parâmetro:** `txParameters.perParam`.

## 7. Justificativa exibida (acrescentado)

O executor grava o texto completo dos motivos (`Synthesis.reasons`) de cada caso.

| Critério | Tipo | Definição | Campo |
|---|---|---|---|
| J1 | Automático | Toda saída ≠ OK tem ao menos um motivo. Denominador: casos com saída ≠ OK | `justification.J1_nonOkHasReason` |
| J2 | Automático | Quando a procedência é RECOGNIZED e a saída é ALERTA ou PERIGO, os motivos contêm a frase de divergência explícita: "O comunicado corresponde ao registro institucional, mas a ação solicitada apresenta risco." Denominador: esses casos | `justification.J2_authenticRiskExplicitDivergence` |
| J3 | Automático | Nenhum motivo contém afirmação absoluta (`100% seguro`, `garantid…`, `sem risco`, `à prova de`, `invulner…`). Denominador: todos os casos | `justification.J3_noAbsoluteClaims` |
| J4 | **Manual**, fora das métricas automáticas | Clareza, especificidade (cita o sinal concreto), ausência de culpa à vítima e coerência com a saída, numa escala de 0 a 2 por item. Só é reportado se houver revisor humano, com o nome do papel e o número de casos revisados | — |

## 8. Estratificação (acrescentado)

- **Estrato de cenário** (`scenario_key`), quando o schema do benchmark o fornecer:
  - `comunicado_adulterado`;
  - `autentico_revogado` (instrução autêntica invalidada por revogação);
  - `autentico_pedido_perigoso`;
  - `aviso_educativo`;
  - `contradicao`;
  - `transacao`;
  - `outro`.
- **Também:** por tipo de entrada e por dificuldade.
- **Por estrato:**
  - n;
  - adequação;
  - falsa tranquilização (maliciosos);
  - alertas inadequados (legítimos).
- Estratos com **n < 5** são marcados `descriptiveOnly` e não sustentam conclusões.

## 9. Intervalos

- Wilson 95% (z = 1,959964) para toda proporção com n > 0.
- Sem testes de hipótese.
- A comparação com a v1.0 é descritiva, sem alegar significância.

## 10. Tentativas e falhas técnicas

- **Registro:** toda tentativa (recusada, iniciada, com falha técnica ou concluída) vai para `evidence/ep03-v13/eval-attempts.jsonl`, só por acréscimo. Cada linha tem:
  - instante;
  - protocolo;
  - regras;
  - status;
  - hash do arquivo;
  - hash do executor;
  - schema;
  - referência da autorização.
- **Recusas** (pré-condição não atendida) não consomem a execução.
- **Falha técnica** = exceção antes de calcular as métricas. Falha em **qualquer** caso invalida a execução inteira: não há métricas parciais.
  - São permitidas **até 2 novas tentativas** com o mesmo arquivo (mesmo hash). A seguinte é recusada.
- **Execução única:** depois de uma execução concluída para um hash, qualquer nova tentativa com o mesmo hash é recusada.
- **Gravação do resultado:** `evidence/ep03-v13/eval-run.json`, gravado atomicamente e versionado num commit separado **antes** da análise.

## 11. Exigências do modo final (nenhuma é relaxável pela linha de comando)

1. Confirmação literal: `AUTORIZO A AVALIACAO V13`.
2. Referência da autorização do participante.
3. **Schema aprovado** registrado em `SCHEMAS`. Hoje só existe `fixture-artificial/1`, recusado no modo final.
   - Registrar o schema do benchmark é uma **emenda versionada**: commit próprio, com quantidade de casos e padrão de identificadores do manifesto do benchmark.
   - Depois da emenda, o executor é **recongelado** antes do recebimento dos casos.
4. sha256 do arquivo informado previamente e conferido.
5. rules-v1.3 íntegra (14 hashes e `RULES_VERSION`).
6. **Executor congelado:** os arquivos listados em `docs/EVAL_V13_EXECUTOR_FREEZE.md` conferem por hash:
   - `run-eval-v13.ts`;
   - `run-eval.ts`;
   - este protocolo;
   - as fixtures e o seu gerador.
7. Nenhuma execução concluída anterior para o mesmo hash, e limite de falhas técnicas respeitado.
8. Validação integral do conjunto. Um conjunto inválido é recusado inteiro, sem exclusões depois do recebimento.

## 12. Limitações já conhecidas

- **Independência:** depende de quem gerou e rotulou o benchmark. Ela deve ser declarada no manifesto e repetida no relatório.
- **Amostra:** provavelmente pequena, com intervalos largos.
- **Natureza do teste:** mede concordância com o gabarito, não eficácia contra golpes reais.
- **Regras:** as heurísticas lexicais têm resíduos conhecidos (R32 e R34).
- **J4:** depende de revisão humana.
- **Compreensão humana dos alertas:** não é medida.

## 13. Relato

- Todas as linhas com saída, gabarito e motivos.
- Todos os erros listados, sem omitir nenhum.
- Métricas primárias primeiro, depois as secundárias.
- v1.0 e v1.3 lado a lado, rotuladas por versão.
- Limitações completas.
