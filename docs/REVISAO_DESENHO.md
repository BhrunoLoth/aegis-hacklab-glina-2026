# Revisão de desenho da interface do investidor (D01) — EP-03

> **Método:** inspeção do código-fonte (`apps/web/src`) e da renderização estática (SSR em teste). **Não** houve teste em navegador
> (Chromium segue suspenso), teste com usuários nem medição de tempo de decisão. Renderização estática não equivale a teste em navegador.
> Revisor: o mesmo autor do código (sem independência).

## 1. Critérios e achados

| # | Critério | Evidência no código | Situação |
|---|---|---|---|
| 1 | Recomendação de ação no topo, antes do detalhe técnico | `assessment-view.tsx`: título "Recomendação: …" com texto curto do que fazer | Atende |
| 2 | Quatro dimensões separadas e nomeadas | Seções "1–2. Procedência…", "3. Indícios…", "4. Efeito da transação" | Atende |
| 3 | Não transformar procedência em garantia | OK = "Sem contradições encontradas… não garante que a operação seja segura"; nota "não é selo de segurança" | Atende |
| 4 | Abstenção explícita, sem acusar nem aprovar | ABSTEM = "Sem elementos suficientes… não é aprovação nem acusação" | Atende |
| 5 | Cor não é o único sinal | Ícone + rótulo textual em cada estado; ícone com `aria-hidden` | Atende (contraste não medido) |
| 6 | Leitor de tela recebe o resultado | Região `aria-live="polite"`; foco movido para `#result-title` ao concluir | Atende por inspeção; não testado com leitor de tela |
| 7 | Idioma e rótulos | `<html lang="pt-BR">`; campos com `<label>` e `aria-describedby` nas dicas | Atende |
| 8 | Foco visível e tela estreita | `:focus-visible` e `@media (max-width: 30rem)` em `styles.css` | Atende por inspeção |
| 9 | Links da mensagem não são abertos | Seção "Links da mensagem (verificados sem abrir)"; conteúdo renderizado como texto (teste XSS) | Atende |
| 10 | Transação explicada em linguagem simples | Painel com operação, contraparte (registrada ou não), valor formatado em pt-BR, permissão e efeito esperado, com motivos e orientação | Atende |
| 11 | Premissas visíveis | Ex.: carteira sem finalidade informada → premissa "depósito" exibida | Atende |
| 12 | Meta de ~10 s para decidir | Recomendação em uma linha no topo | **Não medido**; objetivo de desenho |

## 2. Limitações e pendências
- Sem teste em navegador real, contraste de cores não medido (WCAG não declarado).
- Sem teste de usabilidade com pessoas leigas; compreensão dos alertas é hipótese.
- O identificador técnico da regra (ex.: `SE-URG-01`) aparece em negrito antes da explicação em linguagem comum; para leigos, isso pode desviar a atenção. Ajuste de baixo risco candidato à EP-04 (não feito agora para não alterar a interface sem teste).
- Recomendação para a EP-04 (se autorizada): teste rápido de compreensão com voluntários fictícios/consentidos e verificação de contraste.
