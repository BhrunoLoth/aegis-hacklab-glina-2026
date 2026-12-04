# Declaração de uso de inteligência artificial (edital 9.2 (vii) e 9.4)

Projeto: AEGIS — Human-Centered Financial Cybersecurity · Equipe: Valhalla Over Digital (participante individual).
Situação: **ferramentas e finalidades confirmadas pelo participante em 03/12/2026 (EP-03); classificação atualizada em 03/12/2026 (noite) pelo esclarecimento da organização (ADR-0003, item 7)**. Atualizado em 04/12/2026: planos informados pelo participante (Claude Pro, ChatGPT Plus, Google AI Pro), origem da marca declarada e conferência técnica das cláusulas gerais dos termos (§ "Termos conferidos"). **Em 04/12/2026 o participante confirmou expressamente ter lido os seis documentos oficiais** (Anthropic Consumer Terms, Anthropic Promotional Credit Offer Terms, OpenAI Terms of Use, Google Termos de Serviço, Google One termos adicionais e Política de uso de IA generativa do Google) e as condições específicas da promoção do Claude Cloud, sem identificar restrições adicionais relevantes. Isso é declaração do participante, não parecer jurídico nem garantia.

## Classificação por incorporação (esclarecimento da organização)

Segundo o esclarecimento, ferramentas usadas **só para pesquisa e discussão, sem incorporação de resultados**, ficam fora da garantia específica do item 9.4, mas **constam** desta declaração. A garantia do item 9.4 vale para as ferramentas cujos resultados foram **efetivamente incorporados**.

| Ferramenta | Finalidade | Tipo de resultado | Incorporado? | Artefatos afetados | Termos aplicáveis | Evidência | Pendência |
|---|---|---|---|---|---|---|---|
| Claude Code (Anthropic) | Implementação, testes, auditoria, documentação | Código, testes, contratos Solidity próprios, documentação, dados fictícios | **Sim** | Todo o repositório (código, `contracts/src`, `docs/`, `evidence/` gerada por scripts) | Termos do plano contratado pelo participante | Commits com coautoria | Termos lidos pelo participante (04/12/2026) |
| Claude Cloud (Anthropic) | Geração do dataset sintético ep03-v1.0 | Casos de teste e registro de referência | **Sim** | `datasets/ep03-v1.0/dev/` e a avaliação v1.0 | Idem | Registro do participante | Termos lidos pelo participante (04/12/2026) |
| ChatGPT (OpenAI) | Direção técnica, especificações, auditoria do dataset | Especificações e textos de etapa usados como requisitos | **Sim, indiretamente** (requisitos e decisões, não código) | Especificação e pacotes de etapa | Termos do plano usado | Confirmação do participante | Confirmar se há texto incorporado literalmente; conferir termos |
| Claude Desktop (Anthropic) | Concepção e coordenação | Proposta e especificação (Master Specification v3.2) | **Sim, indiretamente** | Especificação | Idem | Master Specification §1 | Conferir termos |
| Gemini (Google) | Revisão da proposta; protótipo visual "AEGIS — Quiet Intelligence" (HTML estático e vídeo de demonstração fornecidos pelo participante em 04/12/2026) | Referência visual: composição em duas colunas, hierarquia do resultado, seletor de quatro dimensões com inspetor, diagrama de impacto financeiro | **Sim, como referência visual** (layout e padrões de interação reimplementados pelo Claude Code em React/CSS próprios). **Nenhum código, texto, motor heurístico, resultado simulado, CDN ou fonte do protótipo foi copiado.** A barra de exposição em porcentagem do protótipo foi descartada | `apps/web/src/main.tsx`, `assessment-view.tsx`, `dimensions.tsx`, `tx-effect.tsx`, `styles.css` (camada de apresentação) | Termos do plano usado pelo participante | `docs/QUIET_INTELLIGENCE_IMPLEMENTATION_REPORT.md` | Termos lidos pelo participante (04/12/2026) |
| DeepSeek, Perplexity, Grok, OpenRouter (conselho) | Pesquisa, revisão e discussão | Opiniões e revisões | **Não** | — | Fora da garantia específica do 9.4 (esclarecimento), mas declaradas | Registros locais do conselho | — |
| Claude Cloud (Anthropic) — **origem declarada pelo participante** dos SVGs "Égide em Quatro Faces" | Identidade visual | Imagens (ativos visuais) | **Sim** (`apps/web/public/brand/`, preservados com os metadados originais) | Marca na demo | Termos ao consumidor da Anthropic (plano Claude Pro) | Declaração expressa do participante (04/12/2026); manifesto C2PA nos arquivos (`com.anthropic.claude.provided`, origem `unknown`) é **compatível**, mas **não é certificação criptográfica independente** da autoria | Termos lidos pelo participante (04/12/2026) |

