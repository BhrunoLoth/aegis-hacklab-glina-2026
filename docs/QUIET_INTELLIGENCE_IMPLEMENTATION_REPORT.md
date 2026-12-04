# Quiet Intelligence: relatório de implementação

**Data e base:** 04/12/2026. Parte de d0cb105, com ponto de restauração na tag `pre-quiet-intelligence`.

**Escopo:** só a camada de apresentação (`apps/web`). O redesign evoluiu a interface; não reconstruiu o produto.

**Partes intocadas:**
- núcleo (`packages/core`);
- rules-v1.3;
- executor v13 congelado;
- contratos e evidências EVM/Sepolia;
- `package.json` e lockfile.

Não houve nova dependência, nova transação Sepolia nem acesso ao conjunto reservado.

## 1. Resumo

| Área | Antes | Depois |
|---|---|---|
| Investor Shield | Uma coluna. O resultado abria abaixo do formulário com tudo expandido: quatro faces, as cinco camadas, modelo semântico, EVM e ficha | **Split-screen** a partir de 1100 px: entrada à esquerda e resultado à direita. Resultado em **três níveis**: decidir, entender e investigar |
| Cabeçalho | Marca, navegação, tema | Compacto. Navegação Verificador · Anatomia · Trust Explorer, **estado de processamento** ("Verificação local · rede só sob demanda"), **ajuda contextual** e tema |
| Quatro dimensões | Quatro cartões estáticos | **Seletor interativo** (abas WAI-ARIA) com **inspetor unificado**. A dimensão mais grave abre selecionada. Severidade em texto. Trechos de engenharia social destacados no texto colado |
| Transaction Guard | Diagrama, cinco camadas e todas as evidências abertas | Diagrama mais **ficha de autorização**: quem autoriza, quem gasta ou recebe, token, ação, limite (inclusive 2^256-1 em unidades brutas), efeito **imediato × futuro**. As cinco camadas viram uma faixa numerada; camadas 2–5 ficam a um clique |
| Contradições | Implícitas no texto | Caixa explícita quando a origem confere e a recomendação é de cautela ("autenticidade não compensa risco") |
| Atualidade | Dentro da ficha | Bloco próprio no nível 2. Distingue a validade criptográfica, feita no dispositivo, da versão corrente, observada no contrato só ao clicar |
| Trust Explorer | 6 abas. A seção "Pendências" ainda dizia que Sepolia (D13), simulação EVM (D10) e testes em navegador estavam pendentes, **o que já não era verdade** | 9 abas: Visão geral, Ciência, Laboratório, **Execução EVM**, **Sepolia**, **Evidências**, **Metodologia**, **Limitações**, Matriz. Números lidos do resumo gerado no build a partir de `evidence/` |
| Cor de "confere" | Verde | Gelo neutro, para que nenhum verde comunique aprovação financeira |

## 2. Contribuição do Gemini (referência visual)

O participante enviou o protótipo `aegis_quiet_intelligence (1).html` e 4 capturas.

**Usado como referência:**
- composição em duas colunas;
- hierarquia do resultado (recomendação → motivo → o que fazer);
- diagrama "impacto financeiro decodificado";
- seletor de quatro dimensões com inspetor e destaque de frases;
- painel técnico recolhível.

**Não incorporado:**
- nenhuma linha de HTML, CSS ou JS do protótipo;
- Tailwind por CDN e fontes Geist;
- `innerHTML`;
- o motor heurístico e os resultados simulados do protótipo;
- a **barra de exposição em porcentagem**, removida por não ter base em medição;
- o símbolo do protótipo: a marca oficial Égide foi mantida.

**Como foi feito:** tudo foi reimplementado em React/TypeScript e CSS próprios, consumindo só os resultados reais do núcleo (`facesOf`, `Synthesis`, `TxAnalysis`). A declaração de IA (`docs/AI_DISCLOSURE.md`) foi atualizada: Gemini consta como **referência visual incorporada**, distinta de resultados incorporados.

## 3. Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `apps/web/src/main.tsx` | Split-screen (`.shield`), Hero na coluna esquerda, estado vazio com os três níveis, cabeçalho com estado de processamento e ajuda. O link "Anatomia" agora fica só na navegação |
| `apps/web/src/assessment-view.tsx` | `AssessmentView` em três níveis. Novo `contradictionOf`. Atualidade fora da ficha. Investigação técnica recolhida. `DocumentView` (PDF) usa o seletor |
| `apps/web/src/dimensions.tsx` (novo) | `DimensionSelector`, `defaultFace`, `quotedFragment`, `highlight` (destaque por nós React, sem regex montada a partir da entrada) |
| `apps/web/src/tx-effect.tsx` | `effectsByTime` e `AuthorizationFacts` |
| `apps/web/src/banca.tsx`, `evidence.ts`, `apps/web/build.ts` | Novas abas e resumo do build ampliado: EVM (`ep04-evm/observations.json`), Sepolia (`deployment.json`, `attestation.json`) e navegador (`browser/homolog.json`). Pendências desatualizadas substituídas por limitações atuais |
| `apps/web/src/styles.css` | Seção "Quiet Intelligence": tokens consolidados e componentes novos (ver `docs/QUIET_INTELLIGENCE_DESIGN_SYSTEM.md`) |
| `tools/test/web-xss.test.ts` | 3 testes novos e um teste atualizado (o antigo exigia o texto "pendentes" para D10/D13) |
| `apps/web/e2e/homolog.spec.ts` | Teste novo "três níveis e seletor" (teclado). Trust Explorer com 9 abas e teclado. A matriz de larguras confere a ficha visível e as camadas abertas sem rolagem horizontal |

