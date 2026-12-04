# EP-03 — Transaction Guard & Human Shield · Relatório de conclusão

Data: 03/12/2026 · Estado: **concluída, exceto a avaliação do conjunto reservado**, que depende de autorização separada.
Tudo foi executado localmente. Não houve push, deploy, publicação, transação em rede pública, compra ou instalação de dependência.
As ferramentas suspensas (Hardhat, EDR, Anvil, Chromium, solc) não foram usadas.

## Atualização — avaliação final executada (03/12/2026, 09h37 BRT)

Depois deste relatório, a avaliação do conjunto reservado foi **autorizada e executada uma única vez**, com as regras congeladas (344487d) e o executor e9cea12. Resultados completos em `docs/EP03_EVALUATION_REPORT.md`; achados em `docs/EP03_EVALUATION_FINDINGS.md`; evidência bruta em `evidence/ep03/eval-run.json` (commit 2297317).

- **Matriz:** legítimo 9 OK, 4 ALERTA, 1 ABSTÉM; malicioso 0 OK, 7 ALERTA, 7 PERIGO, 4 ABSTÉM; ambíguo 6 ALERTA, 1 PERIGO, 1 ABSTÉM.
- **Detecção e erros:**
  - sensibilidade global 14/18 (77,8% [54,8–91,0]);
  - nenhum malicioso com OK;
  - 3/14 alertas inadequados em legítimos;
  - 31/40 dentro das aceitáveis (77,5% [62,5–87,7]);
  - revocação dos indícios de engenharia social 12/30.
- **Queda em relação ao DEV** (20/20 → 31/40), compatível com sobreajuste. As afirmações de §4 e §12 sobre a avaliação "não executada" valem para a data original deste relatório.
- D08 passa a CONCLUÍDO (dataset sintético). D11 permanece PARCIAL. Novo risco R26. **O veredito para a EP-04 foi revisto ao final (§13).**

## 1. Funcionalidades entregues

| Área | Entrega | Onde |
|---|---|---|
| Registro | Novos tipos de entrada **token** e **spender**, com teto de permissão por token, assinados no mesmo manifesto EIP-712 | `packages/core/src/trust/schema.ts`, `subjects.ts`, `issue.ts` |
| Transaction Guard (D04) | Decodificação manual de ERC-20 `transfer`, `approve` (incluindo `approve(0)` e ilimitado ≥ 2^255) e `transferFrom`. Mostra contrato, função, parâmetros, efeito e risco BAIXO / ATENÇÃO / PERIGO / INDETERMINADO. Metadados confiáveis vêm só do registro verificado | `packages/core/src/tx/`, `docs/transaction-guard/REGRAS.md` |
| Human Shield (D11) | Regras determinísticas em PT-BR (urgência, autoridade alegada, exclusividade, sigilo, pedido de credenciais, mudança de canal financeiro, promessa de ganho, pressão para assinar), com tratamento de negação e verbo de pedido. Sinais técnicos de link (parecido, subdomínio enganoso, marca fora do registro, revogado) e de carteira (envenenamento por início/fim, rede errada) | `packages/core/src/heuristics/human-shield.ts`, `docs/human-shield/REGRAS.md` |
| Síntese | Recomendação OK / ALERTA / PERIGO / ABSTÉM, mantendo as quatro dimensões separadas | `heuristics/synthesis.ts`, `docs/human-shield/POLITICA_SINTESE.md` |
| Interface | Recomendação no topo e quatro dimensões; novo modo Transação; finalidade da carteira enviada ao núcleo (correção R22). Registro de demonstração v5 com token e spender | `apps/web/src/assessment-view.tsx`, `main.tsx` |
| Protocolo do investidor (D01) | Protocolo com seis exemplos fictícios de golpe, cada um com classificação e orientação, conferidos por teste; revisão de desenho por inspeção | `docs/PROTOCOLO_INVESTIDOR.md`, `docs/REVISAO_DESENHO.md` |
| Incidente (D07) | Playbook de 0–30 min e exercício local fictício executado de ponta a ponta | `docs/PLAYBOOK_INCIDENTE.md`, `tools/incident/` |
| Emissor | Ledger persistente e atômico (SQLite: reservar, confirmar, liberar), que impede reemissão da mesma autorização após reinício | `tools/issuer/ledger.ts` |

