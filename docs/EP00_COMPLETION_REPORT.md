# EP-00 — Completion Report (AEGIS v3.2)

Data: 03/12/2026 (execução entre 04h13 e 04h35 BRT) · Máquina: Windows 10 Pro 19045, Node 24.16.0, npm 11.13.0.
Base: Master Specification v3.2, AEGIS_EP00_Prompt_v3.2 e autorizações do participante de 04h13 e 04h15 BRT.
Repositório: git local, **0 remotos**. Nenhum push, deploy, publicação, transação pública ou licença aplicada.

## 0. Atualização de 03/12/2026, 04h45 BRT (após a revisão do participante)

- O participante aceitou os resultados como evidências preliminares e autorizou a EP-01.
- O participante redefiniu a preferência EVM: Anvil, depois EDR, depois Hardhat 3 com nova autorização.
- A auditoria de licenças embutidas (ADR-0002 §9) encontrou **MPL-2.0 em Anvil, EDR e Hardhat**. O smoke EVM 8/8 abaixo continua válido como evidência histórica da fundação, mas a **ferramenta EVM está em reavaliação**, sem uso até decisão do participante.
- A limitação “crates Rust do EDR não auditadas” (seção 10, item 3) foi investigada e **confirmou** o MPL-2.0.
- O teste negativo do build web (seção 10, item 7) foi entregue na EP-01 (`tools/test/web-build-guard.test.ts`).
- O critério “Smoke EVM local” passa a constar como **✅ histórico / ferramenta pendente**.

## 1. Veredito

**GO para a EP-01**, com as ressalvas da seção 10. Todos os critérios de aceitação da EP-00 foram executados com evidência local, e nenhum ficou bloqueado. A EP-01 **não foi iniciada** e aguarda autorização expressa.

## 2. Commits

