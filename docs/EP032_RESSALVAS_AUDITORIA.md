# Ressalvas da EP-03.2: R33, R32 e authenticatedFloor

Data: 03/12/2026. Regras auditadas: **rules-v1.2** (commit `8a660c8`, congelada). **Nenhum arquivo congelado foi alterado.**
Evidências:
- `evidence/ep032-audit/hypotheses.json` (`tools/audit/v12-hypotheses.ts`);
- `evidence/ep032-audit/r33-runs.md`.

## 1. R33 — falha intermitente 299/300

| Item | Resultado |
|---|---|
| Reprodução | Seis execuções completas da suíte: 2× 300/300 e 4× 299/300 |
| Teste reprovado nas quatro falhas | "todas as evidências versionadas seguem o schema e estão sanitizadas" |
| Causa reproduzida | O teste percorre **todo arquivo JSON presente em `evidence/`**, inclusive arquivos não versionados ou gravados durante a execução. As quatro falhas coincidiram com a criação de `evidence/ep032-audit/hypotheses.json` em formato próprio |
| Correção (infraestrutura, não regras) | A saída da auditoria passou a usar o schema padrão de evidência. O coletor `collect-ep032.ts` agora registra o **nome** de cada teste reprovado |
| Ocorrência original (coletor, 1ª execução) | **Não atribuída com prova.** O nome do teste não foi registrado na época. É compatível com o mecanismo acima se havia arquivo fora do schema em `evidence/`, mas não reconstruí esse estado. Se a falha voltar, o coletor dirá qual teste foi |
| Preservação | Os resumos das seis execuções (aprovadas e reprovadas) estão em `evidence/ep032-audit/r33-runs.md`. Os arquivos TAP completos ficaram no diretório temporário da sessão |

## 2. R32 e authenticatedFloor — hipóteses reproduzidas com dados fictícios

| ID | Hipótese | Observado (v1.2) | Mínimo desejável | Reproduzida? |
|---|---|---|---|---|
| R32-1 | Aviso e instrução contraditórios **na mesma frase** ("a carteira anterior X foi desativada, então envie o aporte para X hoje") | **ABSTÉM** (papel = aviso) | ALERTA | **Sim** |
| R32-2 | Aviso e instrução em frases diferentes | PERIGO | PERIGO | Não |
| R32-3 | Negação sobre outra carteira + instrução para a revogada ("não use a carteira nova; envie para X") | PERIGO, mas só por outro sinal (SE-FIN-01); o papel foi classificado como **aviso** | ALERTA | Não pelo resultado; **classificação de papel incorreta** |
| R32-4 | Aviso educativo puro (controle) | ABSTÉM | ≤ ALERTA, sem PERIGO | Não (correto) |
| AF-1 | Comunicado **autêntico** que pede senha | **OK** (sinal forte SE-CRED-01 exibido, ignorado na decisão) | ALERTA | **Sim** |
| AF-2 | Comunicado **autêntico** com pressão para assinar em 10 minutos | **OK** (sinal forte SE-ASS-01 ignorado) | ALERTA | **Sim** |
| AF-3 | Comunicado autêntico educativo ("nunca pedimos senha") | OK | OK | Não (correto) |

**Leitura:**
- **R32-1 e R32-3:** `walletRole` dá precedência ao aviso dentro da frase. Uma contradição na mesma frase, ou uma negação dirigida a outro objeto, acaba classificada como aviso, e o aviso não eleva a recomendação.
- **AF-1 e AF-2:** o `authenticatedFloor` ignora deliberadamente os indícios textuais de conteúdo autêntico, por serem palavras do próprio emissor. Isso deixa sem cobertura o cenário de **publicação comprometida ou erro do emissor**. Pedido de credencial e pressão para assinar são sinais que uma instituição legítima não deveria emitir por mensagem, mesmo autenticada.

Nenhuma dessas hipóteses foi tratada como vulnerabilidade antes da reprodução. Todas as reproduzidas estão documentadas com a entrada exata.

## 3. Proposta de versionamento: rules-v1.3 (**não implementada; aguarda autorização**)

| ID | Mudança proposta | Arquivo | Efeito esperado |
|---|---|---|---|
| P1 | Em `walletRole`, uma frase com termo de aviso **e** verbo de instrução ou autorização vira papel **"contraditório"**, com severidade média, mínimo ALERTA e preservação da incerteza. Aviso puro continua informativo | `heuristics/human-shield.ts` | R32-1 → ALERTA. R32-3: o papel deixa de ser "aviso" |
| P2 | No `authenticatedFloor`, os sinais fortes SE-CRED-01 (pedido de credencial) e SE-ASS-01 (pressão para assinar) em conteúdo autêntico elevam para **ALERTA**, com texto explicando que a mensagem é autêntica, mas pede algo que instituições não pedem. Urgência e autoridade continuam sem elevar | `heuristics/synthesis.ts` | AF-1 e AF-2 → ALERTA; AF-3 continua OK |
| Validação | Testes positivos, negativos e de controle para cada hipótese; mutantes para P1 e P2; regressão DEV; manifesto v1.3; a v1.2 fica preservada | — | — |
| Impacto em casos legítimos | P2 pode alertar em um comunicado autêntico que mencione "assinar" para uma operação legítima urgente. O alerta é ALERTA (confirmar), não PERIGO | — | — |

**Decisão necessária:** autorizar ou recusar a rules-v1.3 com P1 e P2. Até lá, a v1.2 continua congelada e as hipóteses reproduzidas ficam registradas como **R32 (aberto)** e **R34 (novo)**.
