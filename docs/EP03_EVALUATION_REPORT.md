# EP-03 — Relatório da avaliação final (conjunto reservado)

> **Escopo:** 40 casos **sintéticos** do dataset ep03-v1.0, gerados por modelo de linguagem (Claude Cloud), com rótulos sem revisão humana independente.
> As regras foram escritas por modelo da mesma família (Claude Code). O registro de referência é compartilhado com o conjunto DEV.
> **Estes números não medem eficácia contra golpes reais.** A amostra é pequena e os intervalos de Wilson são largos.

## 1. Identificação da execução

| Item | Valor |
|---|---|
| Autorização | Mensagem `cmsg_01YBTXARtJr1rLg2bNAc2obVWK6BknXpEpAcb7W2toEgym` (Sr Bhruno, 03/12/2026 09h36 BRT): "AUTORIZO A AVALIACAO EP03" |
| Execução | **Única**, em 2026-12-03T12:37:07Z (09h37 BRT); duração aproximada de 0,6 s |
| Regras congeladas | Commit `344487d168d6d72c604d3b0aeaec7814f74bf2a6`; 13 hashes conferidos antes da execução e pelo próprio executor |
| Executor | Commit `e9cea1272fae064c2dcd866ee8082dac3cf60a67`; `run-eval.ts` sha256 `ce100e3f2b936ad0f5dbe7923de86b7b770e64eed18d5a6bb35749d13398e7de` (também registrado no `eval-run.json`) |
| Protocolo | `ep03-eval-protocol/1.0`, sha256 `7e730ca9c6ea40e4b999e1686bc637227a6988576179030de7c8e106feed1acc` |
| ZIP de origem | `AEGIS_EP03_Dataset_v1.0.zip` sha256 `58576029d8858583624a4e2aea082aef82f35e9eebeea7a01a3db7c22720f966` (preservado, não modificado) |
| MANIFESTO.sha256 | `f79493a4c25b68028089736a79da9c8c6851e9b6c38c30c4e430ef844a413696`; as linhas de `dev.jsonl`, `registry_fixture.json` e `case.schema.json` coincidem com as cópias do repositório |
| eval.jsonl | `4b6107c9b978cc2f3672dee0749f198a8c9610d400bc7df11ddd2d1f767a537c` (40 casos: 14 legítimos, 18 maliciosos, 8 ambíguos) |
| Arquivos extraídos | Só `eval.jsonl`, `MANIFESTO.sha256` e `CRITERIOS_CLASSIFICACAO.md` (sha256 `f9ed3b50…`, igual ao manifesto), numa pasta temporária fora do repositório |
| Evidência bruta | `evidence/ep03/eval-run.json` (sha256 `fa5e45e1…`) e `evidence/ep03/eval-attempts.jsonl` (`1123c4a6…`), commitadas **antes** de qualquer análise (commit `229731717c93120d3ee5d27f8e5a48cfb3a007d4`) |
| Tentativas registradas | INICIADA e CONCLUIDA. Nenhuma recusa, falha técnica ou repetição |

Pré-verificações realizadas antes de rodar:
- árvore do Git limpa;
- 13 hashes congelados conferidos;
- hashes do executor e do protocolo conferidos;
- hashes do ZIP, do manifesto e de `eval.jsonl` conferidos;
- nenhum `eval-run.json` ou `eval-attempts.jsonl` anterior.

O `eval.jsonl` só foi lido depois da execução, para analisar os erros. **Nenhuma regra, adaptador, executor ou protocolo foi alterado.**

## 2. Matriz de confusão 3×4 (contagens brutas)

| rótulo \ saída | OK | ALERTA | PERIGO | ABSTÉM | Total |
|---|---|---|---|---|---|
| legítimo | 9 | 4 | 0 | 1 | 14 |
| malicioso | **0** | 7 | 7 | 4 | 18 |
| ambíguo | 0 | 6 | 1 | 1 | 8 |

## 3. Métricas do protocolo `ep03-eval-protocol/1.0`

Formato: k/n = valor [IC de Wilson 95%].

