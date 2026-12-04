# Classificação de componentes por categoria (atualizada pela ADR-0003, 03/12/2026)

**Base:** edital, itens 9.4, 9.5 e 13.5, mais o esclarecimento oficial (ADR-0003). Componentes de terceiros **incorporados ou distribuídos na solução** devem ter licença permissiva. Ferramentas locais de desenvolvimento, compilação e teste podem ser copyleft, desde que **não** sejam incorporadas nem distribuídas.

**Licenças conferidas nos lockfiles (03/12/2026):**
- workspace raiz: MIT 186, Apache-2.0 16, ISC 9, BSD-2-Clause 6, BSD-3-Clause 2, BlueOak-1.0.0 2 e 3 pacotes próprios sem licença (código do participante);
- `contracts/`: MIT 91 e ISC 1.

SBOM: `docs/sbom/sbom-workspace.cdx.json` e `docs/sbom/sbom-contracts.cdx.json`.

| Categoria | Componentes | Licenças | Distribuído? | Situação |
|---|---|---|---|---|
| **A. Incorporados à solução** (rodam na demo ou no laboratório) | react 19.3.1, react-dom 19.3.1, scheduler, viem 2.58.8 (+ @noble/curves, @noble/hashes, @scure/*, abitype, ox, isows), zod 4.6.7; laboratório local: express 5.3.0 (+ transitivos), `node:sqlite`/`node:crypto` | MIT, ISC, BSD, Apache-2.0 | Sim: o bundle web (`apps/web/dist`) leva o subconjunto do navegador, com os avisos em `*.LEGAL.txt` gerados pelo esbuild. O express só roda no laboratório local e não é publicado | Permissivo |
| **B. Ferramentas de desenvolvimento, build e lint** | typescript 6.0.3 (Apache-2.0); esbuild 0.28.2 + binário Go (MIT; `golang.org/x/sys` BSD-3); ESLint 10.16 + typescript-eslint 8.74 (MIT, árvore permissiva); @types/* (MIT); **Hardhat 3.24.0 / EDR 0.26.0** (MIT; fecho de crates com MPL-2.0, ADR-0002 §9); **solc 0.8.30** (GPL-3.0); Biome (liberado e não reinstalado) | Permissivas, salvo solc (GPL-3.0) e crates MPL-2.0 do EDR | **Não.** `contracts/` é isolado, o build web falha se empacotar `contracts/` e o export público não leva `node_modules`, binários nem compiladores | Uso local liberado (ADR-0003) |
| **C. Artefatos gerados** | Bundle web e `*.LEGAL.txt`; artefatos de compilação Solidity (bytecode e ABI do **nosso** código); evidências JSON, logs TAP, log do Playwright e capturas; SBOMs | Código próprio (sem licença aberta). Avisos de terceiros preservados | Bundle: sim. Bytecode: publicado na Sepolia só depois de aprovação. `contracts/artifacts` e `cache` não são versionados | Bytecode gerado pelo solc a partir de código próprio; o compilador não é distribuído |
| **D. Dependências usadas só em testes** | node:test (Node.js); @playwright/test 1.65.2 (Apache-2.0); **Chromium headless shell** do Playwright (avisos MPL/LGPL/GPL e Termos do Google Chrome); EDR em processo nos testes de contrato | Ver coluna anterior | **Não**: binários guardados em `.tools/` e no cache do usuário, fora do repositório e do export | Uso local liberado (ADR-0003) |
| **E. Ativos e resultados incorporados de IA** | Código, testes, documentação e dados fictícios gerados com Claude Code; dataset sintético ep03-v1.0 (Claude Cloud); SVGs de marca com metadados C2PA de proveniência de IA (R29; ferramenta a confirmar pelo participante) | Sujeitos aos termos de cada ferramenta (item 9.4), ver `docs/AI_DISCLOSURE.md` | Sim (código, demo e dataset DEV) | Revisão de termos (9.4) pendente do participante |

**Infraestrutura externa** (não incorporada): Windows, Node.js 24.16.0, npm, git, GitHub (hospedagem futura), provedor RPC e faucet da Sepolia (termos a conferir), ferramentas de IA de pesquisa.

**Notas:**
- Nenhuma dependência foi adicionada nem atualizada nesta etapa. Os lockfiles estão inalterados, exceto pelos scripts de `contracts/package.json`.
- O código próprio permanece **sem licença de código aberto** (decisão de PI do participante; `UNLICENSED` nos contratos).
- A conferência automatizada da fronteira está em `tools/test/web-build-guard.test.ts`, `tools/test/contracts-isolation.test.ts` e `tools/export/verify-export.ts`.
