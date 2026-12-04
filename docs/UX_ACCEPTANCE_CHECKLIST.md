# Quiet Intelligence — checklist de aceite UX

Data: 04/12/2026.

- **Validação automatizada:** Playwright com Chromium local, projetos desktop (1280×720) e mobile (Pixel 7). Também foram executados os testes estáticos de renderização (`tools/test/web-xss.test.ts`).
- **Revisão visual:** capturas reais em `evidence/browser/screenshots/` e `evidence/quiet-intelligence/`.
- **Sem homologação humana:** nenhum item abaixo foi validado com usuários reais.

Legenda: ✅ verificado por teste automatizado · 👁 verificado por inspeção das capturas · ⚠ parcial ou com ressalva.

## Critérios do mandato

| # | Critério | Situação | Evidência |
|---|---|---|---|
| 1 | Todos os modos funcionam (automático, link, carteira, código/mensagem, PDF, transação) | ✅ | `verify.spec.ts`, `homolog.spec.ts` (exemplos, PDF original × alterado, transações, respostas fora de ordem) |
| 2 | As dimensões refletem estados reais do núcleo | ✅ | Teste "integração: resultados REAIS do núcleo… quatro faces" e o novo teste "seletor das quatro dimensões" |
| 3 | A evidência continua acessível | ✅ | "Ficha desta consulta", camadas 2–5 e EVM a um clique (teste "três níveis" e matriz de larguras) |
| 4 | Sem regressão de segurança (CSP, XSS, nenhuma requisição externa) | ✅ | Testes de XSS (estático e navegador), CSP, `guard()` sem origens externas e consulta de rede só ao clicar |
| 5 | Sem regressão de responsividade | ✅ | Matriz 320/390/768/1280/1920 × claro/escuro sem rolagem horizontal, nas três rotas |
| 6 | O teclado funciona | ✅ | Pular para o conteúdo, Enter verifica, foco no resultado. Seletor de dimensões com setas, Home e End e foco preservado. Abas do Trust Explorer com setas |
| 7 | Os dois temas funcionam e o contraste é suficiente | ✅ | Contraste ≥ 4,5:1 medido nos dois temas (`evidence/browser/homolog.json`, tempos e contraste) |
| 8 | Os testes de navegador passam | ✅ | Ver o relatório de implementação §5 |
| 9 | As regras congeladas estão intactas | ✅ | `frozen-rules.test.ts` e o congelamento v13 conferidos. Nenhum arquivo de `packages/core` foi alterado |
| 10 | O resultado inicial é menos poluído | 👁 | Antes, quatro faces, camadas EVM e ficha apareciam todas abertas. Agora o nível 1 vem primeiro e as camadas 2–5 e a investigação ficam a um clique (capturas antes × depois) |
| 11 | As três áreas são consistentes | ⚠ | Cabeçalho, tokens, raios, cores de estado e padrão de abas são compartilhados. A Anatomia não foi reestruturada (já tinha navegação temporal, A/B/C, revogação, rollback e evidências), apenas herdou os tokens |
| 12 | Não há alegação de homologação humana | ✅ | Este documento e o relatório declaram que não houve teste com usuários |

## Requisitos específicos

| Requisito | Situação | Observação |
|---|---|---|
| Recomendação e próximo passo acessíveis logo após verificar, no celular | ✅ | O formulário recolhe para "Item verificado", o foco vai ao título do resultado e o teste confere a visibilidade de `.verdict .todo` no projeto mobile |
| Alerta crítico nunca recolhido | ✅ | Teste estático (posição antes de `<details>`) e teste de navegador (visível) |
| OK neutro, sem verde de aprovação | ✅ | Veredito OK usa `tone-clear`. O token `--ok` passou a gelo neutro |
| Severidade textual | ✅ | Crítico / Atenção / Ressalva / Indeterminado / Informativo / Confere / Sem dado |
| "Sem sinais" diferente de "sem texto" | ✅ | "Nenhum sinal pelas regras" × "Não analisado" (teste existente) |
| Validade criptográfica diferente de atualidade | ✅ | Linhas distintas na dimensão 2 e bloco "Atualidade do registro" separado |
| Sem pontuação agregada nem contagem inventada | ✅ | O teste garante a ausência de porcentagem ou "pontuação" no resultado |
| Transfer diferente de approve (approve não é movimentação imediata) | ✅ | Teste "approve não é movimentação imediata" |
| uint256 máximo em unidades brutas | ✅ | 115792…639935 exibido por extenso na ficha de autorização |
| EVM registrada diferente de ao vivo | ✅ | Rótulos "não é execução ao vivo" no Transaction Guard e no Trust Explorer |
| Cabeçalho sem "100% offline" com a rede ativada | ✅ | Teste de código-fonte e rótulo "Verificação local · rede só sob demanda" |
| Movimento reduzido | ✅ | Teste com `reducedMotion: reduce` |
| Gráficos só de dados medidos | ✅ | Nenhum gráfico novo. Tabelas do Trust Explorer leem o resumo gerado no build a partir das evidências versionadas |
| Métricas v1.0 não atribuídas à v1.3 | ✅ | Aba Ciência e Limitações. Teste estático |

## Limitações conhecidas

- Sem teste com usuários: compreensão, tempo de decisão e preferência pelo novo layout não foram medidos.
- O seletor abre a dimensão mais grave. Quando há empate, abre a primeira na ordem 1→4. No caso do bônus, por isso, abre "Engenharia social" (Crítico) antes de "Autorização financeira" (também Crítico). As duas aparecem como Crítico nas abas.
- O destaque de trechos só cobre evidências textuais citadas pelas regras (“…trecho…”). Sinais de link ou de remetente aparecem na lista, sem destaque no texto.