## 4. Achados durante a implementação

1. **Rótulo tranquilizador (R53).** O teste de navegador existente reprovou o primeiro rótulo de severidade "Nada contradiz" no caso "código sem texto", o que seria uma tranquilização indevida. Foi trocado por "Informativo". Os testes cumpriram seu papel.
2. **Trust Explorer desatualizado.** A seção "Pendências declaradas" ainda apresentava como pendentes a Sepolia, a EVM e os testes em navegador, todos concluídos com evidência. O teste estático passou a proibir essa frase e a exigir os rótulos de natureza ("não é execução ao vivo", "rede de teste").
3. **Assinatura do registro.** No texto da metodologia, a assinatura foi descrita corretamente como EIP-712 (secp256k1), conferida no código.

## 5. Validação executada (nesta versão)

| Verificação | Resultado |
|---|---|
| Lint (ESLint) | 0 erros |
| Typecheck (core, lab, web, tools) | 0 erros |
| Suíte completa (`npm test`) | **434/434** (431 anteriores + 3 novos) |
| Mutação (`npm run mutation`) | **57/57** mutantes detectados |
| Build | ok |
| Navegador (Playwright/Chromium local, desktop e mobile) | **69 aprovados, 10 pulados** por condição declarada (matrizes só no desktop, consulta ao vivo só com `AEGIS_LIVE_RPC=1`). `evidence/browser/homolog.json` |
| Larguras 320/390/768/1280/1920 × claro/escuro | Sem rolagem horizontal, inclusive com as camadas 2–5 abertas |
| Contraste mínimo medido (texto principal) | claro **5,25:1** · escuro **6,96:1** |
| Movimento reduzido, escala de cinza, XSS, CSP | Aprovados |
| Regras congeladas e congelamento v13 | Intactos (`frozen-rules.test.ts`, verificação do executor na suíte) |
| Versão candidata e exportação pública | Regeneradas depois do commit (`evidence/release-candidate/`, `evidence/public-export/`) |

Não houve teste com usuários. Nada aqui é homologação humana.

## 6. Desempenho (medido, máquina do participante, servidor local)

Fonte: `evidence/perf/performance.json`. A medição anterior é do commit 73c41bb (última coleta antes do redesign).

| Métrica | Antes (73c41bb) | Depois |
|---|---|---|
| JS total gerado | 893,6 KiB (gzip 277,7) | 914,2 KiB (gzip 282,8) |
| Código próprio `apps/web` no bundle | 103,6 KiB | 124,0 KiB |
| Rota inicial visível, local sem restrição | 277 ms | 311 ms |
| Caso do bônus (mediana de 5), local | 122 ms | 166 ms |
| Verificação de link (mediana de 5), local | 178 ms | 176 ms |
| Rota inicial visível, perfil modesto emulado | 5250 ms | 5385 ms |
| Caso do bônus, perfil modesto emulado | 711 ms | 764 ms |

Leitura: o redesign acrescentou cerca de 20 KiB de JS próprio (abas do Trust Explorer, seletor e ficha) e algumas dezenas de milissegundos. As medições são de execução única por rota (o caso do bônus e o link usam mediana de 5), com variação natural entre execuções. A diferença não foi testada estatisticamente.

## 7. Capturas reais

- **Antes:** `evidence/quiet-intelligence/before/` (capturas da suíte em d0cb105).
- **Depois:** `evidence/quiet-intelligence/after/`.
- **Comparações lado a lado:** `evidence/quiet-intelligence/comparacao-*.png`.
- **Conjunto completo:** `evidence/browser/screenshots/`.

Na largura 1280×900, o primeiro viewport depois do caso do bônus agora mostra a recomendação, os sinais fortes e o início do impacto financeiro. Antes mostrava só a recomendação.

## 8. Limitações e pendências

- **Anatomia:** herdou tokens, cabeçalho e raios, mas não foi reestruturada. Ela já tinha navegação temporal, A/B/C, revogação, rollback, comunicado autêntico perigoso e evidências rotuladas. Uma reorganização visual mais profunda fica como próxima etapa, se houver tempo.
- **Testes com pessoas:** sem teste com usuários; o tempo de decisão em 10 s continua não medido.
- **Destaque de trechos:** cobre só evidências textuais citadas pelas regras.
- **Matriz D01–D14:** status inalterados. O redesign melhora a apresentação (D14), mas D14 continua PARCIAL até a publicação autorizada, o pitch e a submissão.
- **Publicação:** nada foi publicado. Push, hospedagem e deploy aguardam autorização.