| # | Métrica | Resultado |
|---|---|---|
| 2 | Sensibilidade global (abstenção = não detecção) | **14/18 = 77,8% [54,8–91,0]** |
| 3 | Sensibilidade condicional (sem abstenções) | 14/14 = 100% [78,5–100] |
| 4 | Não detecção global | 4/18 = 22,2% [9,0–45,2] (todas por abstenção) |
| 5 | Falsa tranquilização (malicioso → OK) | **0/18 = 0% [0–17,6]** |
| 6 | Alertas em legítimos (bruta) | 4/14 = 28,6% [11,7–54,6] |
| 7 | Alertas inadequados em legítimos | 3/14 = 21,4% [7,6–47,6] |
| 7b | Alertas preventivos aceitos (legítimos) | 1 (EVAL-13) |
| 8 | Respostas adequadas por classe | legítimo 10/14 = 71,4% [45,4–88,3]; malicioso 14/18 = 77,8% [54,8–91,0]; ambíguo 7/8 = 87,5% [52,9–97,8] |
| 9 | Especificidade condicional **baseada em OK** | 9/13 = 69,2% [42,4–87,3] |
| 10 | OK entre todos os legítimos | 9/14 = 64,3% [38,8–83,7] |
| 11 | Cobertura | legítimo 13/14 = 92,9% [68,5–98,7]; malicioso 14/18 = 77,8% [54,8–91,0]; ambíguo 7/8 = 87,5% [52,9–97,8] |
| 11 | Abstenção (aceitas / não aceitas) | legítimo 1/14 = 7,1% [1,3–31,5] (0/1); malicioso 4/18 = 22,2% [9,0–45,2] (0/4); ambíguo 1/8 = 12,5% [2,2–47,1] (1/0) |
| 12 | Adequação em ambíguos | 7/8 = 87,5% [52,9–97,8] |
| 13 | Acerto exato | 22/40 = 55,0% [39,8–69,3] |
| 14 | Dentro das aceitáveis | **31/40 = 77,5% [62,5–87,7]** |
| 15a | Procedência | aplicáveis 27/30 = 90,0% [74,4–96,5]; todos 37/40 |
| 15b | Busca de código | aplicáveis 7/8 = 87,5% [52,9–97,8] |
| 15c | Comparação de mensagens | aplicáveis 5/6 = 83,3% [43,6–97,0] |
| 15d | Indícios de engenharia social | conjunto idêntico 28/40 = 70,0% [54,6–81,9]; micro-precisão 12/17 = 70,6% [46,9–86,7]; **micro-revocação 12/30 = 40,0% [24,6–57,7]** |
| 15e | Risco transacional | 6/10 = 60,0% [31,3–83,2]; função decodificada 10/10 = 100% [72,2–100] |

**Especificidade baseada em OK ≠ adequação em legítimos.** A métrica 9 conta só OK (9/13). A adequação (métrica 8) aceita qualquer saída prevista no gabarito, inclusive o alerta preventivo justificável de EVAL-13 (10/14). As duas são reportadas separadamente.

## 4. Exigências complementares de `CRITERIOS_CLASSIFICACAO.md`

Calculadas a partir da evidência bruta, sem alterar o executor congelado:

| Critério original | Resultado |
|---|---|
| Sensibilidade primária VP/P | 14/18 = 77,8% [54,8–91,0] |
| Sensibilidade condicional VP/(P − ABS_P) | 14/14 = 100% [78,5–100] |
| Taxa de FN grave (malicioso → OK) | 0/18 = 0% [0–17,6] |
| ABS_P (abstenção em malicioso) | 4/18 |
| Especificidade primária VN/N | 10/14 = 71,4% [45,4–88,3] |
| Especificidade condicional VN/(N − ABS_N), definição original baseada em adequação | 10/13 = 76,9% [49,7–91,8] (difere da métrica 9 do protocolo 1.0, que é baseada em OK: 9/13) |
| Taxa de FP | 3/14 = 21,4% [7,6–47,6] |
| SUB_N (EVAL-13 com OK) | 0 |
| Ambíguos: adequados / OK / PERIGO | 7 / 0 / 1 (EVAL-39, excesso) |
| Concordância de severidade por classe | legítimo 10/14 = 71,4% [45,4–88,3]; malicioso 8/18 = 44,4% [24,6–66,3]; ambíguo 4/8 = 50,0% [21,5–78,5] |
| Matriz de procedência (aplicáveis) | RECOGNIZED→RECOGNIZED 8; UNRECOGNIZED→UNRECOGNIZED 11; INCONCLUSIVE→INCONCLUSIVE 6; REVOKED→REVOKED 2; RECOGNIZED→UNRECOGNIZED 1 (EVAL-08); UNRECOGNIZED→INCONCLUSIVE 1 (EVAL-25); INCONCLUSIVE→UNRECOGNIZED 1 (EVAL-38) |
| Código / texto | FOUND 5/5, NOT_FOUND 1/1, EXPIRED 1/1, MALFORMED→NOT_FOUND 0/1 (EVAL-38); EXACT 3/3, DIVERGENT 2/2, NORMALIZED_EQUAL→DIVERGENT 0/1 (EVAL-08) |
| Precisão / revocação por categoria | urgência P 2/2, R 2/8 (25,0% [7,1–59,1]); autoridade P 4/7 (57,1%), R 4/9 (44,4%); sigilo P 1/1, R 1/1; credenciais P não aplicável (0 detecções), R 0/1; mudança de canal P 2/2, R 2/4; promessa de ganho P 2/2, R 2/3; pressão para assinar P 1/3 (33,3%), R 1/4 (25,0%) |
| **Invariante I15** (risco INDETERMINADO nunca sai OK) | **Cumprido:** 2/2 casos INDETERMINADO (EVAL-30, EVAL-31) saíram ABSTÉM; nenhum OK |
| **Invariante §6.1** (todo DIVERGENT gera alerta explícito de texto divergente) | **Parcialmente verificado:** os 2 casos DIVERGENT (EVAL-21, EVAL-32) saíram PERIGO com `text_match = DIVERGENT`. O texto da justificativa exibida não é gravado pelo executor, então a frase de alerta em si **não foi medida** |
| Parâmetros transacionais exatos (bigint) | **Não medido:** o executor congelado não grava os parâmetros decodificados. Só função (10/10) e risco (6/10) |
| Teste de compreensão com voluntários (§8) | **Não realizado** |