## 2. Arquitetura (o que mudou)

```
entrada ─► assess() ─┬─► verify() ─► registro assinado (EIP-712, validade, versão, checkpoint)   dimensões 1–2
                     ├─► Human Shield (texto, links, carteira) ─────────────────────────────────  dimensão 3
                     └─► Transaction Guard (ERC-20 + token/spender do registro verificado) ─────  dimensão 4
                                      └─► síntese: OK / ALERTA / PERIGO / ABSTÉM (política documentada)
```

O contexto textual só pode **elevar** o risco de uma transação, nunca rebaixá-lo. Procedência reconhecida não vira garantia financeira.

## 3. Casos suportados e não suportados

| Suportado | Não suportado (resultado conservador) |
|---|---|
| ERC-20 `transfer`, `approve`, `approve(0)`, `transferFrom` com calldata canônico | Outros seletores, calldata malformado, parâmetros fora do formato ou token de outra rede → INDETERMINADO; moeda nativa junto da chamada eleva BAIXO para ATENÇÃO |
| Contrato e spender conferidos no registro verificado | Contrato desconhecido → nunca BAIXO |
| Texto em PT-BR, links e carteiras dentro do texto | Imagens, áudio, vídeo/deepfake, ligações; Permit2, EIP-7702 e assinaturas off-chain (fora do escopo, por decisão) |
| Análise estática da transação | Execução/simulação EVM (D10, EP-04; ferramentas EVM suspensas) |

## 4. Dataset, congelamento e resultados de desenvolvimento

- **Dataset:** ep03-v1.0, somente o pacote de desenvolvimento (20 casos), copiado byte a byte e conferido por SHA-256 (`dev.jsonl` e929c83b…, `registry_fixture.json` bf5f0eea…, schema 267e4d56…).
- **Ambiente separado:** o registro de referência foi emitido pelo emissor existente com chaves de teste próprias, schema real e relógio fixo (2026-12-03T12:00:00Z). O registro de demonstração não foi substituído.
- **Isolamento do gabarito:** o adaptador usa só `input` e `input_type`. Um teste adultera todos os campos de gabarito e confirma saída idêntica. Outro teste confirma que não há nenhum id `EVAL-` no repositório.
- **Congelamento:** commit `344487d168d6d72c604d3b0aeaec7814f74bf2a6` (árvore `b1ad54d9…`). Os SHA-256 dos 13 arquivos estão em `docs/human-shield/CONGELAMENTO.md`, e `tools/test/frozen-rules.test.ts` falha se algum deles mudar. Os arquivos continuam idênticos na versão final.
- **Conjunto de avaliação (40 casos):** **não recebido, não acessado e não executado.**

**Resultados de DESENVOLVIMENTO** (`evidence/ep03/dev-run.json`). As regras foram ajustadas com estes mesmos casos, então estes números **não estimam desempenho**.

| Rótulo | Casos | Saídas | Leitura |
|---|---|---|---|
| legítimo | 7 | 7 OK | 0 falsos positivos no desenvolvimento |
| malicioso | 9 | 8 PERIGO, 1 ALERTA (DEV-12, igual à referência) | 0 não detecções no desenvolvimento |
| ambíguo | 4 | 2 ALERTA, 2 ABSTÉM | 2 abstenções, ambas aceitas pela referência |

O resultado exato bate com a referência em 18 de 20 casos, e os 20 ficam dentro das saídas aceitáveis. As duas diferenças (DEV-02 e DEV-03) deram PERIGO onde a referência dizia ALERTA, ou seja, foram mais severas. Uma regra foi ajustada durante o desenvolvimento: urgência com "hoje" passou a exigir vínculo com um prazo, depois do falso positivo em "a partir de hoje" no DEV-06. O ajuste está documentado em `docs/human-shield/REGRAS.md`.

