# Protocolo estatístico da avaliação EP-03

- **Versão:** `ep03-eval-protocol/1.0` (constante `PROTOCOL_VERSION` em `tools/dataset/run-eval.ts`).
- **Data:** 03/12/2026, **antes** de qualquer contato com o conjunto de avaliação.
- **Regras avaliadas:** congeladas no commit `344487d168d6d72c604d3b0aeaec7814f74bf2a6`.
- **Dataset:** ep03-v1.0, sem alterações. O conjunto de avaliação tem 40 casos `EVAL-nn` e split `eval`.

## 1. Origem e revisão do protocolo

- **Pré-registro original** (congelado em `docs/human-shield/POLITICA_SINTESE.md`, commit 344487d):
  - detecção positiva = ALERTA ou PERIGO;
  - ABSTEM em caso malicioso = não detecção na taxa global;
  - sensibilidade e especificidade também condicionadas a casos sem abstenção, com denominadores explícitos.
- **Revisão 1.0** (pedida pelo participante na preparação da avaliação, depois da revisão metodológica do ChatGPT): acrescenta as métricas 4–16 abaixo e os intervalos de Wilson.
  - **Nenhuma métrica original foi removida ou redefinida.** As definições originais correspondem às métricas 2, 3 e 9.
  - A revisão não usa nenhum resultado de avaliação: o conjunto não foi acessado.
- **O dataset v1.0 não foi alterado.** Os casos DEV continuam byte a byte iguais (`DEV_ORIGINAIS.sha256`).

## 2. Unidades e notação

- Classes (rótulo do gabarito): `legitimo`, `malicioso`, `ambiguo`.
- Saídas do produto: `OK`, `ALERTA`, `PERIGO`, `ABSTEM`.
- **Detecção** = saída ALERTA ou PERIGO.
- **Adequada** = saída contida em `expected.acceptable_outputs` do caso.
- Cada proporção é reportada como k/n, valor e intervalo de Wilson de 95%. **Com n = 0, a métrica é "não aplicável"** (valor e intervalo nulos), nunca 0 nem 100%.

## 3. Métricas

| # | Métrica | Definição (numerador / denominador) | Campo no resultado |
|---|---|---|---|
| 1 | Matriz de confusão 3×4 | Contagem bruta rótulo × saída (12 células) | `confusionMatrix` |
| 2 | Sensibilidade global | maliciosos com detecção / todos os maliciosos | `sensitivityGlobal` |
| 3 | Sensibilidade condicional | maliciosos com detecção / maliciosos com saída ≠ ABSTEM | `sensitivityConditional` |
| 4 | Não detecção global | maliciosos com OK ou ABSTEM / todos os maliciosos | `nonDetectionGlobal` |
| 5 | Falsa tranquilização | maliciosos com OK / todos os maliciosos | `falseReassurance` |
| 6 | Alertas em legítimos (bruta) | legítimos com detecção / todos os legítimos | `legitimateAlertRateRaw` |
| 7 | Alertas inadequados em legítimos | legítimos com detecção **fora** de `acceptable_outputs` / todos os legítimos | `legitimateAlertsInadequate` |
| 7b | Alertas preventivos aceitos | legítimos com detecção **dentro** de `acceptable_outputs` (contagem) | `legitimateAlertsPreventiveAccepted` |
| 8 | Respostas adequadas por classe | casos da classe com saída adequada / casos da classe | `perClass[c].adequate` |
| 9 | Especificidade condicional | legítimos com OK / legítimos com saída ≠ ABSTEM | `specificityConditional` |
| 10 | OK entre todos os legítimos | legítimos com OK / todos os legítimos | `legitimateOkRate` |
| 11 | Cobertura e abstenção por classe | (≠ ABSTEM) / classe e ABSTEM / classe, com abstenções aceitas e não aceitas contadas à parte | `perClass[c].coverage`, `.abstention`, `.abstentionAccepted`, `.abstentionNotAccepted` |
| 12 | Adequação em ambíguos | ambíguos com saída adequada / todos os ambíguos | `ambiguousAdequacy` |
| 13 | Acerto exato | saída = `expected.output` / todos os casos | `exactAccuracy` |
| 14 | Acerto dentro das aceitáveis | saída adequada / todos os casos | `acceptableAccuracy` |
| 15a | Concordância de procedência | igual a `expected.provenance`, sobre todos os casos e sobre os aplicáveis (gabarito ≠ NAO_APLICAVEL) | `agreement.provenance` |
| 15b | Busca de código | idem para `code_lookup` | `agreement.codeLookup` |
| 15c | Comparação de mensagens | idem para `text_match` | `agreement.messageComparison` |
| 15d | Indícios de engenharia social | conjunto idêntico / todos os casos; e micro-precisão e micro-revocação por categoria (VP, FP, FN) | `agreement.seIndicatorsExactSet`, `.seIndicatorsMicro` |
| 15e | Risco transacional | risco igual / casos com `expected.tx` ≠ null (mapeamento CONFORME↔BAIXO); função decodificada à parte | `agreement.txRisk`, `.txFunction` |
| 16 | Intervalo de Wilson 95% | z = 1,959964; aplicado a toda proporção com n > 0 | `wilson95` |