| Commit       | Conteúdo                                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e3099c8`    | Fundação: workspaces, configuração, testes, documentação, SBOM do workspace                                                                                                           |
| `f608634`    | Evidência do smoke de ambiente                                                                                                                                                        |
| `85b2d7c`    | Ambiente EVM isolado (Hardhat 3.24.0), smoke EVM, testes de isolamento, ADR-0002                                                                                                      |
| commit final | Este relatório e as evidências regeneradas sobre `85b2d7c`. O hash é informado no `git log` e na mensagem ao participante, porque um arquivo não pode conter o hash do próprio commit |

Código verificado por todos os comandos da seção 5: **`85b2d7cc6567d6ae05af38cfeb314605172ff210`**.

## 3. Arquivos criados (56 versionados, além deste relatório)

- **Raiz:** `package.json`, `package-lock.json`, `.npmrc` (engine-strict, save-exact, ignore-scripts), `.gitignore`, `.gitattributes`, `tsconfig.base.json`, `biome.json`, `README.md`, `.github/workflows/ci.yml`.
- **packages/core:** `package.json`, `tsconfig.json`, `src/index.ts` (contratos e placeholders), `test/core.test.ts`.
- **apps/lab:** `package.json`, `tsconfig.json`, `src/server.ts`, `src/main.ts`, `test/server.test.ts`, `test/sqlite-smoke.test.ts`.
- **apps/web:** `package.json`, `tsconfig.json`, `build.ts`, `src/index.html` (CSP restritiva), `src/main.tsx`, `src/styles.css`.
- **contracts:** `package.json`, `package-lock.json`, `.npmrc`, `hardhat.config.ts`, `tsconfig.json`, `scripts/evm-smoke.ts`, `README.md`.
- **tools:** `lib/evidence.ts`, `lib/lockfile.ts`, `lib/repo.ts`, `sbom/generate-sbom.ts`, `smoke/env-smoke.ts`, `tsconfig.json`, `README.md`, testes `boundaries`, `contracts-isolation`, `licenses`, `matrix` e `secrets-evidence`.
- **datasets:** `README.md` (sem dados).
- **evidence:** `README.md`, `ep00/env-smoke.json`, `ep00/evm-smoke.json`.
- **docs:** `matriz-requisitos.md`, `licencas.md`, `ia.md`, `laboratorio-isolamento.md`, `decisoes/ADR-0001-stack.md`, `decisoes/ADR-0002-ferramenta-evm.md`, `sbom/sbom-workspace.cdx.json`, `sbom/sbom-contracts.cdx.json`, `EP00_COMPLETION_REPORT.md`.

Fora do git (`.git/info/exclude`): cópias de relatórios internos de diagnóstico, por regra da spec §12.

## 4. Dependências efetivamente instaladas

**Workspace principal** (lockfile com 138 entradas, incluindo binários opcionais de outras plataformas):
react 19.3.1 · react-dom 19.3.1 · viem 2.58.8 · zod 4.6.7 · express 5.3.0 · typescript 6.0.3 · esbuild 0.28.2 · @biomejs/biome 2.6.9 · @playwright/test 1.65.2 · @types/node 24.19.4 · @types/react 19.3.3 · @types/react-dom 19.3.0 · @types/express 5.0.6 · override ws 8.23.1.

**contracts/** (projeto separado, lockfile com 92 entradas): hardhat 3.24.0 · viem 2.58.8 · override ws 8.23.1. Inclui transitivamente @nomicfoundation/edr 0.26.0 e zod 3.25.76.

**Scripts de instalação revisados:** só o `esbuild` declara um `postinstall` (`node install.js`, que valida ou baixa o binário da plataforma). Ele aparece nas duas árvores e **não foi executado** (`ignore-scripts=true`). O binário veio pelo pacote opcional `@esbuild/win32-x64`, e o build funciona, como mostra a seção 5. Nenhum outro pacote declara preinstall, install ou postinstall.

**Não instalados:** solc (nem baixado: não há config Solidity, `contracts/artifacts` não existe e o diretório global `hardhat-nodejs` também não), navegadores do Playwright, Anvil/Foundry.

## 5. Resultados reais dos comandos (sobre `85b2d7c`)

| Comando                                    | Resultado                                                                                                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run lint` (Biome, preset recommended) | 51 arquivos, 0 erros. Prova de controle: arquivo com `debugger` reprovado                                                                                                                                                                                                                        |
| `npm run typecheck`                        | core, lab, web e tools sem erros (exit 0)                                                                                                                                                                                                                                                        |
| `npm run typecheck:contracts`              | sem erros (exit 0)                                                                                                                                                                                                                                                                               |
| `npm test` (node:test)                     | **22 testes, 22 pass, 0 fail**                                                                                                                                                                                                                                                                   |
| `npm run build`                            | build web ok, 12 módulos de entrada, verificação de fronteira aprovada                                                                                                                                                                                                                           |
| `npm run smoke`                            | 3/3 PASS: Node 24.16.0, SQLite 3.53.0, scrypt N=16384 r=8 p=1                                                                                                                                                                                                                                    |
| `npm run smoke:evm`                        | **8/8 PASS**: chainId 31337; 20 contas locais; transação no bloco 1; destino +1 ETH de teste exato; origem −(1 ETH + 21000 de gás × preço); snapshot/revert restaura saldos e bloco; sem artefatos de compilação; 0 requisições externas via fetch. Cerca de 2 s (uma execução, não é benchmark) |
| `npm audit` (raiz)                         | found 0 vulnerabilities                                                                                                                                                                                                                                                                          |
| `npm audit` (contracts)                    | 3 high, todos da mesma causa raiz (seção 6)                                                                                                                                                                                                                                                      |
| `npm run sbom`                             | 138 componentes (workspace) + 92 (contracts), CycloneDX 1.5                                                                                                                                                                                                                                      |

Testes por área: core 4 · lab 4 (I10 preliminar, /health, SQLite transacional, scrypt) · tools 14 (fronteiras do core e do web, estrutura, ausência de licença, matriz, segredos com controle do detector, schema de evidência, licenças e versões do workspace, isolamento do contracts e exceção zod).

