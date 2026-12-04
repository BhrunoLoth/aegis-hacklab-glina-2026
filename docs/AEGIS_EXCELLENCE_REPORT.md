# AEGIS — Relatório da etapa Excellence & Innovation

Data: 03/12/2026, das 16h32 às 16h55 BRT aproximadamente. Produto: AEGIS v3.2. Regras: **rules-v1.1, inalteradas** (14 hashes conferidos; rules-v1.0 conferida contra o Git).
Tudo local: sem push, deploy, dependência nova, telemetria, EVM, Solidity ou Chromium. O conjunto reservado não foi reutilizado. A EP-04 não foi iniciada.

> "A confiança não se presume. Se comprova." Esta etapa transforma a criptografia do AEGIS em algo que a banca **executa**, e não só lê.

## Como abrir

```
npm run preview:web
```

- Verificador: **http://127.0.0.1:4321/**
- Anatomia de uma fraude: **http://127.0.0.1:4321/#/anatomia**
- Trust Explorer: **http://127.0.0.1:4321/#/evidencias** (o endereço antigo `#/banca` continua funcionando)

## Incremento 1 — Correções obrigatórias da experiência (commit `eda330f`)

| Aspecto | Conteúdo |
|---|---|
| O que foi implementado | OK passou a **"Nada contradiz o registro"** em tom neutro (Gelo), nunca verde. A face 2 separa **validade criptográfica** de **atualidade**, com estado próprio em âmbar tracejado. A face 3 mostra **"Não analisado"** quando não há texto. A ação é dita uma vez, com ressalvas em chips curtos. O formulário **recolhe** numa barra ("Editar" / "Nova verificação") depois do resultado. A transação entra por **"Cole a solicitação de assinatura"**, com campos técnicos em "Avançado". O **efeito financeiro** é visual: de quem → o quê → para quem → quando, com selos "Imita endereço oficial", "Não registrado" e "Cancelado" |
| Problema resolvido | Os oito pontos da revisão manual: verde ambíguo, atualidade misturada, ausência de texto lida como "sem sinais", repetição, rolagem, campos técnicos, falta de visual das consequências |
| Requisito | D01, D02 e D04 (Anexo I: verificador e decodificador em português) |
| Diferencial | O risco principal aparece sem o usuário precisar saber o que é calldata ou EIP-712 |
| Interação | Colar e verificar; o formulário recolhe; o detalhe técnico abre sob demanda |
| Evidências e testes | `web-xss.test.ts`: OK com `tone-clear`, face 2 com `data-tone="time"`, "Não analisado" sem texto, efeito do `approve` ilimitado, leitura da solicitação sem executar nada |
| Limitações | Sem validação em navegador automatizado (R28) |
| Arquivos | `apps/web/src/{assessment-view,tx-effect,main,styles}`, `tools/test/web-xss.test.ts` |

## Incremento 2 — Sandbox criptográfico (commit `277d262`)

| Aspecto | Conteúdo |
|---|---|
| O que foi implementado | `packages/core/src/sandbox/fraud-sandbox.ts`: **autoridade de demonstração** com duas chaves descartáveis (registro e aprovador) geradas na sessão e mantidas só em memória. Registro fictício assinado (EIP-712). Adulteração de 1 byte. Aprovação de revogação assinada e verificada (`verifyWriteAuthorization`). Nova versão por `applyDraft` + `signRegistry`. Reverificação e **detecção de rollback** |
| Problema resolvido | A criptografia era invisível e não experimentável |
| Requisito | D02 (revogação autenticada, rollback), D07 (resposta), invariantes I1, I3, I4, I7 e I12 da Master Spec |
| Diferencial | Execução real do núcleo no navegador, não uma animação |
| Evidências e testes | `packages/core/test/sandbox.test.ts`, 8 testes |
| Limitações | Não é publicação institucional, blockchain nem EVM. Não prova resistência ao comprometimento do verificador, do host ou das chaves (R30) |
| Arquivos | `packages/core/src/sandbox/fraud-sandbox.ts`, `packages/core/src/index.ts`, `packages/core/test/sandbox.test.ts`. **Nenhum arquivo congelado alterado** |

