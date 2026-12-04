# Integração visual P0 — "Égide em Quatro Faces" · Relatório

Data: 03/12/2026, das 14h51 às 15h05 BRT aproximadamente (cerca de 15 min de 180 de timebox). Produto: AEGIS v3.2. Regras: rules-v1.1 (inalteradas).
Tudo foi local: sem push, publicação ou deploy, sem dependência nova, sem telemetria, sem EVM, Chromium ou solc. O conjunto reservado não foi executado. A EP-04 não foi iniciada.

## 1. Pré-verificações

| Item | Resultado |
|---|---|
| Estado do Git | Limpo em `15c9f98` |
| Checkpoint | Tag local `pre-frontend-p0` em `15c9f98` |
| rules-v1.1 (14 hashes) e rules-v1.0 (13 hashes contra o commit 344487d) | Conferidos antes e depois (`frozen-rules.test.ts` 2/2). `git diff 53857bc -- packages/core/src tools/dataset` vazio |
| Pacote visual `AEGIS_Cloud_05_Creative_Direction.zip` | sha256 `a6815645a63c5cf1cd905c672636aef90270a674b2b9c3a09402d2b8c2702d83`. Não foi informado hash esperado; registrei o valor. Extraído em pasta temporária isolada fora do repositório. `MANIFEST.sha256` conferido: todos os arquivos OK |

### Inspeção dos ativos

| Ativo | Resultado |
|---|---|
| 11 SVG de `brand/` | Nenhum `<script>`, manipulador de evento, `javascript:`, `foreignObject`, imagem embutida ou referência externa. Contêm só `path`, `rect`, `clipPath`, `text` e um bloco `<metadata>` C2PA de proveniência (passivo, registrado em R29). Os cinco necessários foram copiados **sem alteração** para `apps/web/public/brand/` e são carregados por `<img>`, onde SVG não executa script |
| Fontes | Nenhum arquivo de fonte: só fontes do sistema (sem SIL OFL nem outra licença de terceiros) |
| Ícones | Desenho próprio do pacote. Os caminhos foram transcritos como JSX em `icons.tsx`; o ícone `hash` foi desenhado nesta integração |
| `prototype/app.js` | **Não importado nem executado.** Ele usa injeção de HTML com dados fictícios. Só os caminhos dos ícones foram reaproveitados, como dados |
| `prototype/styles.css` | Não copiado. A folha nova foi escrita a partir de `AEGIS_DESIGN_TOKENS.json` |
| Licença | Os ativos são próprios do projeto (pacote gerado para o AEGIS) e não incluem terceiros |

## 2. Funcionalidades integradas

Todas consomem o núcleo real (`assess`/`verify` do `@aegis/core`), sem respostas fixas.

| Área | O que mudou |
|---|---|
| Identidade | Lockup horizontal (variante escura e clara conforme o tema), símbolo, favicon, paleta Noite / Gelo Égide / Bronze Sinete, fontes do sistema, rodapé discreto "Projeto de Valhalla Over Digital" |
| Temas | Escuro (padrão) e claro: seguem `prefers-color-scheme`, com alternador manual guardado no navegador (sem envio a lugar nenhum) |
| Página inicial | "Confira antes de agir." e "Quatro dimensões de segurança. Nenhuma compensa a outra.", aviso de cenário fictício, verificador unificado |
| Verificador | Detecção automática do tipo, seleção manual (Automático, Link, Carteira, Código ou mensagem, PDF, Transação), exemplos fictícios em botões, verificação de link, carteira (rede e finalidade), código e mensagem, PDF (SHA-256 local, até 20 MB) e transação ERC-20 |
| Resultado (ordem pensada para o celular) | **Recomendação → motivo principal → o que fazer → limitações** (incluindo "Atualidade não confirmada na rede…" quando se aplica) → quatro faces → sinais fortes → comparação de mensagem → links → transação → detalhes técnicos recolhidos |
| Quatro faces | 1 Procedência, 2 Validade e atualidade, 3 Engenharia social, 4 Autorização financeira. Cada uma tem estado próprio (ícone, texto e borda), sem selo agregado. Faces sem dado aparecem como "Não se aplica" ou "Nenhum sinal pelas regras", nunca em verde |
| Comparação de mensagens | Três estados distintos: **Igualdade exata**, **Equivalente após normalização permitida** e **Divergência real** (com trechos oficial e recebido). Também há o caso "Texto não informado" (só código) |
| Human Shield | Sinais fortes sempre visíveis fora de `<details>`. Os demais ficam em divulgação progressiva, com regra, evidência e limitação |
| Transaction Guard | Resumo, valor, contraparte, efeito, motivos e o aviso "Decodificação local: nada foi executado, simulado nem transmitido". Detalhes técnicos (rede, função, seletor, parâmetros) ficam recolhidos |
| Para a banca (`#/banca`) | Explicação, cenários de demonstração, avaliação da rules-v1.0 (matriz, sensibilidade, falsa tranquilização e outras métricas com IC de Wilson), aviso de que a v1.1 não foi avaliada, laboratório antes/depois, matriz D01–D14 e pendências (EVM e testnet como **pendentes**). Os números vêm de `dist/evidence/banca.json`, **gerado no build a partir das evidências versionadas**; nenhuma métrica está digitada no código da página (há teste para isso) |
| Acessibilidade estrutural | Link "Pular para o conteúdo", `lang="pt-BR"`, rótulos em todos os campos, foco visível de 3 px, foco movido para o título do resultado, `aria-live`, `aria-current` na navegação, alvos de toque de 44 px ou mais, estados com texto e ícone (não só cor), bordas diferentes por estado e `prefers-reduced-motion`. **Nada disso foi testado com leitor de tela ou em navegador** |

