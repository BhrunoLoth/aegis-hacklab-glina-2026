# EP-03 — Relatório do checkpoint de congelamento

Data: 03/12/2026. Situação: **regras e adaptadores congelados; avaliação dos 40 casos reservados NÃO executada e NÃO acessada.**
Este documento só registra fatos e propõe um procedimento. Ele não altera nenhum comportamento.

## 1. Commit do congelamento

| Campo | Valor |
|---|---|
| Commit | `344487d168d6d72c604d3b0aeaec7814f74bf2a6` |
| Árvore | `b1ad54d9cae533bf3d52e7a3f72dbf59325e852a` |
| Autor / data | Bhruno Santos · 2026-12-03T08:31:34-03:00 |
| Mensagem | "EP-03: CONGELAMENTO das regras e adaptadores para avaliação (Transaction Guard, Human Shield, síntese)" |
| Escopo | 31 arquivos, +2307/−14 (núcleo, adaptadores, testes, documentação das regras) |
| Registro | `docs/human-shield/CONGELAMENTO.md` (commit `fb64bf0`) |

Os commits seguintes (`fb64bf0`, `f2bfbe2`, `d07fbbf`, `1a8b957`, `4cfa9eb`) alteraram só interface, documentação, evidências, exercício de incidente, exemplos do protocolo e testes adicionais. `git diff --stat 344487d HEAD -- packages/core/src tools/dataset` não retorna diferença: **nenhum arquivo do núcleo nem dos adaptadores mudou depois do congelamento.**

## 2. Estado da árvore de trabalho (antes deste relatório)

- Branch `main`, nenhum remoto configurado (0 remotes) e sem alterações pendentes (`git status --short` vazio).
- HEAD: `4cfa9ebfcfc932424d81d8d055bc7b8a0e3c77b0` (árvore `68ebb7b3c877b293faee406505f9475bbb857e50`).
- Este relatório entra num commit próprio, só de documentação.

## 3. Arquivos responsáveis

| Componente | Arquivo | Papel |
|---|---|---|
| Transaction Guard | `packages/core/src/tx/erc20.ts` | Decodificação ERC-20, regras de risco, formatação pt-BR |
| | `packages/core/src/tx/guard.ts` | Liga o decoder ao registro verificado (metadados confiáveis) |
| Human Shield | `packages/core/src/heuristics/human-shield.ts` | Regras de texto (SE-*), sinais técnicos de link e carteira (TEC-*) |
| Síntese (4 dimensões) | `packages/core/src/heuristics/synthesis.ts` | `assess()`: combina procedência, integridade, indícios e risco da transação em OK/ALERTA/PERIGO/ABSTEM |
| Núcleo de confiança usado pela síntese | `packages/core/src/trust/{verify,subjects,schema,url,strict-json,issue}.ts` | Verificação do registro assinado (dimensões 1 e 2), tipos token/spender |
| Adaptadores do dataset | `tools/dataset/ep03-adapter.ts` | Converte `input`/`input_type` em entrada do produto e a saída do produto em formato do dataset |
| | `tools/dataset/ep03-env.ts` | Ambiente de teste separado: emite o registro de referência com chaves de teste e relógio fixo |
| | `tools/dataset/run-dev.ts` | Executor do conjunto de **desenvolvimento** |

## 4. SHA-256 (conferidos agora e no commit 344487d)

Cada hash abaixo foi calculado no arquivo atual e, para os componentes e adaptadores, também em `git show 344487d:<arquivo>`. Os dois coincidem.