## Classificação por tipo de contribuição (04/12/2026)

| Tipo | Ferramentas | Situação |
|---|---|---|
| Pesquisa e discussão (sem incorporação) | DeepSeek, Perplexity, Grok, OpenRouter (conselho), Gemini (revisão da proposta), ChatGPT (parte) | Declaradas; fora da garantia específica do 9.4 segundo o esclarecimento |
| Código incorporado | Claude Code | Incorporado |
| Textos incorporados | Claude Code (documentação, relatórios, interface); ChatGPT (especificações e mandatos, se algum trecho foi copiado literalmente — confirmação do participante pendente) | Incorporado |
| Ativos visuais | Claude Cloud (SVGs de marca, origem declarada) | Incorporado |
| Direção criativa | Gemini (protótipo e vídeo Quiet Intelligence: layout e padrões de interação, reimplementados; nenhum código copiado); Claude Desktop (concepção) | Incorporado como referência |
| Dados sintéticos | Claude Cloud (dataset ep03-v1.0, DEV público); Claude Code (fixtures artificiais de teste) | Incorporado (DEV) / só testes |
| Materiais privados de avaliação | Astra (registro de referência v13 v1.1, custódia privada; só hashes no repositório); ChatGPT (auditoria) | Não publicados |

## Termos conferidos (conferência técnica, não parecer jurídico)

Planos informados: **Claude Pro** (Anthropic), **ChatGPT Plus** (OpenAI), **Google AI Pro** (Google One).

| Termos | Vigência na página | Pontos conferidos |
|---|---|---|
| Anthropic Consumer Terms | 8/10/2025 | §4: a Anthropic cede ao usuário seus direitos, se houver, sobre os Outputs (sujeito ao cumprimento dos termos); §3: vedado usar os serviços para desenvolver produto concorrente; §12: marcas da Anthropic exigem permissão; sem cláusula específica sobre créditos promocionais na página (as Promotional Credit Offer Terms da Anthropic e as condições da promoção do Claude Cloud foram lidas pelo participante em 04/12/2026, sem restrição adicional relevante identificada) |
| OpenAI Terms of Use (Resto do Mundo) | 1/1/2026 | "Ownership of content": o usuário é dono do Output, na medida da lei; vedado apresentar Output como gerado por humano quando não foi; o usuário deve avaliar a adequação do Output |
| Google Termos de Serviço (Brasil) | 30/07/2026 | O Google não reivindica a propriedade do conteúdo do usuário; licença não exclusiva ao Google para operar os serviços; vedado usar conteúdo gerado por IA para treinar modelos de ML |
| Google One — termos adicionais | 1/10/2026 | Regras de assinaturas, testes gratuitos e créditos de IA (intransferíveis, sem valor monetário); nada sobre propriedade de conteúdo |
| Google — Política de uso proibido de IA generativa | 17/12/2024 (atualização anunciada para 5/1/2027) | Vedado violar direitos de terceiros e deturpar a proveniência alegando autoria exclusivamente humana para enganar |

**Leitura técnica:** nas cláusulas gerais conferidas, nenhuma das três empresas reivindica a propriedade dos resultados gerados pelo usuário, e não foi localizada vedação específica a usar esses resultados numa competição ou cedê-los. Isso **não** é garantia jurídica; a declaração transparente de uso de IA (este documento) atende à vedação de apresentar conteúdo gerado como humano. **Leitura do participante (04/12/2026):** concluída para os seis documentos e para as condições da promoção do Claude Cloud; nenhuma restrição adicional relevante identificada pelo participante. Ressalva: conferência e declaração do participante, não parecer jurídico.

Nenhuma permissão comercial ou direito de cessão é afirmado aqui: isso depende da revisão dos termos pelo participante. Pela transcrição da resposta da organização, uma revisão técnica feita com IA que gere trechos aproveitados no código ou nos textos conta como resultado incorporado. Revisão completa: `docs/AI_LICENSING_COMPLIANCE_REVIEW.md`.

## Ferramentas e finalidades