Os oito testes do sandbox:
1. **Isolamento:** autoridade diferente da raiz do produto a cada sessão, registro e aprovador separados, nenhuma chave na parte pública.
2. **Recusas cruzadas:** o verificador do produto recusa o registro do sandbox (INVALID), e o sandbox recusa o registro de demonstração.
3. **1 byte adulterado** → INVALID.
4. **Isca** → PERIGO; imitadora UNRECOGNIZED.
5. **Ataques ao processo de publicação:** chave do registro não aprova; rascunho alterado depois da aprovação é recusado e a publicação é bloqueada.
6. **Revogação:** RECOGNIZED → REVOKED; v1 reapresentado → `REGRESSION_DETECTED`.
7. **Armadilha:** `approve` ilimitado para a imitadora → PERIGO com envenenamento.
8. **Comunicado antigo:** depois da revogação, ele aponta a carteira como CANCELADA.

## Incremento 3 — Anatomia de uma fraude (commit `f9ca97a`)

| Aspecto | Conteúdo |
|---|---|
| O que foi implementado | `#/anatomia`: **11 etapas em 5 atos**. Cada etapa traz o selo **"Executado agora neste navegador · sandbox"** ou **"Evidência previamente registrada · commit"**. Um painel lateral de **estado de confiança ao vivo** mostra autoridade, versão do registro, carteira oficial, carteira imitadora e integridade |
| Problema resolvido | Faltava uma jornada memorável que integrasse investidor, criptografia, laboratório e resposta |
| Requisito | D01, D02, D04, D05, D07, D08, D12 (Anexo I completo, em narrativa) |
| Diferencial | A banca **participa**: verifica, adultera, assina, publica, reverifica e tenta reapresentar a versão antiga. Carteira **imitadora** (nunca registrada, nada a revogar) e carteira **oficial comprometida** (revogada de forma autenticada) aparecem lado a lado |
| Interação | Navegação por etapas (lateral no desktop, horizontal no celular), botões de ação, "Reiniciar com novas chaves" |
| Evidências e testes | `web-xss.test.ts` exige 11 etapas, as recorded exatamente nas etapas 5, 10 e 11, uso do sandbox e proibição da raiz de confiança do produto. A lógica executada é coberta por `sandbox.test.ts` |
| Limitações | O resumo de evidências depende do build; sem teste em navegador real |
| Arquivos | `apps/web/src/{anatomy,evidence}.tsx/ts`, `apps/web/build.ts` (linhas do laboratório e do incidente) |

As 11 etapas:
1. **Comunicado adulterado:** oficial × recebido, lado a lado; "Conferir com o AEGIS" dá PERIGO e mostra a comparação "Divergência real".
2. **Investigação criptográfica:** "Verificar assinatura" e "Adulterar 1 byte" (INVALID, com o caractere alterado).
3. **Sinais de manipulação:** com evidência e limitação.
4. **Consequência da autorização:** `approve` ilimitado para a imitadora, com efeito visual e faces.
5. **Comprometimento institucional:** imitadora × oficial comprometida, e tabela L1–L6 antes/depois (evidência registrada).
6. **Controles defensivos:** dois ataques ao vivo, ambos recusados.
7. **Aprovação:** resumo recalculado, assinatura EIP-712 e digest.
8. **Revogação autenticada:** faixa de versões v1 → v2.
9. **Reverificação:** antes, depois e v1 reapresentado (rollback). O comunicado antigo continua autêntico, mas a carteira que ele cita fica CANCELADA, mostrando que autenticidade não é segurança.
10. **Resposta ao incidente:** linha do tempo registrada, planejado × medido.
11. **Comprovação científica:** métricas reais com IC e limitações.

## Incremento 4 — Trust Explorer (commit `f9ca97a`)

| Aspecto | Conteúdo |
|---|---|
| O que foi implementado | Central navegável com abas: Visão geral, Avaliação científica (matriz 3×4, métricas com IC de Wilson, aviso de v1.1 não avaliada), Laboratório (18 verificações registradas), Incidente (linha do tempo), Matriz D01–D14 e Reproduzir (comandos locais) |
| Problema resolvido | O laboratório e a ciência estavam desconectados do produto |
| Requisito | D08, D05, D07, D12, D14 (apresentação) |
| Diferencial | Todos os números vêm do build a partir das evidências versionadas (teste proíbe métricas fixas no código) |
| Arquivos | `apps/web/src/banca.tsx`, `apps/web/src/evidence.ts` |

## Incremento extra — D12, carga controlada (commit `0f297d5`)