```
d97227954842d02fca8cceada6e59601db0c56c6ce2aec48263bef35c2c8bdc6  packages/core/src/heuristics/human-shield.ts
b9dff04b075b1e6275c47183c46c62a75896aa0636d8707f20a195d1de0ef0c2  packages/core/src/heuristics/synthesis.ts
be9b1ca24f27dc5d8af9ce1b39af29c3817858709c6368f4855e25f02deb77e3  packages/core/src/tx/erc20.ts
75b35e8d3a8f2ef80d42bef1e63d0e564dc9f9c8616ce492f4372202363d7df9  packages/core/src/tx/guard.ts
af9256f0dd197b83b0ad463702b27b2aac26dd450ad43523a59eb976bf507631  packages/core/src/trust/verify.ts
44494ac85f4934089260f6b4718ab73465e4e6ec396e6351e947b098205cb6cb  packages/core/src/trust/subjects.ts
4107c19e5ec07a14262f56d4203146d09b6c8d2b62ca4c6ed4591a2c5100c988  packages/core/src/trust/schema.ts
e1ca2c0617f3338a29bd5d0455c79b7c4125d4f31ab555d6451dcbfb9f43c40c  packages/core/src/trust/url.ts
da6143d915029d800257f8eafbda1159a23877912bb2b26fcd5b1eabffaf0182  packages/core/src/trust/strict-json.ts
0d57f6daba1a5bba46e5948ed49110fd3095914a3c013898f3fcc912899725dc  packages/core/src/trust/issue.ts
abddeec4e53f7fed9fe1e776fe33ff3d687b79194846a50899be8592e6c97ce3  tools/dataset/ep03-adapter.ts
60fd419f355d9c77d9eab88fd19c6deba5dbf2ba8fedc5e8146a8fd59b9c1b10  tools/dataset/ep03-env.ts
99251e9799f8f64e7ce28186957ed8c7b3e0fe9f08fcd77b8621a9d5f3dd8a4b  tools/dataset/run-dev.ts
```

A guarda automática `tools/test/frozen-rules.test.ts` compara esses 13 hashes a cada `npm test`.

Dataset de desenvolvimento (cópia byte a byte, conferida com `DEV_ORIGINAIS.sha256`):
```
e929c83bb84fa6cebd3ecd2e4746c076ff1a039c020f92c5e3ddcf5f2caa0ccf  datasets/ep03-v1.0/dev/dev.jsonl
bf5f0eea3284a009038cd5858f517b28b08176a9cb34d4d88e2a20b763764af9  datasets/ep03-v1.0/dev/registry_fixture.json
267e4d566e3984b818cacee096cc9afce7227d4c50d49ddb1babe303c347d88f  datasets/ep03-v1.0/dev/schema/case.schema.json
```

## 5. Critérios de classificação implementados

Documentação completa: `docs/transaction-guard/REGRAS.md`, `docs/human-shield/REGRAS.md` e `docs/human-shield/POLITICA_SINTESE.md`, todos congelados no mesmo commit.

### 5.1 Transaction Guard (dimensão 4)

| Operação | Condição | Risco |
|---|---|---|
| `transfer` | destino = carteira registrada ativa / não registrado / revogado / valor zero | BAIXO / ATENÇÃO / PERIGO / mín. ATENÇÃO |
| `approve` > 0 | ilimitado (≥ 2^255) e spender desconhecido ou revogado | PERIGO |
| | ilimitado e spender registrado | mín. ATENÇÃO |
| | finito, spender registrado, até o teto / acima do teto ou sem teto / spender desconhecido | BAIXO / ATENÇÃO / ATENÇÃO (revogado → PERIGO) |
| `approve(0)` | spender registrado / desconhecido | BAIXO / ATENÇÃO |
| `transferFrom` | `from` = remetente / terceiro para destino não registrado / destino revogado | ATENÇÃO / PERIGO / PERIGO |
| Qualquer | seletor desconhecido, contrato não registrado, rede divergente, parâmetros inválidos, registro indisponível | INDETERMINADO |

Agravantes: moeda nativa na chamada impede BAIXO; registro expirado transforma BAIXO em ATENÇÃO. Mapeamento para o dataset: CONFORME→BAIXO, ATENCAO→ATENÇÃO, PERIGO→PERIGO, INDETERMINADO→INDETERMINADO.

### 5.2 Human Shield (dimensão 3)