| Ferramenta | Finalidade confirmada | Tipo de contribuição | Evidência |
|---|---|---|---|
| **ChatGPT** (OpenAI) | Direção técnica, investigação, especificações, planejamento e auditorias | Pesquisa e conteúdo incorporado às especificações e aos pacotes de etapa. No dataset ep03-v1.0: auditoria, segregação do pacote DEV_ONLY e revisão metodológica (não a geração dos casos) | Confirmação do participante; especificações e pacotes recebidos |
| **Claude Desktop** (Anthropic) | Concepção independente e coordenação | Pesquisa e proposta; conteúdo incorporado indiretamente pela especificação | Confirmação do participante; Master Specification v3.2 §1 |
| **Claude Cloud** (Anthropic, sessão em nuvem) | Geração do dataset sintético ep03-v1.0 (casos DEV e de avaliação, registro de referência) | **Conteúdo incorporado**: dataset de teste (`datasets/ep03-v1.0/dev/`) | Correção registrada pelo participante em 03/12/2026 |
| **Claude Code** (Anthropic) | Auditoria, implementação, testes e documentação | **Conteúdo incorporado**: código-fonte, testes, documentação, relatórios, dados fictícios de demonstração | Commits locais com coautoria; `docs/EP0*_COMPLETION_REPORT.md` |
| **Gemini** (Google) | Revisão da proposta; protótipo visual Quiet Intelligence | Revisão (não incorporada) e **referência visual incorporada como direção de layout e interação**, reimplementada do zero; resultados, dados e heurísticas do protótipo **não** foram incorporados | Confirmação do participante; `docs/QUIET_INTELLIGENCE_IMPLEMENTATION_REPORT.md` §2 |
| **DeepSeek** | Revisão técnica | Pesquisa/revisão; não incorporado diretamente | Confirmação do participante |
| **Perplexity** | Pesquisa e revisão | Pesquisa/revisão; não incorporado diretamente | Confirmação do participante |
| **Grok** (xAI) | Revisão crítica | Pesquisa/revisão; não incorporado diretamente | Confirmação do participante |
| **OpenRouter** (conselho automatizado) | Revisão por múltiplos modelos | Pesquisa/revisão; não incorporado diretamente | Registros locais do conselho (ver abaixo) |

### Modelos do conselho via OpenRouter (conferidos em registros locais, sem novas chamadas de API)

Fonte: pasta local `AEGIS_Conselho_Final/resultados_*` (campo `model` dos arquivos JSON), lida em 03/12/2026.

| Execução | Modelos registrados | Observação |
|---|---|---|
| 20261202_130103 e 20261202_130211 | `mock/a` … `mock/e` | Ensaios com modelos simulados; sem conteúdo de modelo real |
| 20261202_131955 | `nvidia/nemotron-3-ultra-550b-a55b:free`, `nvidia/nemotron-3.5-lightning:free` | Execução parcial |
| 20261202_132559 | `nvidia/nemotron-3-ultra-550b-a55b:free`, `nvidia/nemotron-3.5-lightning:free`, `nvidia/nemotron-3.5-super-vl:free`, `google/gemma-4-26b-a4b-it:free`, `google/gemma-4-31b-it:free`, `baidu/ernie-5.5-flash-preview:free` | Execução completa (rodadas R1/R2) |

Os sufixos `:free` indicam variantes gratuitas na plataforma; as condições de uso dessas variantes fazem parte da revisão de termos pendente.

As revisões de IA foram **insumos**, não provas experimentais (Master Specification v3.2 §1). Análises de vários modelos não foram tratadas como fontes independentes. Os casos do dataset (Claude Cloud) e as regras do produto (Claude Code) foram produzidos por modelos da **mesma família (Claude, Anthropic)**; essa **falta de independência** está declarada nos relatórios de avaliação. A auditoria e a segregação do dataset (ChatGPT) foram feitas por outra família, mas não substituem a independência na geração.

## Participação humana

- Decisões de escopo, aprovação de etapas (gates EP-00 a EP-03), decisões de licenciamento (opção 2 para EVM; suspensão de ferramentas), aceitação do regime de PI e autorizações de instalação foram tomadas expressamente pelo participante.
- Todo código gerado é verificado por testes automatizados executados localmente: unitários, de mutação, de cenário antes/depois e, enquanto permitidos, de navegador. Resultados ficam vinculados a commits em `evidence/`.
- Nenhuma métrica foi inventada; limitações estão em `docs/riscos.md`.

## Conteúdo gerado por IA incorporado

Código-fonte, testes, documentação e dados **fictícios** (empresa, carteira, comunicados e PDFs de demonstração). Nenhum dado pessoal real e nenhum ativo de terceiros.

## Termos de uso (item 9.4): pendência do participante

O item 9.4 exige que os termos das ferramentas de IA generativa permitam a cessão ou o licenciamento dos resultados à GLINA. Esta declaração **não** contém conclusão jurídica. O participante deve verificar, para o plano efetivamente contratado de cada ferramenta confirmada:

1. a titularidade e os direitos sobre os resultados (outputs);
2. restrições de uso comercial ou de cessão;
3. condições específicas de planos gratuitos ou de API.

Registrar aqui a conclusão e a data da verificação.

Nenhuma informação confidencial da organização ou de terceiros foi enviada a serviços externos pelo trabalho registrado neste repositório.