As métricas finais (acerto, falsos positivos, não detecções, abstenções e matriz de confusão) **ficam para a avaliação congelada.**

## 5. Playbook e exercício de incidente (D07)

- O playbook tem fases de 0–5, 5–10, 10–20 e 20–30 min, com papéis separados, gatilhos, registros, critérios de encerramento e um modelo de orientação ao investidor.
- No exercício fictício, uma carteira oficial é comprometida e passa por todas as etapas: detecção (PERIGO), exportação da auditoria, rascunho, aprovação com WriteAuthorization, emissão independente da v4 e conferência no verificador (carteira CANCELADA, alerta RECONHECIDO). Todas as etapas passaram (`evidence/ep03/incident-exercise.json`).
- **Tempos previstos ≠ tempos medidos.** A automação levou de 6 a 49 ms por etapa. Esse tempo não inclui decisão humana nem comunicação real, e nenhuma mensagem foi enviada.

## 6. Testes, mutação e revisões de segurança

| Verificação | Resultado (versão 1a8b957) |
|---|---|
| `npm run lint` (ESLint) | Sem erros |
| `npm run typecheck` | Sem erros |
| `npm test` | **231/231** aprovados |
| `npm run build` | OK |
| `npm run smoke` | OK |
| `npm run test:lab-local` (baseline vulnerável, só 127.0.0.1) | 9/9 aprovados |
| `npm run mutation` | **24/24** mutantes detectados, 7 deles novos da EP-03 (Tx: 3, Shield: 2, Síntese: 2) |
| Coletor `collect-ep03.ts` | Testes 3/3 PASS; exemplos do protocolo 6/6 PERIGO |

Revisões de segurança da EP-03:
- **Revisão residual da EP-02** (`docs/lab/REVISAO_RESIDUAL_EP02.md`):
  - replay após reinício bloqueado (409) pelo ledger persistente;
  - troca do segredo invalida as sessões;
  - conteúdo HTML armazenado volta como JSON com `nosniff`;
  - R21 registrado.
- **Interface:** teste de XSS com o componente real AssessmentView; links da mensagem são exibidos como texto e nunca abertos.
- **Achado R22:** a interface não enviava a finalidade da carteira ao núcleo. Foi corrigido, com teste de regressão.
- **Transparência:** o commit `ecae8f5` entrou com um erro de typecheck em `panel.test.ts`, corrigido no commit seguinte.
- **Dependências:** nenhuma foi adicionada ou alterada na EP-03 (`package*.json` sem diferenças desde `cdc0eeb`). Não houve nova auditoria de rede.

O que não foi feito: teste em navegador (Chromium suspenso), teste com usuários e teste de isolamento de rede do sistema operacional. Não há afirmação de ausência de vulnerabilidades.

## 7. Matriz D01–D14 (atualizada)

Os demais itens não mudaram em relação à EP-02. Detalhes em `docs/matriz-requisitos.md`.

| ID | Status | Nota |
|---|---|---|
| D01 | **CONCLUÍDO** (cenário fictício) | Protocolo, 6 exemplos testados, revisão de desenho; sem teste com usuários |
| D04 | **CONCLUÍDO** (ERC-20 conhecido) | Decoder e risco; sem execução EVM |
| D07 | **CONCLUÍDO** (exercício fictício) | Playbook e exercício executado |
| D08 | EM ANDAMENTO | Dataset integrado e congelado; avaliação pendente de autorização |
| D11 | PARCIAL | Heurísticas testadas; eficácia só após a avaliação |
| D02 | PARCIAL | Sem mudança de status; ganhou token/spender |
| D10, D12, D13, D14 | Sem mudança | EP-04/EP-05 |

## 8. Registro de riscos (novos e alterados)

- **R22:** corrigido.
- **R23:** dataset e regras de origem LLM, não independentes.
- **R24:** possíveis falsos negativos e falsos positivos das heurísticas em PT-BR.
- **R25:** o Transaction Guard é só estático e só cobre ERC-20.
- **R21** continua aberto, porque as chaves ficam sob o mesmo usuário do sistema operacional.