- **Regras de texto (PT-BR, sem acentos para comparação):**
  - média: SE-URG-01 urgência (ligada a prazo), SE-AUT-01/02 autoridade alegada, SE-ESC-01 exclusividade, SE-SIG-01 sigilo, SE-GAN-01 promessa de ganho;
  - **alta:** SE-CRED-01 credenciais (exige verbo de pedido e respeita negação), SE-FIN-01 mudança de canal financeiro, SE-ASS-01 pressão para assinar.
- **Sinais técnicos:**
  - alta: link semelhante (Levenshtein ≤ 2 ou homóglifo), subdomínio enganoso, link revogado, credenciais na URL, carteira semelhante (mesmos 6 primeiros e 4 últimos hex);
  - média: marca em domínio não registrado, domínio ou caminho não registrado, URL insegura, carteira em outra rede;
  - informativa: link oficial.

### 5.3 Síntese (OK / ALERTA / PERIGO / ABSTEM)

| Entrada | Regra |
|---|---|
| Link | RECOGNIZED→OK; UNRECOGNIZED→PERIGO com sinal alto, senão ALERTA; REVOKED, INVALID, STALE→ALERTA; INCONCLUSIVE→PERIGO/ALERTA/ABSTEM conforme os sinais |
| Carteira | sem finalidade → premissa "aporte" (exibida); RECOGNIZED→OK; REVOKED→PERIGO; UNRECOGNIZED→PERIGO com sinal alto, senão ALERTA; INCONCLUSIVE→ABSTEM (PERIGO com sinal alto) |
| Código + mensagem | reconhecido com texto idêntico→OK, mesmo com urgência; revogado, não reconhecido ou texto divergente→PERIGO com indício alto, senão ALERTA |
| Mensagem | idêntica a comunicado registrado→OK; indício alto→PERIGO; ≥ 2 médios ou link não oficial→ALERTA; demais→ABSTEM |
| Transação | BAIXO→OK, ATENÇÃO→ALERTA, PERIGO→PERIGO, INDETERMINADO→ABSTEM; o contexto só eleva o risco |

**Contagem na avaliação** (pré-registrada no congelamento): detecção positiva = ALERTA ou PERIGO; ABSTEM em caso malicioso conta como não detecção na taxa global. Sensibilidade e especificidade também são reportadas sem abstenções, com denominadores explícitos.

## 6. Testes efetivamente executados

| Execução | Resultado |
|---|---|
| `npm test` no commit de congelamento (344487d) | **224/224** |
| `npm test` na versão `1a8b957` (+7 testes posteriores, nenhum de regra) | **231/231** |
| `npm run test:lab-local` | 9/9 |
| `npm run mutation` | **24/24** mutantes detectados |
| Lint (ESLint) e typecheck | sem erros |

Os 7 testes acrescentados depois do congelamento cobrem:
- os riscos dos exemplos de transação da interface;
- carteira e mensagem da demo;
- os 6 exemplos do protocolo;
- a guarda de congelamento;
- o exercício de incidente;
- a regressão R22;
- XSS na visão em quatro dimensões.

Testes das regras, por tipo (`packages/core/test/tx.test.ts`, 16 testes; `shield.test.ts`, 14 testes):

