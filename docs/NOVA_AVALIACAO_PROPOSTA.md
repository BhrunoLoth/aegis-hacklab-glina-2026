# Proposta: integração da nova avaliação científica da rules-v1.3

**Situação:** proposta. O novo benchmark está sendo preparado por uma frente separada e **não foi acessado**. Nada aqui executa avaliação.

## 1. Princípios

- **Regras avaliadas:** **rules-v1.3**, congelada (commit `0f77322`, tag `rules-v1.3-frozen`, manifesto de 14 arquivos). Nenhuma alteração entre o congelamento e a execução, conferida por hash no próprio executor.
- **Casos excluídos:** o conjunto ep03-v1.0 (40 casos) e os casos de auditoria R32/AF **não** entram como avaliação independente.
- **Protocolo antes dos casos:** métricas, denominadores e regras de abstenção são registrados antes de qualquer contato com os casos.
- **Execução única, autorizada,** com hash do arquivo informado pelo participante e registro de toda tentativa.
- **Resultados por versão:** as métricas da v1.3 nunca substituem as da v1.0; as duas aparecem lado a lado, cada uma com seu escopo.

## 2. O que reaproveitar (já existe e foi testado)

| Componente | Reuso |
|---|---|
| `tools/dataset/run-eval.ts` (executor original) | **Não modificar.** Ele certifica só a v1.0 e recusa a árvore atual |
| Funções de cálculo (`computeMetrics`, `wilson`, `validateCaseSet`) | Reutilizar por importação num **executor novo** (`run-eval-v13.ts`), sem copiar |
| Protocolo `ep03-eval-protocol/1.0` | Base. Propõe-se a versão **1.1**, com as mesmas 16 métricas e mais as listadas abaixo |
| Escrita atômica e log TAP (R33) | Executor novo grava `eval-run.json` e `eval-attempts.jsonl` atomicamente, com log completo |

## 3. Protocolo proposto (`ep03-eval-protocol/1.1`)

- **Mantém:** matriz 3×4, sensibilidade global e condicional, não detecção, falsa tranquilização, alertas inadequados e preventivos, especificidade baseada em OK e em adequação (as duas), cobertura, abstenção por classe, adequação em ambíguos, acerto exato e aceitável, concordâncias por dimensão, Wilson 95%.
- **Acrescenta,** com pré-registro:
  - concordância dos **parâmetros transacionais** (o executor passa a gravar os parâmetros decodificados);
  - registro do **texto da justificativa** exibida, para verificar o invariante de divergência explícita (§6.1 dos critérios originais);
  - estratificação por **cenário-chave**: comunicado adulterado, autêntico com instrução invalidada por revogação, autêntico com pedido perigoso, aviso educativo e contradição;
  - relatório separado de **falsos positivos em avisos educativos**.
- **Exigências do modo final:** autorização literal, hash do arquivo, schema do benchmark novo (a definir pela frente de avaliação), contagem e split, regras v1.3 íntegras.

## 4. Ciclo proposto

1. A frente de avaliação entrega o **schema** e o **manifesto** (sem os casos). Implementar a validação e testar com fixtures artificiais.
2. Congelar o executor novo e o protocolo 1.1 (commit e hash).
3. Com autorização, rodar uma única vez e gravar a evidência bruta num commit separado, **antes** da análise.
4. Relatório com todos os erros, limitações (origem dos casos, independência, tamanho da amostra) e comparação **descritiva** com a v1.0, sem alegar significância.

## 5. Riscos

- Independência: quem gera e rotula os casos deve ser de outra família de modelos ou incluir revisão humana.
- Amostra pequena: intervalos largos.
- Tentação de ajustar regras depois do resultado. Qualquer ajuste vira v1.4, e a nova medição fica rotulada como não independente.
