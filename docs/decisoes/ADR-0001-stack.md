# ADR-0001 — Stack da fundação

Status: **ACEITA** (autorização do participante em 03/12/2026, 04h13 BRT).

Decisão: npm workspaces (`packages/core`, `apps/web`, `apps/lab`) sobre Node 24.16.0. Versões exatas: React 19.3.1, viem 2.58.8, Zod 4.6.7, Express 5.3.0, TypeScript 6.0.3, esbuild 0.28.2, Biome 2.6.9, Playwright 1.65.2 e `overrides.ws` 8.23.1. Testes em `node:test`, com execução direta de `.ts` pelo type stripping do Node 24 (`erasableSyntaxOnly`).

Alternativas rejeitadas:

- Vite 8 e Lightning CSS: vetados pela spec §4.
- Vitest: depende de Vite.
- tsx: desnecessário no Node 24.
- TypeScript 7.0 (port nativo): muito recente para o prazo.
- ESLint: árvore maior que a do Biome.
- helmet: os cabeçalhos são definidos manualmente.

Consequências:

- Proibido usar enum, namespace e parameter properties (sintaxe não apagável).
- Imports relativos com extensão `.ts`.
- `ignore-scripts=true` exige instalar os navegadores do Playwright por comando explícito.