## 6. Auditoria de vulnerabilidades

| Situação                                   | Item                                                                                                                            | Detalhe                                                                                                                                                                                                       |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Corrigida**                              | GHSA-37g9-w4hg-h9qr / CVE-2026-140009 (`ws` 8.21.0 via viem; alta, CVSS 7,5)                                                    | `overrides.ws = 8.23.1` nas duas árvores; testes impedem regressão                                                                                                                                            |
| **Risco residual aceito condicionalmente** | GHSA-mrhx-c7xc-m3w5 / CVE-2023-54404 (`zod` 3.25.76 via hardhat; alta, CVSS 3.1 7,5 / 4.0 8,2; DoS por array grande sem limite) | Só em `contracts/`, uso local, sem entrada de terceiros, fora do bundle. Não há correção na linha 3.x. **Não suprimido**: o `npm audit` continua mostrando os alertas. Override para zod 4 proibido por teste |
| Não afetado                                | `zod` 4.6.7 do workspace principal                                                                                              | Fora da faixa vulnerável (< 4.6.6)                                                                                                                                                                            |
| Bloqueios                                  | nenhum                                                                                                                          | —                                                                                                                                                                                                             |

Nenhum `npm audit fix --force` foi executado.

## 7. Auditoria de licenças

- Workspace: MIT 118 · MIT OR Apache-2.0 11 · Apache-2.0 4 · ISC 4 · BSD-3-Clause 1. **0 copyleft, 0 sem licença.**
- contracts: MIT 91 · ISC 1. **0 copyleft.**
- A cobertura inclui dependências diretas, transitivas, de desenvolvimento, build, teste e binários opcionais. É verificada automaticamente por `tools/test/licenses.test.ts` e `contracts-isolation.test.ts`.
- Limitações: a auditoria usa o campo `license` do manifesto de cada pacote, sem leitura integral dos textos. As crates Rust embutidas no binário do EDR **não foram auditadas**. Na avaliação, o Anvil foi preterido justamente por permitir MPL-2.0 e CDDL-1.0 embutidos (ADR-0002 §7).
- Código próprio: **sem licença**, decisão pendente. Um teste impede que um LICENSE seja adicionado.

## 8. SBOM e evidências

- `docs/sbom/sbom-workspace.cdx.json` e `docs/sbom/sbom-contracts.cdx.json`: CycloneDX 1.5, com purl, licença e SHA-512 do lockfile. O `npm sbom` 11.13 recusa árvores com `overrides` (ESBOMPROBLEMS), por isso o gerador próprio.
- `evidence/ep00/env-smoke.json` e `evidence/ep00/evm-smoke.json`: schema `aegis.evidence/v1`, commit `85b2d7c`, instantes de 03/12/2026 às 07h33 UTC, ferramentas, resultados e limitações. Validados contra segredos, caminhos de usuário e campos sensíveis.

## 9. Decisões arquiteturais

- **ADR-0001 (aceita):** npm workspaces; node:test com type stripping do Node 24 (`erasableSyntaxOnly`), sem tsx, Vitest ou Vite; Biome no lugar de ESLint; TypeScript 6.0.3 (o 7.0 foi rejeitado por ser recente demais).
- **ADR-0002 (aceita com ressalvas):** Hardhat 3.24.0 em `contracts/` isolado. O Anvil foi avaliado sem download em 15 minutos e preterido pelo risco de licença embutida, pelo download fora da cadeia controlada e pelo tempo. Telemetria desligada por variável de ambiente, porque o comando `telemetry --disable` chama uma rotina de analytics.
- Fronteiras do monorepo verificadas por teste e no build: o core não usa `node:*`, e o web não importa lab, tools ou contracts.
- O lab só faz bind em loopback. A baseline vulnerável **não foi implementada**.
- A CI está preparada, mas inativa (sem remoto), e cobre só core e variante corrigida, sem baseline, carga nem contracts.

