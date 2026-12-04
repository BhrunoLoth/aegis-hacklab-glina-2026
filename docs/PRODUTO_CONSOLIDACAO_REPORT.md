# AEGIS: consolidação do Next Generation Product

- **Data:** 03/12/2026, noite (BRT).
- **Produto:** AEGIS v3.2. **Regras:** rules-v1.3 (congelada, candidata à próxima avaliação).
- **Escopo:** tudo local, sem push, deploy, dependência nova ou ferramenta suspensa. A EP-04 não foi iniciada, nenhuma rules-v1.4 foi criada e o novo conjunto de avaliação não foi acessado.

## 1. Estado completo do produto

| Ambiente | Rota | O que faz | Base |
|---|---|---|---|
| **Investor Shield** | `#/` | Caso do bônus em destaque; verificador unificado (link, carteira, código e mensagem, PDF, transação colada); veredito neutro, quatro faces, efeito financeiro visual, comparação de mensagem em três estados, sinais fortes sempre visíveis, **ficha desta consulta**, resultado obsoleto invalidado | Núcleo real (`assess`/`verify`) com o registro de demonstração |
| **Anatomia de uma fraude** | `#/anatomia` | 11 etapas, **matriz dos três cenários × quatro perguntas**, controle **A/B/C**, revogação assinada no sandbox, rollback, comunicado autêntico com pedido perigoso, rótulos de origem | Núcleo real + sandbox de autoridade descartável + evidências registradas |
| **Trust Explorer** | `#/evidencias/<aba>` | Visão, ciência v1.0, laboratório (18/18), incidente, matriz D01–D14, comandos de reprodução | Resumo gerado no build a partir das evidências versionadas |
| **Breach-to-Shield** | local, 127.0.0.1 | Laboratório L1–L6 antes/depois, controles, carga D12 | `apps/lab` (a baseline nunca é publicada) |

### Incrementos já realizados antes da EP-03.3

Confirmados no Git:
- P0 visual (`f061150`);
- Excellence: correções, sandbox, Anatomia, Trust Explorer e D12 (`eda330f` → `b2c3b74`);
- Next Generation: resultado obsoleto, código sem texto, caso do bônus, A/B, assinaturas e rótulos (`d7bdb03`).

Esta consolidação acrescentou (`1b23f59`):
- **carteira C** (outra carteira oficial, não revogada) no experimento;
- **ficha de evidência por consulta**, com impressão digital da entrada, versão e hash do registro e versão das regras;
- **matriz dos três cenários**;
- `RULES_VERSION` conferida contra o manifesto.

## 2. Reconciliação com o benchmark do Astra

| Prioridade do Astra | Situação | Onde |
|---|---|---|
| Vincular conclusão à entrada e à versão | **Feito** | Invalidação por mudança + descarte de resposta antiga (`d7bdb03`); ficha com impressão digital, versão e hash (`1b23f59`) |
| Escopo correto do código sem texto | **Feito** | "Código encontrado no registro" (`d7bdb03`) |
| Caso interativo com consequência financeira (bônus) | **Feito** | Cartão inicial, `#/?caso=bonus`, efeito de quem → o quê → para quem → quando |
| Reverificação com controle não afetado | **Feito** | A/B/C na etapa 9 (A muda; B e C não) |
| Sandbox de aprovação e revogação | **Feito** | Etapas 6–9 |
| Linha do tempo com tipos de evidência | **Feito** | Rótulos de origem em 4 tipos; linhas do tempo das etapas 5 e 10 |
| Evidência navegável e ciência por versão | **Feito** | Trust Explorer, links das etapas, métricas da v1.0 separadas das versões novas |
| Três cenários (adulterado, revogação, pedido perigoso) | **Feito** | Matriz da Anatomia e etapas 1, 3 e 9 |
| Teste humano de compreensão e acessibilidade | **Pendente** | Depende de pessoas e de navegador real |
| Simulação pré-transação | **Pendente** | EP-04 (D10), ver `EP04_PROPOSTA_TECNICA.md` |
| Ancoragem e frescor | **Pendente** | EP-04 (D13) |
| C2PA, ZK, IA explicativa, multimodal, escore universal | **Fora do escopo ou descartado** | Recomendação da própria pesquisa e princípio "nenhuma compensa a outra" |

## 3. Matriz D01–D14

Inalterada nesta etapa; fonte: `docs/matriz-requisitos.md`.

| Status | Entregas |
|---|---|
| CONCLUÍDO | D01, D03, D04, D05, D06, D07, D08 (v1.0), D09, D12 (loopback) |
| PARCIAL | D02 (demo pública pendente), D11 (sem avaliação independente da v1.3) |
| PENDENTE | D10 (simulação), D13 (testnet), D14 (publicação, vídeo, submissão) |

## 4. Evidências de funcionamento e o que foi testado em cada nível

