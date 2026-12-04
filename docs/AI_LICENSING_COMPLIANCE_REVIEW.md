# Revisão de conformidade: IA, licenças e propriedade intelectual

- **Data:** 04/12/2026 (BRT).
- **Natureza:** **revisão técnica preparatória, não parecer jurídico.**
- **Base:**
  - edital (itens 9.2 vii, 9.4, 9.5, 13.5 e o regime de PI);
  - transcrição sanitizada da resposta da organização (`docs/internal/RESPOSTA_ORGANIZACAO_TRANSCRICAO.md`, que não é documento oficial assinado);
  - `docs/AI_DISCLOSURE.md` e `docs/licencas-categorias.md`.

Nenhuma conformidade jurídica é declarada aqui.

## 1. Classificação dos resultados de IA por tipo de contribuição

| Tipo | Ferramentas | Incorporado à Solução? | Onde | Garantia do 9.4 |
|---|---|---|---|---|
| Pesquisa e discussão de ideias | Gemini, DeepSeek, Perplexity, Grok, OpenRouter (conselho), ChatGPT (parte) | **Não**, salvo se algum trecho gerado tiver sido aproveitado literalmente | — | Fora da garantia, mas **declaradas** (transcrição, item 5) |
| Decisões arquiteturais e especificação | ChatGPT (coordenação e auditorias), Claude Desktop (Master Specification) | **Indireto:** requisitos e decisões viram código escrito por outra ferramenta | Especificações e pacotes de etapa | **Se** houver texto da especificação copiado para documentos entregues, passa a ser incorporado. **Pendência:** o participante confirmar |
| Código | Claude Code | **Sim** | Todo o código-fonte, testes e contratos Solidity | Aplica-se |
| Textos | Claude Code (documentação, relatórios, textos da interface); ChatGPT (textos de mandatos copiados para relatórios, se houver) | **Sim** | `docs/`, interface, README | Aplica-se |
| Imagens | Ferramenta **não identificada** (ver seção 2) | **Sim** | `apps/web/public/brand/*.svg` | Aplica-se assim que a ferramenta for identificada |
| Datasets | Claude Cloud (ep03-v1.0); fixtures artificiais (Claude Code) | DEV público: sim. Fixtures: só testes | `datasets/ep03-v1.0/dev/`, `tools/test/fixtures/` | Aplica-se |
| Pacote científico v13 | Astra (frente separada), auditado pelo ChatGPT | Metodologia, schema e manual integrados ao executor (não entram na demo) | `docs/v13/` (privado, fora do export) | Aplica-se se publicado |

## 2. Ativos visuais originais: origem **não** presumida

Os SVGs de marca contêm um manifesto C2PA. A decodificação do bloco mostra uma ação `com.anthropic.claude.provided` com parâmetro `com.anthropic.origin-confidence: unknown`.

Isso registra que o arquivo foi **fornecido** num fluxo da Anthropic e que a **origem é desconhecida** para o próprio manifesto. **Não** prova quem gerou o desenho.

**Pendência:** o participante precisa identificar a ferramenta (ou pessoa) que criou o desenho original "Égide em Quatro Faces" e conferir os termos dela. Até lá, a declaração de IA lista a origem como "a confirmar".

## 3. Termos das ferramentas cujos resultados foram incorporados

| Ferramenta | O que conferir no plano efetivamente usado | Estado |
|---|---|---|
| Claude Code, Claude Cloud, Claude Desktop (Anthropic) | Titularidade dos resultados e permissão de uso comercial, cessão e licenciamento | **Lidos pelo participante em 04/12/2026** (sem restrição adicional relevante identificada; não é parecer jurídico) |
| ChatGPT (OpenAI) | Idem, se houver texto incorporado | **Lidos pelo participante em 04/12/2026** (sem restrição adicional relevante identificada; não é parecer jurídico) |
| Ferramenta dos ativos visuais | Idem | **Origem declarada pelo participante: Claude Cloud** (04/12/2026) |

Nenhuma permissão comercial nem direito de cessão é presumido aqui.

## 4. Licença do código próprio (UNLICENSED) × edital × PI

| Ponto | Situação |
|---|---|
| Decisão registrada do participante | Código próprio **sem licença de código aberto**; cessão se ficar entre os três primeiros, licença caso contrário (regime de PI do edital) |
| Repositório público sem licença | O código fica visível, mas "todos os direitos reservados". **Hipótese:** é compatível com a exigência de repositório público acessível para avaliação. A redação integral do edital sobre exigência de licença específica para o código da equipe **não** foi conferida nesta revisão |
| Vedação de copyleft (9.5, 13.5) | Alcança componentes de terceiros **na Solução**. O bundle e o export só têm componentes permissivos (categoria A). Ferramentas copyleft (solc, Chromium e as crates MPL do EDR) ficam fora (verify-export e web-build-guard) |
| Ferramentas de desenvolvimento nos detalhes do projeto | Exigido pela transcrição. **Ação:** incluir na página do projeto a lista da categoria B/D de `docs/licencas-categorias.md` com licenças: TypeScript (Apache-2.0), esbuild (MIT), ESLint e typescript-eslint (MIT), Hardhat 3 e EDR (MIT; fecho com crates MPL-2.0), solc 0.8.30 (GPL-3.0), Playwright (Apache-2.0) e Chromium de testes (termos e avisos do Chrome), Node.js |
| Alteração de licença | **Não feita.** Depende de decisão expressa do participante |

## 5. Conclusões e pendências

- **Pronto tecnicamente:** separação entre o que é Solução e o que é ferramenta; avisos de terceiros (`*.LEGAL.txt` e SBOM); declaração de IA com todas as ferramentas.
- **Pendências do participante:**
  1. identificar a origem dos SVGs de marca;
  2. conferir os termos das ferramentas incorporadas;
  3. confirmar se textos do ChatGPT foram copiados literalmente;
  4. conferir a redação integral do edital sobre licença do código e decidir mantê-lo `UNLICENSED`;
  5. colar a lista de ferramentas de desenvolvimento com licenças nos detalhes do projeto.

## 6. Atualização de 04/12/2026 (Gold Master)

- **Termos:** o participante confirmou a leitura dos seis documentos oficiais e das condições da promoção do Claude Cloud; planos Claude Pro, ChatGPT Plus e Google AI Pro.
- **Marca:** origem declarada pelo participante (Claude Cloud); o manifesto C2PA é compatível, mas não é certificação independente.
- **Licença:** a organização orientou manter o repositório público para avaliação e documentar a licença, a autoria da equipe e os componentes de terceiros; adotado UNLICENSED com `LICENSE.md` (ADR-0004). Esclarecimento operacional, não alteração formal do edital.
- Nenhuma conformidade jurídica absoluta é declarada.