## 3. Segurança preservada

- CSP do `index.html` **idêntica**: sem `unsafe-inline`, `connect-src 'self'`.
- Nenhuma API de injeção de HTML. O teste estático cobre `main.tsx`, `result-view.tsx`, `assessment-view.tsx`, `banca.tsx`, `icons.tsx` e `registry-client.ts`.
- Nenhum link montado a partir da entrada, e a URL colada nunca é acessada.
- Os únicos `<svg>` renderizados são ícones próprios com `aria-hidden` (verificado com cargas maliciosas).
- O build continua bloqueando `apps/lab`, `tools`, `contracts` e `node:*` no bundle. O resumo da banca é gerado pelo script de build, que roda em Node e não entra no bundle.
- O servidor local (`tools/e2e/serve-static.ts`) escuta só em 127.0.0.1, aceita só GET e HEAD e serve só `apps/web/dist`. Acrescentei os tipos `.svg` e `.pdf`, necessários com `nosniff`.
- Nenhuma mudança em Trust Core, Human Shield, Transaction Guard, síntese, adaptadores, assinaturas, autoridade, revogação ou comparação exata de URL.

## 4. Resultados efetivamente medidos (commit `f06115098b0e4e9e5383422b4ed864d18df58cbb`)

| Verificação | Resultado |
|---|---|
| `npm run lint` | sem erros |
| `npm run typecheck` | sem erros |
| `npm test` | **269/269** (265 anteriores + 4 novos de interface) |
| Testes de interface (`web-xss.test.ts`, renderização estática sem navegador) | 10/10 |
| Integridade das regras (v1.0 no Git, v1.1 na árvore) | 2/2 |
| `npm run build` | OK. `app.js` com 838.848 bytes, `styles.css` com 17.304 bytes |
| Servidor local (requisições HTTP com `curl`) | `/`, `app.js`, `styles.css`, SVG de marca, `evidence/banca.json` e registro: HTTP 200 com o tipo correto |
| Evidência | `evidence/frontend-p0/checks.json`: 5/5 PASS |

Os testes novos de interface:
1. A comparação de mensagem distingue os três estados, e a equivalência não aparece como divergência.
2. Nas quatro faces, procedência verde não vira selo, as faces ausentes aparecem como "Não se aplica", a ressalva de atualidade aparece e o alerta crítico vem antes de qualquer `<details>`.
3. A página da banca lê números do build e não tem métricas fixas no código.
4. **Integração:** resultados reais do núcleo com o registro de demonstração (link oficial → OK; golpe com senha → PERIGO com sinais fortes; carteira não registrada em mensagem → ALERTA) são renderizados pelo componente real.

**Não medido:** comportamento em navegador real, quebra de layout em 320, 390, 768 e 1280 px, contraste no produto (o relatório do pacote mediu 66 pares sobre os tokens do protótipo), leitor de tela, tempo de decisão. **Não há capturas de tela**: nenhum meio autorizado de captura foi usado.

## 5. Como abrir

```
npm run preview:web
```

Depois, abra **http://127.0.0.1:4321/** no seu navegador. A página da banca fica em **http://127.0.0.1:4321/#/banca**.

O comando faz o build e serve `apps/web/dist` só em 127.0.0.1. Se o build já existir: `node tools/e2e/serve-static.ts 4321`.

## 6. Checklist de validação visual manual

Para executar no seu navegador. Marque o que confere e anote o que não confere.