| Tipo | Exemplos |
|---|---|
| Positivos | transfer para carteira oficial→BAIXO; approve ilimitado para desconhecido→PERIGO; código verdadeiro com texto adulterado e pedido de senha→PERIGO; domínio semelhante, subdomínio enganoso; envenenamento de endereço |
| **Negativos** (não deve alertar) | avisos de segurança e negações não disparam credenciais nem pressão; termo de credencial sem pedido (ex.: nome de token); "a partir de hoje" não é pressão; texto neutro sem indícios; comunicado urgente registrado→OK; carteira reconhecida não rebaixa um approve ilimitado |
| **Fronteira** | valor finito grande abaixo de 2^255 não é ilimitado; approve no teto e acima do teto; approve(0); valor zero; formatação bigint com 18 decimais e valores extremos; parâmetros com tamanho errado, endereço com bytes altos, hex inválido, dados vazios; entradas excessivamente grandes; token registrado em outra rede; registro indisponível |
| Dataset | hashes de origem; ausência de casos `EVAL-`; adulteração do gabarito não muda a saída; 20/20 casos de desenvolvimento dentro das saídas aceitáveis |
| **Mutação** (7 da EP-03) | Tx: approve ilimitado sempre baixo, ignorar teto do spender, contrato desconhecido aceito; Shield: ignorar negação, ignorar verbo de pedido; Síntese: comunicado revogado vira OK, indício alto ignorado. Todos detectados |

Evidências: `evidence/ep03/unit-tests.json`, `dev-run.json`, `protocol-examples.json`, `incident-exercise.json` e `evidence/ep01/mutation.json`.

## 7. Limitações conhecidas

1. **Não independência:** os casos do dataset e as regras foram produzidos por modelos de linguagem, da mesma família (Claude: dataset gerado no Claude Cloud, regras no Claude Code; o campo origin.model_family dos casos declara "Claude (Anthropic)"), e os rótulos não tiveram revisão humana (R23).
2. Os resultados de desenvolvimento (20/20 aceitáveis, 18 exatos) foram obtidos com casos usados para ajustar as regras, então não estimam desempenho. Houve um ajuste de regra guiado pelo DEV-06, documentado.
3. As regras de texto são lexicais: paráfrases, ironia, erros de digitação intencionais, imagens e áudio podem escapar. Um único indício alto basta para PERIGO, por desenho conservador (R24).
4. O Transaction Guard é estático e cobre só ERC-20 conhecido. Não simula a execução nem cobre Permit/Permit2, multicall ou proxies (R25).
5. O registro de referência é local, com frescor assumido no relógio do dataset. Casos de assinatura, rollback e frescor pertencem à suíte da EP-01.
6. Não houve teste em navegador, teste com usuários nem medição do tempo de decisão.

## 8. Confirmação sobre o uso exclusivo do DEV_ONLY

**O que posso confirmar com evidência:**
- O repositório contém apenas `datasets/ep03-v1.0/dev/` (20 casos DEV) e não contém nenhum id `EVAL-nn`. Um teste automatizado verifica isso.
- O único pacote extraído e lido nesta sessão foi `AEGIS_EP03_DEV_ONLY_v1.0.zip`, aberto numa pasta temporária isolada.
- Busquei no transcrito local desta sessão (o único existente para o projeto) por comandos que referenciem `AEGIS_EP03_Dataset_v1.0.zip` e por ids `EVAL-nn`.
  - Não há nenhum comando que abra, extraia ou leia esse arquivo, e não há nenhum id de avaliação.
  - O nome do arquivo só aparece em listagens da pasta Downloads e numa nota de memória que proíbe abri-lo.
- As regras foram congeladas antes de qualquer contato com o conjunto de avaliação.

**Limitações desta confirmação:**
- `~/Downloads/AEGIS_EP03_Dataset_v1.0.zip` (56.367 bytes) está na mesma máquina e acessível ao mesmo usuário do sistema. A afirmação de que ele contém o conjunto completo é inferência pelo nome e pelo tamanho, porque não o abri. A confirmação de não acesso se baseia no histórico de comandos desta sessão, não num controle técnico de acesso.
- O dataset foi gerado em outro contexto de IA (**Claude Cloud**, mesma família do autor das regras; atribuição corrigida pelo participante depois deste relatório — o ChatGPT fez auditoria, segregação do DEV_ONLY e revisão metodológica) e o projeto tem conversas compartilhadas (coordenador e outras threads) que não auditei integralmente. Não posso excluir que informações sobre os casos de avaliação tenham chegado indiretamente às instruções que recebi. As instruções da EP-03 que li não continham casos de avaliação.
- O `registry_fixture.json` é **compartilhado** entre os conjuntos, por desenho do dataset. As regras conhecem as entradas do registro de referência (URLs, carteiras, códigos), que também servem aos casos de avaliação. Isso é previsto, não vazamento, mas favorece casos que dependem do registro.
- A família de modelos que escreveu as regras pode compartilhar vieses com a que gerou os casos (limitação 1).

