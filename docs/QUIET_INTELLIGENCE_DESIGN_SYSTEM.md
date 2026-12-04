# AEGIS — Quiet Intelligence · Design system

Versão 1.0 (04/12/2026). Este documento consolida os tokens e componentes da camada de apresentação. Fonte única: `apps/web/src/styles.css`, seção "Quiet Intelligence" no fim do arquivo, que se sobrepõe às regras anteriores. Não há dependências novas, fontes externas, `@import` nem `url()` externa. A CSP (`style-src 'self'`) não mudou.

## 1. Princípios

1. **Decisão primeiro.** A recomendação, o motivo e a próxima ação vêm antes de qualquer explicação.
2. **Revelação progressiva sem esconder risco.** O resultado tem três níveis. Um alerta crítico nunca fica recolhido.
3. **Nenhuma cor sozinha carrega significado.** Cada estado combina cor, ícone, texto de severidade e estilo de borda (sólida, tracejada ou pontilhada).
4. **Nenhum verde de aprovação.** "Confere" usa gelo neutro, porque o AEGIS não aprova investimentos.
5. **Silêncio visual.** O vidro (Liquid Glass) aparece só no cabeçalho fixo e nos contornos dos cartões principais. O movimento é curto e respeita `prefers-reduced-motion`.

## 2. Paleta

| Papel | Token | Noite (escuro) | Dia (claro) | Uso |
|---|---|---|---|---|
| Fundo | `--canvas` | #0B0F14 (Noite) | #F4F6F9 | Página |
| Superfície | `--surface` / `--raised` / `--overlay` / `--sunken` | #121821 / #18202B / #1E2733 / #080B0F | #FFFFFF / #FFFFFF / #F7F9FB / #E9EDF2 | Cartões, painéis, popover, poços de dados |
| Texto | `--text` / `--text-2` / `--text-3` | #E9EEF4 (Marfim) / #B4C0CE / #8E9DB0 | #0E1620 / #3C4A5C / #5A6878 | Principal, secundário, metadado |
| Interação | `--brand` | #9CC9F5 (Gelo) | #1F5FA8 | Botão primário, aba ativa, foco de seleção, links |
| Institucional | `--bronze` | #C9A66B (Bronze) | #8A6A2E | Marca, numeração das camadas, ficha da consulta, atualidade |
| Foco | `--focus` | #FFD27A | #B35A00 | Contorno de foco visível (3 px) |
| Confere | `--ok` | #B9D7F2 (gelo neutro) | #24548C | Item que confere; **não é aprovação** |
| Informativo | `--clear` | #9CC9F5 | #1F5FA8 | "Nada contradiz o registro" (OK neutro) |
| Ressalva de atualidade | `--time` | #D6C48E | #6A5718 | Validade sem atualidade confirmada (borda tracejada) |
| Atenção | `--warn` | #F2B65A | #8A5300 | Sinal de atenção, contradição |
| Crítico | `--bad` | #FF9A76 | #B23A12 | Perigo, sinal forte |
| Indeterminado | `--neutral` | #B4C0CE | #3C4A5C | Sem elementos (borda pontilhada) |

O tema segue o sistema por padrão. O botão "Tema" fixa a escolha em `localStorage["aegis-theme"]`. O teste de navegador mede o contraste do texto principal (≥ 4,5:1) nos dois temas.

## 3. Tipografia, espaço, raio, sombra

- **Fontes:** só do sistema (`--sans`: system-ui e equivalentes; `--mono`: ui-monospace e equivalentes).
- **Escala:**
  - h1: clamp(2rem → 3rem), peso 650;
  - h2: 1,375rem;
  - h3: 1,125rem;
  - corpo: 1rem com entrelinha 1,55;
  - metadado: 0,9375rem;
  - rótulos em caixa alta: 0,75–0,8125rem com espaçamento entre letras de 0,06–0,12em.
- **Espaço:** escala de 4 px (`--s1` = 4 até `--s10` = 40).
- **Raio:**
  - `--r-sm` 6 px;
  - `--r-md` 10 px para campos e itens;
  - `--r-lg` 14 px para painéis internos;
  - `--r-xl` 18 px para os cartões principais das três áreas;
  - `--r-pill` para chips e status.
- **Sombra:**
  - `--shadow-1` em repouso;
  - `--shadow-2` no veredito;
  - `--shadow-3` no popover de ajuda.
- **Larguras:**
  - `--content-max` 1120 px nas páginas de leitura;
  - `--wide-max` 1320 px no Investor Shield e no cabeçalho.