## 10. Riscos residuais e pendências

| #   | Item                                                                                                                                      | Responsável             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| 1   | zod 3 no Hardhat (seção 6): reavaliar a cada atualização do Hardhat                                                                       | Engenharia              |
| 2   | solc GPL-3.0: sem ele não há contratos ERC-20 nem allowance, então D10 e D13 ficam limitados. Perguntar à organização na mentoria das 19h | Participante            |
| 3   | Licenças das crates Rust do binário EDR não auditadas                                                                                     | Engenharia (EP-05)      |
| 4   | ETH Sepolia de teste com carteira dedicada (endereço público só no EP-04)                                                                 | Participante            |
| 5   | Decisão de cessão de PI e licença do código próprio                                                                                       | Participante            |
| 6   | Navegadores do Playwright (cerca de 150 MB) ainda não baixados: smoke de navegador previsto para a EP-01                                  | Autorização na EP-01    |
| 7   | Proteção de fronteira do build web: teste negativo **entregue na EP-01**                                                                  | EP-01                   |
| 8   | A guarda de rede do smoke EVM cobre só `fetch` global, não é isolamento total                                                             | Registrado em evidência |
| 9   | Parâmetros definitivos do scrypt                                                                                                          | EP-02                   |

## 11. Status dos critérios de aceitação

| Critério                                 | Status                                           | Evidência                                                      |
| ---------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------- |
| Estrutura dos workspaces                 | ✅                                               | `npm ls`; teste de estrutura                                   |
| Configuração TypeScript                  | ✅                                               | `typecheck` e `typecheck:contracts` com exit 0                 |
| Lint e formatação                        | ✅                                               | Biome 0 erros + prova de controle                              |
| Testes automatizados                     | ✅                                               | 22/22                                                          |
| Build da aplicação                       | ✅                                               | build web ok com fronteira verificada                          |
| Smoke SQLite                             | ✅                                               | teste do lab + `env-smoke.json`                                |
| Smoke criptográfico                      | ✅                                               | scrypt (teste + smoke) e keccak256 com vetor público (core)    |
| Smoke EVM local (sem solc)               | ✅ histórico / ferramenta pendente (ADR-0002 §9) | `evm-smoke.json`, 8/8                                          |
| Matriz D01–D14                           | ✅                                               | `docs/matriz-requisitos.md`, toda PENDENTE, validada por teste |
| Estrutura de evidências                  | ✅                                               | schema e validador com testes                                  |
| Documentação                             | ✅                                               | README, ADRs, licenças, IA, isolamento, este relatório         |
| Gitignore e proteção de segredos         | ✅                                               | `.gitignore` + teste I9 preliminar                             |
| Pipeline CI configurado localmente       | ✅ (inativo)                                     | `.github/workflows/ci.yml`                                     |
| Auditoria, SBOM e inventário de licenças | ✅                                               | seções 6–8                                                     |
| Sem funcionalidades fictícias            | ✅                                               | módulos marcados NOT_IMPLEMENTED, com teste                    |

Matriz do produto D01–D14: **0 de 14 concluídos** (esperado na EP-00).

## 12. Primeiro incremento proposto da EP-01 (aguarda autorização)

Verificação real de **link (URL exata normalizada)** contra um manifesto assinado em EIP-712, no navegador, em **cenário local** rotulado:

1. Esquema estrito do manifesto, com keccak256 dos bytes exatos.
2. Assinatura EIP-712 verificada contra a autoridade fixada no verificador.
3. Estados e precedência da §6.
4. Emissor de teste em `tools/issuer`, com chave descartável fora do repositório.
5. Testes de I1, I3, I4, I6, I7, I12 e I13 e de adulteração.
6. UI mínima com caixa única e microcopy da spec.
7. Smoke Playwright, após autorizar o download dos navegadores.