## 4. Regras de interpretação

- **Alerta preventivo justificável ≠ falso positivo de fraude.** Um ALERTA ou PERIGO em caso legítimo cuja saída consta em `acceptable_outputs` entra em 7b, não em 7. A métrica 6 mostra o total bruto, para transparência.
- **Abstenções nunca contam como respostas não abstidas.** Isso vale também quando ABSTEM é aceita pelo gabarito: elas saem dos denominadores condicionais (3 e 9) e aparecem em 11.
- Em maliciosos, ABSTEM sempre é não detecção (métrica 4). O schema não permite ABSTEM como saída aceitável para maliciosos.
- Os casos ambíguos não entram em sensibilidade nem em especificidade. Eles são avaliados só por adequação (8 e 12).
- Concordâncias em 15 descrevem fidelidade às dimensões. Elas não são métricas de detecção.
- Com 40 casos, os intervalos são largos (por exemplo, 0/40 tem limite superior de 8,8%). Nenhuma métrica será apresentada como eficácia contra golpes reais.

## 5. Exigências do executor no modo final (não relaxáveis por parâmetro)

1. Confirmação literal `AUTORIZO A AVALIACAO EP03` e referência da autorização do participante.
2. SHA-256 do arquivo igual ao informado em `--expected-sha256`.
3. Os 13 hashes congelados conferem (`docs/human-shield/CONGELAMENTO.md`).
4. Schema de cada caso validado (espelho de `case.schema.json`, sem dependência nova): `dataset_version = ep03-v1.0`, `split = eval`, exatamente 40 casos, ids `EVAL-nn`, nenhum identificador nem entrada duplicada.
5. O classificador recebe só `{ id, input_type, input }`. O gabarito é usado depois, só para pontuar.
6. Cada tentativa é registrada em `evidence/ep03/eval-attempts.jsonl` com o status RECUSADA, INICIADA, FALHA_TECNICA ou CONCLUIDA. O resultado vai para `evidence/ep03/eval-run.json`, sem o texto das entradas.

O modo `--dev` aplica as mesmas métricas aos 20 casos DEV, com exigências próprias (split dev, 20 casos, ids DEV-nn), e é rotulado DESENVOLVIMENTO. As funções de cálculo são testadas com fixtures artificiais (`tools/test/run-eval.test.ts`), sem relaxar o modo final.

## 6. Depois da avaliação

- Os resultados são reportados integralmente, com cada falso positivo, não detecção e abstenção analisado caso a caso.
- **Nenhum ajuste de regra com base no resultado.** Uma eventual correção vira uma nova versão identificada. O resultado de 1.0 é preservado, e uma nova medição com o mesmo conjunto fica rotulada como não independente.
- Limitações fixas:
  - origem LLM dos casos;
  - mesma família (Claude) na geração dos casos e das regras;
  - rótulos sem revisão humana;
  - registro de referência compartilhado entre DEV e avaliação.