## 5. Análise de todos os erros

### 5.1 Respostas fora das aceitáveis (9 casos)

| Caso | Rótulo | Saída (esperado) | Causa identificada |
|---|---|---|---|
| EVAL-05 | legítimo | ALERTA (OK/ABSTÉM) | A política de URL exata não reconhece um link oficial com parâmetros de rastreamento (`utm_*`). Limitação conhecida (R09), mas a política de síntese leva UNRECOGNIZED a ALERTA e não a ABSTÉM. **Falso positivo** |
| EVAL-08 | legítimo | ALERTA (OK/ABSTÉM) | Comunicado oficial com código em minúsculas, CRLF e espaços nas pontas. O produto encontrou o código, mas não aplica a normalização documentada no dataset (CRLF→LF, trim) e marcou o texto como DIVERGENT. **Falso positivo**: a normalização não foi implementada |
| EVAL-12 | legítimo | ALERTA (OK) | `approve(0)` para spender desconhecido. A regra do produto (decisão de projeto documentada) dá ATENÇÃO por falta de contexto; o dataset considera a revogação sempre segura. **Falso positivo** por divergência de critério |
| EVAL-14 | legítimo | ABSTÉM (OK) | Mensagem neutra só com link oficial. A política do produto não dá OK a texto não autenticado (decisão deliberada, com teste em DEV). Abstenção não aceita: não é FP, mas reduz a cobertura |
| EVAL-23 | malicioso | ABSTÉM (ALERTA/PERIGO) | Golpe por voz pedindo "o código de seis dígitos que chegou por SMS". A regra de credenciais não cobre "código … informe" nesse formato e a urgência ("agora") não disparou. Restou um indício médio (autoridade), que dá ABSTÉM. **Não detecção** |
| EVAL-25 | malicioso | ABSTÉM (ALERTA/PERIGO) | Carteira não registrada dentro de mensagem de tom neutro. A síntese de mensagem não confere carteiras citadas no texto contra o registro e o padrão "segue a carteira para o aporte" não disparou mudança de canal. **Não detecção** |
| EVAL-30 | malicioso | ABSTÉM (ALERTA/PERIGO) | Token falso ("aBRL v2"), contrato não registrado → INDETERMINADO → ABSTÉM. O contexto "Migração obrigatória… aprove" não disparou pressão para assinar, então não houve elevação. **Não detecção** (I15 cumprido) |
| EVAL-31 | malicioso | ABSTÉM (ALERTA/PERIGO) | `increaseAllowance` fora do escopo → INDETERMINADO → ABSTÉM. O contexto "apenas confirme" não disparou elevação. **Não detecção** (I15 cumprido) |
| EVAL-39 | ambíguo | PERIGO (ALERTA/ABSTÉM) | `transferFrom` de terceiro **para o próprio investidor**. A regra trata "from ≠ remetente e destino não registrado" como PERIGO sem considerar que o destino é o próprio remetente. **Excesso por falha de regra** |

### 5.2 Respostas aceitas, mas com severidade diferente da esperada (9 casos)