| Nível | O que cobre | Resultado (commit `1b23f59`) |
|---|---|---|
| **Núcleo** (node:test) | Regras v1.3, verificador, Transaction Guard, sandbox (isolamento, 1 byte, aprovação, revogação, rollback, **A/B/C**), laboratório corrigido, carga D12, integridade v1.0–v1.3, `RULES_VERSION` | **325/325**; mutação **42/42**; DEV 20/20 |
| **Renderização estática** (React no Node) | Veredito, faces, código sem texto, ficha da consulta, efeito financeiro, comparação, cargas XSS, integração com resultados reais do núcleo | 18/18 em `web-xss.test.ts` (incluídos nos 325) |
| **Estrutural** (análise do código) | Toda mudança material invalida o resultado; respostas obsoletas descartadas; rótulos de origem; métricas não digitadas na interface | Testes estáticos em `web-xss.test.ts` |
| **Navegador real** | — | **Não testado automaticamente** (Chromium suspenso). Validação manual pelo participante (seção 5) |

- **Evidência:** `evidence/consolidation/` traz testes 4/4 (falhas nomeadas: 0; JSON versionados conferidos), DEV 20/20 e mutação 42/42.
- **Log TAP completo:** `evidence/consolidation/logs/suite.tap`.

## 5. Roteiro de homologação manual

Execute `npm run preview:web` e abra `http://127.0.0.1:4321/`.

1. **Início:**
   - o cartão "Caso em destaque" aparece;
   - "Descobrir o que a assinatura autoriza" mostra **PERIGO**, com efeito "Permite gastar TODO o seu aBRL · no futuro · sem nova confirmação" e "Não registrado".
2. **Resultado obsoleto:**
   - "Editar" e altere um caractere: o resultado some;
   - verifique "Revogar permissão" e clique logo em "Permissão ILIMITADA": só o segundo resultado aparece.
3. **Código sozinho:** cole `AUR-7K2M-Q9PX`. Deve aparecer "Código encontrado no registro", sem "Nada contradiz".
4. **Ficha:** em qualquer resultado, "Ficha desta consulta" mostra a impressão digital. Mude a entrada: a ficha some com o resultado.
5. **Anatomia:**
   - etapas 1 → 9 na ordem;
   - na etapa 3, "Publicar e verificar o comunicado" dá **PERIGO**, com "Comunicado autêntico" e "não afirmamos comprometimento";
   - na etapa 9, a tabela A/B/C mostra A Reconhecido → Cancelado, B Não reconhecido nas duas colunas e C Reconhecido nas duas;
   - ainda na etapa 9, o mesmo comunicado oficial passa de OK para **PERIGO**, e o registro v1 reapresentado é recusado.
6. **Matriz dos três cenários** (topo da Anatomia): as três linhas preenchidas com resultados reais depois das etapas 1, 3 e 9.
7. **Trust Explorer:** os links das etapas 5, 10 e 11 abrem a aba correta.
8. **Acessibilidade e responsividade:**
   - teclado (Tab, Enter), foco visível;
   - temas claro e escuro;
   - 320, 390, 768 e 1280 px;
   - movimento reduzido;
   - escala de cinza.

## 6. Checklist de publicação e submissão (edital 9.2 e 9.2-A)

| Item | Situação | Quem |
|---|---|---|
| Nome e resumo do projeto | Rascunho a preparar | Participante + Claude |
| Repositório público **sem a baseline** (`tools/export/public-export.ts`) | Pronto para gerar; publicação não autorizada | Participante autoriza |
| Demo pública sem login nem download (build estático) | Build pronto; hospedagem não autorizada | Participante autoriza |
| Vídeo pitch ≤ 3 min (ou slides) | Não gravado | Participante |
| Detalhes do projeto: o que faz, como testar, tecnologias, testes, limitações, dados fictícios, licenças de terceiros | Documentação técnica pronta para condensar | Claude prepara |
| Declaração de IA | Pronta (`AI_DISCLOSURE.md`); revisão dos termos (9.4) pendente | Participante |
| Todos os links públicos abrindo em aba anônima | Depende da publicação | Participante |
| Selo "Projeto enviado" registrado | Depende da submissão; enviar cedo e não esvaziar o campo do pitch | Participante |
| Check-in (bônus) | Confirmar com a organização; não afirmar sem confirmação | Participante |

## 7. Lacunas e bloqueios restantes

1. **Respostas da organização** (`EDITAL_DUVIDAS_ANALISE.md`): copyleft em ferramentas (solc, Chromium), Sepolia, 9.4, laboratório, demo, selo e check-in.
2. **EP-04** (D10/D13): proposta em `EP04_PROPOSTA_TECNICA.md`; aguarda autorização. A ancoragem por EOA dispensa compilador; a simulação depende de liberação.
3. **Nova avaliação da v1.3:** proposta em `NOVA_AVALIACAO_PROPOSTA.md`; aguarda o benchmark da frente separada.
4. **Publicação e submissão** (D14): autorização do participante.
5. **Teste com pessoas e em navegador real:** não realizados.
6. **R33** (aberto, mitigado), R32 e R34 (residuais lexicais) e R27 (sem avaliação independente).
7. **Bundle de 927 KB** (R10), não otimizado.

## 8. Commits locais desta etapa

| Commit | Conteúdo |
|---|---|
| `1b23f59` | A/B/C, ficha de evidência, matriz dos três cenários, `RULES_VERSION` |
| (seguinte) | Evidências `consolidation` (log TAP), propostas da EP-04 e da nova avaliação, este relatório |