Todos estão em `docs/riscos.md`.

## 9. Declaração de IA

`docs/AI_DISCLOSURE.md` foi atualizado com as ferramentas e finalidades confirmadas pelo participante: ChatGPT, Claude Desktop, Claude Code, Gemini, DeepSeek, Perplexity, Grok e OpenRouter. **Correção posterior (preparação da avaliação):** o dataset ep03-v1.0 foi gerado pelo Claude Cloud; o ChatGPT fez auditoria, segregação do DEV_ONLY e revisão metodológica. Também foi corrigida a contagem de maliciosos no desenvolvimento (8 PERIGO e 1 ALERTA, não 7 e 2), conferida pela matriz do executor.

- Os modelos do conselho via OpenRouter foram conferidos nos registros locais, sem nenhuma nova chamada de API. Duas execuções usaram modelos simulados (`mock`). As execuções reais usaram variantes `:free` de NVIDIA Nemotron, Google Gemma 4 e Baidu ERNIE.
- A declaração separa pesquisa/revisão de conteúdo incorporado.
- A revisão dos termos de uso (item 9.4) continua pendente com o participante e não contém conclusão jurídica.

## 10. Evidências e hashes

- **Evidências:** `evidence/ep03/unit-tests.json`, `protocol-examples.json`, `dev-run.json` e `incident-exercise.json`; `evidence/ep01/mutation.json` (regenerado); `evidence/ep02/before-after.json` (regenerado pelo lab local).
- **Código verificado:** commit `1a8b957`, árvore `ac3c99be9ecf83e9b22886412be6ca0243e67ff9`. As evidências registram o commit em que foram coletadas.
- **Regras congeladas:** commit `344487d168d6d72c604d3b0aeaec7814f74bf2a6`.
- **Commit final:** o commit que adiciona este relatório. O hash dele é informado na mensagem de entrega, porque um arquivo não pode conter o hash do próprio commit.

## 11. Limitações

- Os resultados de desenvolvimento não estimam eficácia. Casos e regras vêm de modelos de linguagem da mesma família (Claude: dataset gerado no Claude Cloud, regras no Claude Code; o campo origin.model_family dos casos declara "Claude (Anthropic)"), e os rótulos não tiveram revisão humana.
- Não houve teste em navegador nem com usuários. A meta de decidir em ~10 s não foi medida, e o contraste não foi medido.
- O Transaction Guard não simula a execução. Contratos maliciosos que imitam ERC-20 só são contidos porque ficam marcados como desconhecidos.
- O cenário é local (domínio `local-preview`, chainId 31337 na âncora), sem âncora em testnet (D13).
- As chaves de demonstração e as do laboratório ficam sob o mesmo usuário do sistema operacional (R21).

## 12. Veredito para a EP-04

**GO condicionado.** Os entregáveis da EP-03 (D01, D04, D07) têm evidência executada. D08 e D11 dependem só da avaliação congelada, que pode rodar sem alterar código.

Antes ou no início da EP-04, cabe ao participante:
1. autorizar e fornecer o conjunto de avaliação (40 casos);
2. decidir sobre a ferramenta EVM, necessária para D10;
3. decidir sobre o Chromium, necessário para o teste em navegador.

A EP-04 **não foi iniciada.**

## 13. Veredito revisto após a avaliação final

**GO condicionado para a EP-04**, com ressalvas mais fortes que as do §12:

- A camada criptográfica, o laboratório e o fluxo de incidente não dependem do resultado e seguem com evidência.
- Nenhum golpe sintético recebeu OK. Ainda assim, 22% não receberam alerta explícito, e há falhas de regra conhecidas (S1–S5, C1–C3).
- Corrigi-las exige uma decisão do participante: nova versão das regras, com nova medição rotulada como não independente, ou manter a versão 1.0 com as limitações declaradas.
- A EP-04 **não foi iniciada**.