## 4. Estados

Classe `tone-*` define `--tone`, `--tone-bg` e `--tone-border`:

| Classe | Texto de severidade (dimensões) | Borda | Ícone |
|---|---|---|---|
| `tone-bad` | Crítico | sólida | revoked |
| `tone-warn` | Atenção | sólida | alert |
| `tone-time` | Ressalva | tracejada | stale |
| `tone-neutral` | Indeterminado | pontilhada | inconclusive |
| `tone-clear` | Informativo | sólida | shield |
| `tone-ok` | Confere | sólida | check |
| `tone-none` | Sem dado | pontilhada | none |

## 5. Componentes

| Componente | Classe / elemento | Regras |
|---|---|---|
| Cabeçalho compacto | `.top`, `.top-in` | Fixo, vidro discreto. Contém a marca, a navegação (Verificador, Anatomia, Trust Explorer), o estado de processamento, a ajuda e o tema |
| Estado de processamento | `.proc-status` | Diz "Verificação local · rede só sob demanda" quando `network-config.json` está ativado. Nunca promete operação sem rede. No celular mostra só o ícone, e o texto completo fica no `title` e na ajuda |
| Ajuda contextual | `details.help` | Popover nativo (sem script). Separa o que roda no dispositivo do que usa a rede |
| Botões | `.btn-primary`, `.btn-ghost`, `.icon-btn`, `.chip-btn` | Alvo mínimo de 44–48 px. O primário usa Gelo |
| Campos | `textarea`, `input`, `select`, `.field` | Rótulo visível e dica associada (`aria-describedby`) |
| Modos | `fieldset.modes` com `label.mode` | Rádios nativos. O modo ativo tem borda de 2 px e sublinhado, não só cor |
| Split-screen | `.shield` › `.shield-input` + `.shield-result` | Uma coluna abaixo de 1100 px. A partir de 1100 px, 5fr/7fr. Depois de verificar, a coluna esquerda (item verificado) fica fixa |
| Estado vazio | `.result-empty` | Explica os três níveis. Não mostra nenhum dado fictício como resultado |
| Veredito (nível 1) | `.verdict` | Recomendação, motivo, "O que fazer" e chips de ressalva |
| Alerta crítico | `.critical` | Sempre visível, antes de qualquer `<details>` (teste estático) |
| Transaction Guard | `section.tx-panel` | Diagrama de fluxo (`.flow`), ficha de autorização (`.auth-facts`), faixa das 5 camadas (`ol.tx-layers`) e camadas 2–5 em `details.layers-detail` |
| Contradição | `.contradiction` | Só quando a origem confere e a recomendação é de cautela |
| Seletor de dimensões | `.dim-tabs` (role=tablist) + `.dim-panel` (role=tabpanel) | Abas WAI-ARIA com tabindex móvel, setas, Home e End. A dimensão mais grave abre selecionada. O texto de severidade aparece em cada aba |
| Destaque de sinais | `.se-text mark` | Só os trechos que as regras devolveram, localizados no texto colado. A montagem é feita por nós React, sem HTML a partir da entrada |
| Atualidade do registro | `.freshness-block` | Distingue a validade criptográfica, verificada no dispositivo, da atualidade, observada no contrato sob demanda |
| Investigação (nível 3) | `details.investigate` | Ficha da consulta, ABI, regras, hashes e limitações |
| Abas (Trust Explorer) | `.tabs` / `.tab` | Mesmo padrão de teclado do seletor |
| Tabelas | `.table-wrap` › `table` | Rolagem horizontal contida no invólucro, nunca na página. Hashes com `.break` |
| Endereços e hashes | `.mono.break` | `overflow-wrap: anywhere` para não haver rolagem horizontal de 320 a 1920 px |

## 6. Movimento

- **Entrada do resultado:** animação `enter` de 180 ms, com 6 px de deslocamento.
- **Abas:** transição de borda e de fundo.
- **Ausência de temporizadores falsos:** o estado "Verificando…" só aparece enquanto o núcleo trabalha de fato.
- **Movimento reduzido:** com `prefers-reduced-motion: reduce`, todas as animações e transições são desligadas (o teste de navegador confere duração ≤ 0,01 s).

## 7. O que não foi trazido da referência visual

- Tailwind por CDN e fontes Geist do Google.
- O motor heurístico do protótipo e os resultados simulados.
- `innerHTML`.
- A barra de exposição em porcentagem.
- O símbolo do protótipo: a marca oficial Égide continua sendo usada.
