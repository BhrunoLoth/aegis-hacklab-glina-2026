# Homologação em navegador real

- **Data:** 03/12/2026, noite (BRT).
- **Commits:** suíte em `948b112`; rodada final em `9427c75`, após a divisão de código.
- **Ferramenta:** Playwright 1.65.2 com o Chromium headless de testes (local, 127.0.0.1), liberado pela ADR-0003.
- **Evidências:**
  - `evidence/browser/homolog.json`;
  - log completo em `evidence/browser/logs/playwright.log`;
  - **40 capturas reais** em `evidence/browser/screenshots/`.

## 1. Resultado

**63 aprovados, 0 reprovados e 7 pulados por desenho.**

- **Suítes:** `apps/web/e2e/homolog.spec.ts` (nova), `verify.spec.ts` (EP-01, ajustada) e `perf.spec.ts`.
- **Projetos:** desktop (1280×720) e mobile (Pixel 7, toque).
- **O que é pulado no mobile, por desenho:** a matriz completa de exemplos, a jornada inteira da Anatomia, o envio de PDF, as larguras e o desempenho. O mobile roda o percurso reduzido.

| Área | Cobertura |
|---|---|
| Investor Shield | Aviso de cenário fictício; CSP declarada; nenhuma requisição externa; nenhum erro de console |
| Caso do bônus | PERIGO; cinco camadas; rótulo do modelo; evidência EVM registrada "não é execução ao vivo"; ficha da consulta; link direto `#/?caso=bonus` |
| Modos de entrada | Todos os exemplos (11) com resultado; transação com os cinco riscos esperados (BAIXO, PERIGO, BAIXO, BAIXO, INDETERMINADO); carteira por rede; código; mensagem; PDF |
| Comparação de mensagens | Mensagem adulterada com código verdadeiro |
| PDF | Original confere, alterado é detectado; nada é enviado |
| Código sem texto | "Código encontrado no registro", sem tranquilização indevida; o texto oficial é exibido |
| Resultado obsoleto | Editar a entrada invalida o resultado |
| Respostas fora de ordem | Primeira resposta atrasada em 1,5 s e entrada trocada nesse intervalo: a resposta antiga é descartada e só a última verificação aparece |
| Anatomia | As 11 etapas executadas no sandbox, com captura de cada etapa: comunicado autêntico com pedido perigoso (PERIGO), A/B/C, revogação e rollback, matriz dos cenários |
| Trust Explorer | Todas as abas; matriz com D10 e D13 |
| Larguras | 320, 390, 768, 1280 e 1920 px, claro e escuro, em todas as rotas: **sem rolagem horizontal** |
| Teclado | "Pular para o conteúdo"; foco visível; Enter verifica; foco vai ao título do resultado |
| Contraste (WCAG, cores computadas) | Mínimo **5,25:1** (claro) e **6,96:1** (escuro) nos seletores medidos |
| Movimento reduzido | Animações com duração ≤ 0,01 s sob `prefers-reduced-motion` |
| Não depender só de cor | Rótulo textual e ícone no risco; captura em escala de cinza pela emulação de acromatopsia do Chromium |
| XSS | Quatro cargas na entrada sem execução e sem diálogo |
| CSP | Script em linha bloqueado (`securitypolicyviolation`). A própria CSP também bloqueou a injeção de estilo tentada pelo teste |

## 2. Falhas reais encontradas e corrigidas

1. **Rolagem horizontal da Anatomia em telas estreitas.** Em 320 px, a página tinha 1.138 px de largura, porque a lista de etapas esticava a coluna do grid. Isso também deixava as etapas cobertas por outros elementos no Pixel 7. **Correção:** `grid-template-columns: minmax(0, 1fr)` e `min-width: 0` nos filhos (`9427c75`/`948b112`). Agora a largura é 320 px e as etapas são clicáveis no mobile.
2. **Rótulo da camada 3 quebrando em colunas em 390 px.** Era um `inline-flex` com `<strong>` dentro. **Correção:** bloco comum.
3. **Suíte da EP-01 desatualizada.** Os rótulos mudaram, o resultado agora recolhe o formulário ("Editar") e o código sem texto foi redesenhado. Os ajustes foram feitos sem afrouxar as asserções; o texto oficial continua exigido.

## 3. Limitações

- **Navegadores:** só Chromium. Firefox, Safari e leitores de tela reais não foram testados.
- **Contraste:** cálculo sobre seletores escolhidos, não uma auditoria completa.
- **Escopo:** sem teste com pessoas. A compreensão e o tempo de decisão humanos não foram medidos.
- **Ambiente:** servidor local. A demo publicada ainda não existe; a publicação depende de autorização.