| Aspecto | Conteúdo |
|---|---|
| O que foi implementado | `tools/lab/load-test.ts`: laboratório corrigido em 127.0.0.1, 600 requisições autenticadas com concorrência 30 e sondagem de saúde a cada 25 ms. Depois: recuperação após a janela e força bruta controlada |
| Resultado medido (evidência `evidence/d12/load-test.json`) | 293 respostas 200 e 307 respostas 429, **zero 5xx**. Latência p50 41,5 ms, p95 89,5 ms, máximo 128 ms. Saúde: 12/12 sondagens respondidas (6 com 200, 6 com 429, nenhuma 5xx). Primeiro 429 na requisição 294, com Retry-After. `/health` voltou a 200 depois da janela. Força bruta: 401 ×5, depois 429, alerta `ALERT_BRUTE_FORCE` registrado |
| Requisito | D12 (P1, necessário para o nível avançado) → **CONCLUÍDO (loopback)** |
| Limitações | Uma máquina, limitador por IP em memória; não mede capacidade de produção nem DDoS |
| Teste | `tools/test/lab-load.test.ts` (versão reduzida na suíte) |

## Incremento 5 — Cobertura, riscos e verificação (commit `fd77e68`)

- **Cobertura:** `docs/MATRIZ_COBERTURA_D10.md` relaciona cada D01–D14 a fonte, dor, funcionalidade, implementação, evidência, teste, limitação, lacuna e ação.
- **Matriz:** D12 passou a CONCLUÍDO.
- **Riscos:**
  - R28 ampliado;
  - **R30** (sandbox confundido com publicação; mitigado);
  - **R31** (achado: comunicado reconhecido que cita carteira revogada continua com recomendação OK pela política congelada; o sinal forte aparece, mas a correção exige autorização para uma rules-v1.2).
- **Evidência:** `evidence/excellence/checks.json`, 6/6 PASS.

## Resultados efetivamente medidos (árvore `fd77e68`)

| Verificação | Resultado |
|---|---|
| Lint e typecheck | sem erros |
| `npm test` | **282/282** |
| Sandbox | 8/8 |
| Interface (renderização estática, sem navegador) | 14/14 |
| Integridade rules-v1.0 (Git) e rules-v1.1 (árvore) | 2/2; arquivos congelados sem diferença desde `53857bc` |
| Build | OK; `app.js` com 905.867 bytes (R10) |
| Carga D12 | ver tabela acima |

## Avaliação crítica perante os cinco critérios

Avaliação qualitativa. **Não são notas da competição.**

| Critério | Fortalezas com evidência | Fragilidades honestas |
|---|---|---|
| **Impacto** | Protege o momento da decisão (antes de pagar, assinar ou clicar) e cobre investidor e instituição: revogação, incidente, laboratório | Sem teste com usuários reais; dados fictícios |
| **Criatividade** | Quatro dimensões que não se compensam; Anatomia com criptografia executável pela banca; carteira imitadora × oficial comprometida; rollback demonstrado | Elementos individuais (assinatura, decodificação) são técnicas conhecidas; a novidade está na integração e na experiência |
| **Validação** | Avaliação congelada e única com IC; 31/31 mutantes; laboratório 18/18; carga D12 medida; testes de isolamento do sandbox | Dataset sintético da mesma família de modelos; v1.1 sem avaliação independente; sem navegador automatizado |
| **Relevância** | Golpes reais de carteira trocada, comunicado adulterado e `approve` ilimitado; linguagem leiga; nada exige saber o que é blockchain | Testnet (D13) e simulação EVM (D10) ausentes; demo ainda não publicada |
| **Apresentação** | Identidade Égide, Anatomia guiada, Trust Explorer, temas claro e escuro, mobile pensado | A experiência não foi validada em navegador nem medida com pessoas; o vídeo e o pitch ainda não existem |

## Pendências que dependem de autorização ou resposta externa

1. **Publicação** (9.2-A): repositório público, demo sem login, pitch e vídeo.
2. **EVM e Chromium:** licenciamento ou autorização (D10 e teste em navegador).
3. **Testnet:** carteira de teste e ETH Sepolia (D13).
4. **Termos das ferramentas de IA** (9.4).
5. **rules-v1.2** para corrigir R31, com nova medição rotulada como não independente.
6. **Novo conjunto de avaliação** independente (D11).

## Commits locais desta etapa

| Commit | Conteúdo |
|---|---|
| `eda330f` | Correções da experiência |
| `277d262` | Sandbox criptográfico |
| `f9ca97a` | Anatomia de uma fraude e Trust Explorer |
| `0f297d5` | D12, carga controlada |
| `fd77e68` | Cobertura, riscos e coletor |
| (seguinte) | Evidência `excellence` e este relatório |

Branch `main`, sem remoto, árvore limpa após o último commit.
