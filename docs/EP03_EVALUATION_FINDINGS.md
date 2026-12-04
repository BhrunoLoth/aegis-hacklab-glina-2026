# EP-03 — Achados metodológicos e de segurança da avaliação

Documento separado do resultado. O resultado original (`evidence/ep03/eval-run.json`, commit `2297317`) é preservado sem alteração.
**Nenhuma correção foi aplicada.** Qualquer correção de regra exige uma nova versão identificada, e uma nova medição com o mesmo conjunto será rotulada "após observação do eval" (não independente).

## A. Achados de segurança do produto (para uma versão futura)

| ID | Achado | Caso | Impacto | Correção sugerida (não aplicada) |
|---|---|---|---|---|
| S1 | A detecção de envenenamento de endereço (mesmo início e fim de uma carteira registrada) existe para entradas do tipo carteira, mas **não é aplicada ao destino de `transfer`** no Transaction Guard | EVAL-29 | Transferência para endereço envenenado recebe só ATENÇÃO (ALERTA) em vez de PERIGO. Ainda é detectada, mas com severidade menor | Aplicar `walletIndicators` ao destinatário e ao spender no Transaction Guard |
| S2 | `transferFrom` com `from` ≠ remetente é PERIGO quando o destino não está registrado, **mesmo que o destino seja o próprio remetente** | EVAL-39 | Excesso de severidade (falso alarme) num caso ambíguo | Diferenciar "terceiro puxando para destino desconhecido" de "terceiro pagando ao próprio investidor" |
| S3 | Carteiras citadas no texto de uma mensagem não são conferidas contra o registro (os indicadores de carteira só rodam na entrada do tipo carteira) | EVAL-25 | Fraude de tom neutro com carteira não registrada resulta em ABSTÉM (não detecção) | Extrair endereços do texto e verificar procedência como na entrada de carteira |
| S4 | A regra de credenciais não cobre pedidos de "código de N dígitos" em linguagem falada | EVAL-23 | Golpe por voz resulta em ABSTÉM | Ampliar o vocabulário com novo teste DEV, em nova versão |
| S5 | O contexto textual de transações INDETERMINADAS não elevou o risco em formulações como "migração obrigatória… aprove" ou "apenas confirme" | EVAL-30, EVAL-31 | Golpe com contrato ou função desconhecidos resulta em ABSTÉM | Revisar a regra de pressão para assinar; considerar ALERTA para INDETERMINADO com qualquer pedido de assinatura |

## B. Achados de conformidade com o dataset

| ID | Achado | Caso(s) |
|---|---|---|
| C1 | A normalização de texto prevista no dataset (CRLF→LF, trim das extremidades, código insensível a caixa) **não foi implementada**. O produto devolve DIVERGENT em vez de NORMALIZED_EQUAL | EVAL-08 |
| C2 | O alfabeto do produto (Crockford Base32: inclui 0 e 1, sem I/L/O/U, com correção de digitação O→0 e I/L→1) difere do alfabeto do dataset (sem 0, 1, I, L, O, U). O "I" foi convertido em "1" e o código, buscado: o resultado é NOT_FOUND em vez de MALFORMED | EVAL-38 |
| C3 | O tratamento de negação não cobre a descrição de golpes de terceiros em comunicados oficiais ("mensagens falsas … pedindo assinatura … Não assine") e gera um indício falso de pressão para assinar | EVAL-09, EVAL-32 |
| C4 | Há três divergências deliberadas de critério entre a política do produto e o gabarito: `approve(0)` para spender desconhecido (produto: ATENÇÃO; dataset: CONFORME), mensagem neutra só com link oficial (produto: ABSTÉM; dataset: OK) e URL oficial com parâmetros (produto: ALERTA; dataset: OK/ABSTÉM). Elas foram contadas como erro, sem reclassificação | EVAL-12, EVAL-14, EVAL-05 |

## C. Achados metodológicos

| ID | Achado |
|---|---|
| M1 | **Duas definições de especificidade condicional.** O protocolo 1.0 (item 9, pedido pelo participante) usa OK / legítimos não abstidos (9/13). O `CRITERIOS_CLASSIFICACAO.md` original usa adequados / legítimos sem abstenção não aceita (10/13). As duas foram reportadas, sem substituir uma pela outra |
| M2 | O executor congelado não grava os parâmetros decodificados nem o texto das justificativas. Por isso, "parâmetros exatos (bigint)" ficou **não medido** e o invariante "alerta explícito de texto divergente" ficou **parcialmente verificado** (estado DIVERGENT e saída PERIGO medidos; a frase exibida não) |
| M3 | O DEV teve 20/20 dentro das aceitáveis e a avaliação 31/40, sinal de **sobreajuste aos 20 casos DEV**. O DEV era pequeno e as regras foram ajustadas com ele |
| M4 | O `eval-attempts.jsonl` registra o caminho absoluto local do arquivo de resultado (contém o nome do usuário do Windows, "Usuario"). Foi preservado sem edição, por ser registro bruto. Não contém segredo |
| M5 | Só três arquivos do ZIP foram extraídos (`eval.jsonl`, `MANIFESTO.sha256`, `CRITERIOS_CLASSIFICACAO.md`). Os demais (METODOLOGIA, PROTOCOLO_ROTULAGEM, README, resumos CSV, ferramentas Python, relatório de validação) não foram lidos. Possíveis exigências contidas apenas neles **não foram verificadas** |
| M6 | Os textos completos dos casos reservados foram lidos depois da execução, só para a análise de erros. Eles não foram copiados para o repositório nem para o pacote. Este relatório cita trechos curtos para explicar as causas dos erros |