## 9. Matriz D01–D14 (estado atual)

| ID | Status | ID | Status |
|---|---|---|---|
| D01 Protocolo e revisão de desenho | CONCLUÍDO (fictício) | D08 Casos, acertos, erros, FP | **EM ANDAMENTO** (aguarda avaliação) |
| D02 Verificador contra registro | PARCIAL | D09 Falhas do escopo corrigidas | CONCLUÍDO |
| D03 PDF SHA-256 | CONCLUÍDO | D10 Simulação de saldos | PENDENTE (EP-04) |
| D04 Decoder ERC-20 | CONCLUÍDO | D11 Heurísticas testadas | **PARCIAL** (eficácia só após avaliação) |
| D05 Lab próprio | CONCLUÍDO | D12 Monitoramento e carga | PARCIAL |
| D06 Controles de segurança | CONCLUÍDO | D13 Comunicados em testnet | PENDENTE |
| D07 Resposta em 30 min | CONCLUÍDO (exercício fictício) | D14 Demo, repo, pitch | PENDENTE (EP-05) |

Detalhes e evidências: `docs/matriz-requisitos.md`.

## 10. Procedimento proposto para a avaliação (só após autorização específica)

**Antes de receber o arquivo** (preparação sem contato com os casos):
1. Escrever um executor `tools/dataset/run-eval.ts`, arquivo novo que **só importa** os módulos congelados (`ep03-env.ts`, `ep03-adapter.ts` / `runCase`). Ele lê o arquivo de avaliação de um caminho informado na linha de comando, valida cada linha contra `case.schema.json` e exige `split = "eval"`, `dataset_version = "ep03-v1.0"` e 40 casos.
2. No mesmo executor, implementar o cálculo pré-registrado das métricas:
   - matriz de confusão por rótulo × saída;
   - taxa de detecção (ALERTA/PERIGO) em maliciosos, com ABSTEM contando como não detecção;
   - falsos positivos em legítimos;
   - abstenções por rótulo;
   - acerto exato e dentro das saídas aceitáveis;
   - concordância de procedência, de indícios e do risco da transação;
   - métricas sem abstenções, com denominadores explícitos.
3. Testar o executor **só com os casos DEV** e commitar o executor com seu SHA-256 antes de abrir o arquivo de avaliação. Rodar `npm test` para confirmar que a guarda de congelamento continua verde.

**Execução (após "autorizo a avaliação"):**

4. O participante fornece o arquivo de avaliação, ou autoriza explicitamente a extração do ZIP completo numa pasta temporária fora do repositório. Registrar o SHA-256 do arquivo e, se houver, conferir com o manifesto do ZIP de origem (`f79493a4…`).
5. Executar uma única vez: `node tools/dataset/run-eval.ts <caminho>`. Ela grava `evidence/ep03/eval-run.json` com o commit, os hashes das regras, o hash do arquivo de avaliação, o resultado caso a caso e as métricas.
6. Não copiar os casos de avaliação para o repositório sem decisão do participante (o relatório pode citar ids e resultados).

**Depois:**

7. Relatório `docs/EP03_EVALUATION_REPORT.md` com as métricas, todos os erros (falsos positivos, não detecções, abstenções) analisados caso a caso, e as limitações (não independência, origem LLM, amostra pequena: 40 casos não sustentam intervalos estreitos).
8. **Nenhum ajuste nas regras com base no resultado.** Se uma correção for indispensável, ela vira uma nova versão identificada. O resultado congelado é preservado e qualquer nova medição exige um conjunto novo ou fica rotulada como não independente.
