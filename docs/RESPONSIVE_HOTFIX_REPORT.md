# Hotfix responsivo pós-deploy: relatório de homologação

**Data:** 04/12/2026.

**Checkpoint anterior:** tag `pre-responsive-hotfix` → `48fd0e6366c6be7a90109f4e3ad982cb338eabc8`.

**Preservados:**
- tag `gold-master` original (`21b34f4`, não movida);
- núcleo, rules-v1.3 e congelamento v3;
- contratos e Sepolia;
- CSP, dependências e licenciamento;
- comportamento funcional.

## 1. Reprodução e causa raiz (comprovadas)

As medições foram feitas na demo pública `aegis-hacklab-glina-2026.pages.dev`, por navegação normal, com Chromium em 1024, 1280, 1440 e 1920 px.

| Bug | Medição antes | Causa raiz | Correção |
|---|---|---|---|
| **BUG-UI-001**: aba "Matriz" cortada no Trust Explorer | Barra com 1086 px visíveis e 1190 px de conteúdo; a última aba terminava 99 px além da borda da barra, em todas as larguras de desktop | As abas usavam `white-space: nowrap` com `overflow-x: auto`. O refinamento visual anterior (meu) acrescentou `scrollbar-width: none`, o que escondeu a barra de rolagem: a aba ficou cortada e a rolagem, invisível | As abas quebram em linhas (`flex-wrap`), sem rolagem escondida. No celular viram grade de 2 a 3 colunas. Não se usou `overflow: hidden` |
| **BUG-UI-002**: desktop comprimido | `main` limitado a 1120 px nas rotas Anatomia e Trust Explorer (`--content-max`) e a 1320 px no Investor Shield. Em 1920 px, 41% da largura ficava sem uso | Limites de largura fixos e pequenos para telas largas | Largura útil fluida até 1560 px, com margens proporcionais (`clamp`). Títulos e parágrafos limitados por medida de leitura (`ch`). Grades com mais colunas a partir de 1500 px. Anatomia em 2 colunas entre 960 e 1279 px e em 3 a partir de 1280 |
| Achado extra: ícone do Laboratório vazio | Aba "Laboratório" e etapa 6 da Anatomia sem ícone | O ícone `lock` não existia no conjunto de ícones e era desenhado vazio | Ícone de cadeado acrescentado (`icons.tsx`) |
| Achado extra: navegação a 320 px | Links principais com 305 px de conteúdo em 288 px de espaço ("Trust Explorer" recortado) | Espaçamento dos links acima do espaço disponível | Espaçamento compacto abaixo de 375 px |
| Achado extra: cabeçalho a 768 px | Navegação espremida em 142 px (329 px de conteúdo), sobreposta à ajuda e ao tema. Popover de ajuda saindo pela esquerda | Entre 560 e 1099 px, todos os itens tentavam caber numa linha só | Cabeçalho em duas linhas entre 560 e 1099 px: marca e controles em cima, navegação inteira embaixo. Estado de processamento só com ícone até 899 px |
| Achado extra: faixa de etapas da Anatomia (celular) | Faixa rolável com a etapa atual podendo ficar fora da vista | Comportamento esperado de carrossel, sem trazer a etapa atual para a vista | A etapa atual é centralizada na faixa ao mudar. Barra de rolagem fina visível e borda de continuidade |

## 2. Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `apps/web/src/styles.css` | Correções de largura, abas, cabeçalho e Anatomia |
| `apps/web/src/icons.tsx` | Ícone `lock` |
| `apps/web/src/anatomy.tsx` | Centraliza a etapa atual na faixa do celular (apresentação) |
| `apps/web/e2e/responsive.spec.ts` | Novo teste de regressão por elemento |

## 3. Testes de regressão (novos)

`apps/web/e2e/responsive.spec.ts` cobre 13 larguras (320, 360, 390, 414, 768, 960, 1024, 1280, 1366, 1440, 1536, 1600 e 1920 px), nos dois temas.

**O que é verificado:**
- **Por elemento, e não só a rolagem da página:** nenhum elemento do cabeçalho, do conteúdo ou do rodapé fica além da viewport, e nenhum contêiner recorta conteúdo. As tabelas roláveis (`.table-wrap`) e a faixa de etapas da Anatomia são verificadas à parte.
- **Trust Explorer:** todas as abas ficam dentro da barra; "Matriz" fica visível e dentro da viewport; Home e End levam o foco à primeira e à última aba, que fica selecionada.
- **Desktop largo:** em 1440, 1600 e 1920 px, o conteúdo usa pelo menos 80% da largura, com o parágrafo de abertura limitado a cerca de 90 caracteres.
- **Cabeçalho e ajuda:** nenhum controle sobreposto e o popover de ajuda dentro da tela, em todas as larguras.
- **Faixa da Anatomia:** barra de rolagem visível e última etapa alcançável.

**Zoom:** equivale a uma viewport CSS menor. 1920 px a 125% = 1536 px; a 150% = 1280 px; a 200% = 960 px. Todas essas larguras estão na matriz.

## 4. Validação completa

| Verificação | Resultado |
|---|---|
| Lint e typecheck | 0 erros |
| Suíte completa | **438/438** |
| Mutação | **57/57** |
| Navegador | **114 aprovados, 0 falhas, 18 pulados por condição** (matrizes só no desktop e consulta ao vivo só sob demanda). Inclui os 6 testes novos |
| Congelamentos e regras | Íntegros (suíte) |

## 5. Capturas

- **Antes:** demo pública, em `evidence/responsive-hotfix/before/`.
- **Depois:** local, em `evidence/responsive-hotfix/after/`.
- **Matriz de larguras:** 360, 390, 1366 e 1920 px, claro e escuro, em `evidence/responsive-hotfix/screenshots/`.

## 6. Limitações

- As tabelas extensas do Trust Explorer (por exemplo, a Matriz) continuam roláveis na horizontal dentro do próprio cartão no celular. É um comportamento intencional, com barra visível; a página em si não rola na horizontal.
- O zoom foi homologado por largura CSS equivalente, não pelo controle de zoom do navegador.