1. [ ] Abrir em 1280 px: cabeçalho com o lockup, navegação "Verificar / Para a banca", botão de tema; sem rolagem horizontal.
2. [ ] Tema: o alternador muda entre escuro e claro e o lockup troca de variante; recarregar mantém a escolha.
3. [ ] Em 390 px e 320 px (ferramentas do navegador), sem rolagem horizontal; tipos de entrada quebram linha; botão "Verificar" em largura total.
4. [ ] Em 768 px, faces em 2 colunas; em 1280 px, em 4 colunas.
5. [ ] Exemplo "Portal oficial": "Sem contradições encontradas"; face 1 "Reconhecido"; face 2 com a ressalva de atualidade; faces 3 e 4 sem verde ("Nenhum sinal pelas regras" e "Não se aplica").
6. [ ] "Endereço parecido" e "Link com usuário embutido": PERIGO ou ALERTA, com motivo principal legível sem abrir detalhes.
7. [ ] "Mensagem com pressão e pedido de senha": PERIGO; bloco "Sinais fortes encontrados" visível sem abrir nada.
8. [ ] "Mensagem adulterada com código verdadeiro": comparação "Divergência real" com trechos oficial e recebido.
9. [ ] "Código de comunicado" sozinho: comparação "Texto não informado", com o texto oficial aberto.
10. [ ] "Mensagem citando carteira não registrada": ALERTA, sem acusar golpe.
11. [ ] Carteira oficial (Sepolia, aporte): reconhecida; trocar a rede ou a finalidade muda o resultado.
12. [ ] Transação: os cinco exemplos; "Permissão ILIMITADA" dá PERIGO; "Função desconhecida" dá ABSTÉM com face 4 "Indeterminado"; o aviso "nada foi executado" aparece.
13. [ ] PDF: baixar os dois exemplos fictícios e verificar; o oficial é reconhecido e o alterado não.
14. [ ] Teclado: Tab desde o topo (o primeiro é "Pular para o conteúdo"), foco visível em todos os controles, Enter verifica, o foco vai para o título do resultado.
15. [ ] Escala de cinza (ferramenta do navegador ou do sistema): estados distinguíveis por ícone, texto e borda.
16. [ ] Movimento reduzido ativado no sistema: sem animação de entrada.
17. [ ] Para a banca: tabela com 14 entregas, métricas da v1.0 com IC, aviso "A v1.1 não foi avaliada", EVM e testnet como pendentes.
18. [ ] Console do navegador sem erros de CSP.

## 7. Arquivos modificados

- **Novos:**
  - `apps/web/src/icons.tsx`
  - `apps/web/src/banca.tsx`
  - `apps/web/public/brand/` (5 SVG originais)
  - `tools/evidence/collect-frontend-p0.ts`
  - `evidence/frontend-p0/checks.json`
  - este relatório
- **Reescritos:**
  - `apps/web/src/main.tsx` (layout, rotas por hash, tema; lógica de verificação preservada)
  - `apps/web/src/assessment-view.tsx` (veredito, faces, PDF)
  - `apps/web/src/result-view.tsx` (detalhes e comparação)
  - `apps/web/src/styles.css`
- **Alterados:**
  - `apps/web/src/index.html` (favicon, título; CSP igual)
  - `apps/web/build.ts` (resumo da banca)
  - `tools/e2e/serve-static.ts` (tipos svg e pdf)
  - `package.json` (script `preview:web`)
  - `tools/test/web-xss.test.ts` (4 testes novos; a verificação de `<svg>` passou a aceitar só ícones próprios sem atributos de evento)
  - `docs/riscos.md` (R10 atualizado, R28 e R29 novos)

## 8. Changelog da integração

- Marca AEGIS (lockup, símbolo, favicon) integrada a partir dos ativos aprovados, sem alteração.
- Tokens Noite e Dia, estados com forma de borda própria, `prefers-color-scheme` e alternador manual.
- Veredito com ação primeiro e ressalva de atualidade; quatro faces sempre na mesma ordem.
- Comparação de mensagem com igualdade exata, equivalência de apresentação e divergência real.
- Sinais fortes fora de áreas recolhidas; detalhes técnicos em divulgação progressiva.
- Novo exemplo fictício: mensagem citando carteira não registrada (exercita S3 da rules-v1.1).
- Página "Para a banca" alimentada por evidências geradas no build.
- Script `preview:web` e tipos MIME `.svg` e `.pdf` no servidor local.

## 9. Pendências

1. **Validação em navegador** (checklist do §6) e medição de contraste no produto.
2. Telas do laboratório, aprovação e monitoramento no novo visual (P1 do plano), central de evidências completa e página de marca: não feitas.
3. Teste com usuários e medição do tempo de decisão: não realizados.
4. Otimização do bundle (R10) e, se desejado, remoção dos metadados C2PA dos SVG (R29).
5. D13 (testnet) e D10 (simulação EVM): pendentes, e indicados assim na página da banca.

## 10. Commits locais e estado do Git

| Commit | Conteúdo |
|---|---|
| `f061150` | Código da integração visual e testes |
| (seguinte) | Evidência `frontend-p0`, riscos e este relatório |

Tags locais: `rules-v1.0-frozen`, `ep03-eval-checkpoint`, `rules-v1.1-frozen` e `pre-frontend-p0`. Branch `main`, sem remoto, árvore limpa após o commit de documentação.
