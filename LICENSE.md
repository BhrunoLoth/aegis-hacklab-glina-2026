# Licença e titularidade: AEGIS (HackLab Glina 2026, D10)

## 1. Código e materiais próprios: todos os direitos reservados

**Copyright © 2026 Valhalla Over Digital. Todos os direitos reservados (UNLICENSED).**

São próprios todos os arquivos deste repositório, exceto os componentes de terceiros listados na seção 3. Isso inclui:
- o código-fonte de `packages/`, `apps/`, `contracts/src/` e `tools/`;
- os testes;
- a documentação em `docs/`;
- as evidências em `evidence/`;
- os dados fictícios de demonstração;
- os ativos visuais em `apps/web/public/brand/`.

Esse conteúdo foi desenvolvido pela equipe Valhalla Over Digital, com assistência de ferramentas de inteligência artificial declarada em `docs/AI_DISCLOSURE.md`.

**Repositório público, sem licença aberta:** o repositório é público **para avaliação** no HackLab Glina 2026. A visibilidade pública **não** concede licença de uso, cópia, modificação ou distribuição. Nenhuma licença de código aberto (MIT ou outra) se aplica ao código próprio.

**Direitos da GLINA:** ficam integralmente preservados os direitos de cessão ou licenciamento à GLINA previstos no edital do HackLab Glina 2026 (regime de propriedade intelectual).

**Orientação da organização (04/12/2026):** em resposta a uma consulta da equipe, a organização orientou manter o repositório público para a avaliação e documentar a licença, o que foi desenvolvido pela equipe e o que é de terceiros. O registro e a interpretação adotada estão em `docs/decisoes/ADR-0004-licenca-codigo-proprio.md`. Esse esclarecimento não altera formalmente o edital.

## 2. Contribuições de inteligência artificial

| Ferramenta | Contribuição |
|---|---|
| Claude Code | Código, testes e documentação |
| Claude Cloud | Ativos visuais da marca (origem declarada pelo participante) e dataset sintético de desenvolvimento |
| ChatGPT e Claude Desktop | Especificação e coordenação |
| Gemini | Referência visual reimplementada, sem código copiado |

Ferramentas de pesquisa sem incorporação também estão declaradas. A declaração completa está em `docs/AI_DISCLOSURE.md`.

## 3. Componentes de terceiros (licenças permissivas)

Os componentes de terceiros distribuídos com a demonstração mantêm suas próprias licenças, todas permissivas:
- react, react-dom e scheduler (MIT);
- viem e dependências @noble, @scure, abitype, ox e isows (MIT);
- zod (MIT).

Os avisos legais acompanham o bundle (`*.LEGAL.txt`). O inventário completo, com licenças diretas e transitivas, está em:
- `docs/sbom/sbom-workspace.cdx.json` e `docs/sbom/sbom-contracts.cdx.json` (CycloneDX);
- `docs/licencas.md` e `docs/licencas-categorias.md`.

O laboratório local usa express (MIT) e não é distribuído na demonstração.

## 4. Ferramentas de desenvolvimento (não distribuídas)

| Ferramenta | Licença |
|---|---|
| Node.js e npm | MIT / Artistic-2.0 |
| TypeScript | Apache-2.0 |
| esbuild | MIT |
| ESLint e typescript-eslint | MIT |
| Hardhat 3 e EDR | MIT (crates MPL-2.0) |
| solc 0.8.30 | GPL-3.0 |
| Playwright | Apache-2.0 |
| Chromium de testes | Avisos MPL/LGPL/GPL e termos do Google Chrome |

Essas ferramentas são usadas só localmente, para compilar e testar. Nenhuma é incorporada à solução nem distribuída.

## 5. Dados

Empresa, carteiras, tokens, comunicados e documentos são **fictícios**. Os ativos da rede de teste Sepolia não têm valor.
