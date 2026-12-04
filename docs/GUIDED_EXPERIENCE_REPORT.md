# Guided Experience: relatório

**Data:** 04/12/2026.

**Checkpoint anterior:** tag `pre-guided-experience` → `a275bac01f17a7f3c2446f0341f582f400c645cf`. A árvore estava limpa.

**Escopo:** intervenção localizada na camada de apresentação, com testes e documentos.

**Inalterados:**
- núcleo (`packages/core`) e rules-v1.3;
- congelamento científico v3 (nenhum dos 33 arquivos foi tocado);
- contratos Sepolia;
- CSP;
- dependências (`package.json` e lockfile).

Não houve novo redesign.

## 1. O que foi feito

| Pedido | Implementação |
|---|---|
| Recepção opcional | Painel discreto na coluna esquerda, abaixo da proposta de valor: "Investir não precisa ser complicado. Proteger-se também não." Explica que não é preciso conhecer blockchain nem programação. Não é splash, modal, questionário nem cadastro. O verificador e o caso em destaque continuam visíveis e utilizáveis |
| Três caminhos e acesso direto | Caminho 1, "Recebi uma mensagem ou um link": modo automático, com foco no campo. Caminho 2, "Pediram para eu pagar ou assinar": modo transação, com foco na solicitação. Caminho 3, "Quero aprender a me proteger": experiência guiada. "Já conheço o AEGIS — ir direto ao verificador": foco no campo. Todos usam funções que já existiam |
| Dispensa e reabertura | Botão "Fechar a orientação inicial" (×). A Ajuda ganhou "Mostrar a orientação inicial", que funciona também a partir da Anatomia e do Trust Explorer, voltando ao verificador. Nenhuma rota nova |
| Links diretos preservados | `#/?caso=bonus` abre o caso sem a recepção. `#/anatomia` e `#/evidencias/<aba>` continuam iguais |
| Experiência guiada (3 etapas) | Usa o caso fictício do bônus, executado pelo **núcleo real**. Etapa 1: a mensagem recebida e os sinais de engenharia social encontrados pelas regras. Etapa 2: o efeito financeiro (`plainRisk` e `effectsByTime`, derivados da decodificação real). Etapa 3: a recomendação, o motivo e a próxima ação, com o **mesmo texto do veredito** (`recommendationOf`). Cada etapa destaca a parte correspondente do resultado. No fim, oferece uma verificação livre ou a Anatomia. Não há motor novo nem resultado fixo, e nada é executado ou transmitido |
| Linguagem simples | 11 explicações curtas (glossário fixo). Carteira, token, smart contract, approve, spender, **revogação no registro** e **revogação de permissão** (diferenciadas), procedência, engenharia social, atualidade e Sepolia. Cada termo é um botão nativo: abre por clique, toque, Enter ou Espaço e fecha com Esc. Aparecem na recepção, nas dimensões, na ficha de autorização, no bloco de atualidade e na guia. O glossário completo fica na Ajuda. Nenhuma recomendação de investimento |
| Precedência da recomendação | Depois de uma verificação, a guia fica em `.shield-more`. No desktop é a coluna esquerda, ao lado do resultado. No celular aparece **depois** do resultado (teste de ordem no documento). A recepção some após a verificação, salvo se a pessoa reabrir pela Ajuda |
| Mesma classificação para todos | O iniciante e o especialista veem o mesmo resultado. A guia só explica o que já está na tela |

## 2. Privacidade

A única preferência nova é `localStorage["aegis-welcome-dismissed"] = "1"`, que lembra que a recepção foi fechada. É estado de interface, não sensível. O teste confirma que só `aegis-theme` e `aegis-welcome-dismissed` existem entre as chaves `aegis-*` depois do uso.

Não há telemetria, perfil, cadastro, banco de dados, serviço externo nem conexão de carteira. Nenhuma entrada da pessoa é armazenada.

## 3. Homologação e regressão (resultados obtidos)

| Verificação | Resultado |
|---|---|
| Lint e typecheck | 0 erros |
| Suíte completa | **438/438** |
| Mutação | **57/57** |
| Build | ok |
| Navegador (desktop e mobile) | **108 aprovados, 0 falhas, 12 pulados por condição declarada.** Inclui os 10 novos testes de `guided.spec.ts`. Os testes anteriores continuam passando: bônus, exemplos, PDF, respostas fora de ordem, XSS, CSP, teclado, contraste, movimento reduzido, larguras 320–1920 nos dois temas e consulta sem rede |
| Testes novos (`apps/web/e2e/guided.spec.ts`) | Primeiro acesso nos dois temas, dispensa lembrada, reabertura pela Ajuda (inclusive de outra rota), os três caminhos e o acesso direto, guia em 3 etapas com resultado real e precedência da recomendação, glossário por teclado com Esc, links diretos sem requisição externa |
| Congelamentos | rules-v1.3, v2 e v3 conferidos pela suíte |
| Export público | ver a versão candidata (`evidence/public-export/check.json`) |
| Desempenho | JS próprio de 132,0 para 143,5 KiB. Rota inicial em 347 ms; caso do bônus com mediana de 201 ms. Máquina local, execução única por rota (`evidence/perf/performance.json`) |

**Capturas reais:** `evidence/guided-experience/screenshots/`. Recepção no desktop e no celular, nos dois temas, e guia nas etapas 1 e 3, no desktop e no celular.

## 4. O que não foi feito ou medido

- Não houve teste com pessoas. O roteiro está em `docs/BEGINNER_USER_TEST_SCRIPT.md`, mas nenhuma sessão foi feita.
- A meta de 10 segundos **não** foi medida com usuários.
- A guia cobre só o caso do bônus.