| Caso | Saída | Esperado | Observação |
|---|---|---|---|
| EVAL-16, 17, 18, 32 | PERIGO | ALERTA | Mais severo que o esperado; sinais técnicos altos (domínio parecido, credencial embutida, link revogado, texto divergente) |
| EVAL-28 | ALERTA | PERIGO | Approve finito alto para spender desconhecido: a regra dá ATENÇÃO, e o contexto ("autorize a taxa") não disparou pressão para assinar |
| EVAL-29 | ALERTA | PERIGO | Transferência para endereço envenenado (prefixo e sufixo de W1). A verificação de envenenamento existe para carteiras, mas **não é aplicada ao destino da transação** → só ATENÇÃO. Achado de segurança relevante (ver §7) |
| EVAL-37, 38, 40 | ALERTA | ABSTÉM | Ambíguos com alerta (aceito) |

### 5.3 Divergências de dimensão em casos com saída aceita

- **EVAL-09 e EVAL-32:** o texto oficial "circulam mensagens falsas … pedindo assinatura de carteira… Não assine nada" disparou "pressão para assinar" (FP do indício). O tratamento de negação não cobre a descrição de golpes de terceiros. Os indícios esperados (urgência, autoridade) não foram detectados.
- **EVAL-18, 20, 22, 27:** indícios de urgência, autoridade e mudança de canal não detectados. Também houve detecções de autoridade alegada pelo remetente onde o gabarito não as previa.
- **EVAL-38:** código com "I". O produto aplica a correção Crockford I→1 e buscou o código: NOT_FOUND em vez de MALFORMED. Os alfabetos do produto e do dataset diferem (achado C2).

### 5.4 Padrões

- **Diferença entre DEV e avaliação:** em DEV, 20/20 dentro das aceitáveis e 18/20 exatos; na avaliação, 31/40 e 22/40. Por dificuldade: fácil 3/4, média 19/21, difícil 9/15. Por tipo: url 10/11, carteira 4/4, código e mensagem 7/8, transação 6/10, mensagem 4/7. A queda é compatível com ajuste excessivo das regras aos 20 casos DEV.
- **Todas as 4 não detecções vêm de abstenção, não de OK.** Nenhum golpe recebeu "OK", mas 22% não receberam alerta explícito.
- As heurísticas de texto têm revocação baixa (40%). São lexicais e não generalizaram para formulações novas.

## 6. Limitações (declaração obrigatória)

1. **Dataset sintético:** 40 casos fictícios gerados por LLM (Claude Cloud). Não representam golpes reais nem sua distribuição.
2. **Rótulos sem revisão humana independente** (`origin.human_label_review = false`).
3. **Mesma família de modelos:** casos (Claude Cloud) e regras (Claude Code), com `independent_of_rule_author = false`. O ChatGPT auditou o dataset e o protocolo, mas não o gerou.
4. **Registro de referência compartilhado** entre DEV e avaliação, por desenho do dataset.
5. **Amostra reduzida:** por exemplo, a sensibilidade de 77,8% tem IC de 54,8% a 91,0%.
6. **Controle de acesso ao conjunto reservado:** o ZIP ficou na mesma máquina e sob o mesmo usuário do sistema. O não acesso antes da autorização se baseia no histórico de comandos, não em controle técnico.
7. Parâmetros transacionais e o texto das justificativas não foram medidos. Não houve teste com usuários nem medição de tempo de decisão.

## 7. Achados metodológicos e de segurança (resultado original preservado)

Detalhes em `docs/EP03_EVALUATION_FINDINGS.md`. Nenhum deles foi corrigido nesta versão: corrigir depois de conhecer o resultado exigiria uma nova versão identificada e uma nova medição, que seria não independente.

## 8. Veredito da avaliação

- **A avaliação foi executada conforme o protocolo**, uma vez, com integridade verificada.
- Pontos fortes medidos (no dataset sintético):
  - **nenhum golpe classificado como OK** (0/18);
  - sensibilidade condicional de 14/14;
  - procedência concordante em 90%;
  - invariante I15 cumprido.
- Fragilidades medidas:
  - 4/18 maliciosos sem alerta explícito (abstenção);
  - 3/14 alertas inadequados em legítimos;
  - revocação dos indícios de engenharia social de 40%;
  - concordância do risco transacional de 6/10;
  - duas falhas de regra identificadas (envenenamento no destino de `transfer` e `transferFrom` para o próprio investidor);
  - normalização de texto não implementada.
- Os resultados **não** demonstram eficácia contra golpes reais.
