# Licenças e componentes (EP-00)

Base: edital itens 9.4–9.5 e 13.5 (revisão de componentes; vedação de copyleft) e Master Specification v3.2 §4, §12.

## Classificação por categoria

Ver `docs/licencas-categorias.md` (categorias A, B, C e D: execução, bundle distribuído, ferramentas auxiliares e ambiente externo).

## Código próprio

Sem licença de código aberto aplicada. O regime de PI do edital (13.1–13.8, Anexo IV) foi aceito pelo participante em 03/12/2026. O teste `tools/test/boundaries.test.ts` falha se um arquivo LICENSE/COPYING for adicionado ou se `license` aparecer no `package.json`.

## Workspace principal (instalado em 03/12/2026)

- Lockfile: `package-lock.json` (v3) com 138 entradas de terceiros, incluindo binários opcionais de outras plataformas. Instalados nesta máquina: 104.
- Distribuição de licenças (campo `license` de cada pacote no lockfile): MIT 118 · MIT OR Apache-2.0 11 · Apache-2.0 4 · ISC 4 · BSD-3-Clause 1. **Nenhum copyleft e nenhum pacote sem licença.**
- Verificação automatizada: `tools/test/licenses.test.ts` (allowlist em `tools/lib/lockfile.ts`) cobre dependências diretas, transitivas, de desenvolvimento, de build e de teste, além dos binários opcionais.
- SBOM: `docs/sbom/sbom-workspace.cdx.json` (CycloneDX 1.5, gerado por `npm run sbom`). O `npm sbom` 11.13 recusa a árvore por causa do `overrides`, então usamos um gerador próprio baseado no lockfile.

| Direto                                                      | Versão                            | Licença           | Papel                                            |
| ----------------------------------------------------------- | --------------------------------- | ----------------- | ------------------------------------------------ |
| react, react-dom                                            | 19.3.1                            | MIT               | UI web                                           |
| viem                                                        | 2.58.8                            | MIT               | EIP-712/ABI/endereços                            |
| zod                                                         | 4.6.7                             | MIT               | esquemas                                         |
| express                                                     | 5.3.0                             | MIT               | lab                                              |
| typescript                                                  | 6.0.3                             | Apache-2.0        | typecheck                                        |
| esbuild (+ binário @esbuild/win32-x64)                      | 0.28.2                            | MIT               | build                                            |
| @biomejs/biome (+ @biomejs/cli-win32-x64)                   | 2.6.9                             | MIT OR Apache-2.0 | lint/format                                      |
| @playwright/test                                            | 1.65.2                            | Apache-2.0        | smoke de navegador (browsers ainda não baixados) |
| @types/node, @types/react, @types/react-dom, @types/express | 24.19.4 / 19.3.3 / 19.3.0 / 5.0.6 | MIT               | tipos                                            |
| ws (override)                                               | 8.23.1                            | MIT               | correção de segurança transitiva                 |

## Projeto EVM isolado `contracts/` (instalado em 03/12/2026)

- Diretos: hardhat 3.24.0 (MIT) e viem 2.58.8 (MIT), com `overrides.ws` 8.23.1.
- Lockfile próprio: 92 entradas, MIT 91 e ISC 1. Nenhum copyleft. Coberto por `tools/test/contracts-isolation.test.ts`.
- SBOM: `docs/sbom/sbom-contracts.cdx.json`.
- Script de instalação declarado: apenas `esbuild` (`postinstall`, via tsx), não executado.
- Binário nativo `@nomicfoundation/edr-win32-x64-msvc` (Rust): as licenças das crates embutidas **não foram auditadas**.

## Navegador de testes (Playwright), baixado em 03/12/2026 com autorização

- Chromium headless shell, revisão 1255 (Chrome for Testing 159.0.8154.6), baixado pelo `@playwright/test` 1.65.2 do CDN oficial do Playwright para `.tools/ms-playwright` (ignorado pelo git, sem instalação global). Tamanho: cerca de 290 MB.
- Termos: o arquivo ABOUT identifica o binário como “Google Chrome” e remete aos Termos de Serviço em chrome://terms. É uma ferramenta de teste local, não distribuída e não incorporada à demo.
- Licenças: `LICENSE.headless_shell` (2,3 MB) agrega a licença BSD do Chromium e avisos de terceiros. Contagem de menções: Apache 474, MIT 51, BSD 35, **Mozilla Public License 23, GNU LGPL 8, GNU GPL 1**. Ou seja, também contém componentes copyleft, na mesma categoria de interpretação do solc e do MPL-2.0 das ferramentas EVM.
- `ffmpeg-1013` (LGPL-2.1), baixado automaticamente pelo Playwright para gravação de vídeo, foi **removido**, pois não é usado (vídeo desligado).
- `winldd-1007`: utilitário do Playwright para Windows. Licença não verificada.

## Binários nativos das ferramentas de build e teste (revisão de 03/12/2026)

A auditoria npm (138 + 92 componentes) cobre os **manifestos** dos pacotes, **não** o conteúdo dos binários nativos. Revisão feita pelos manifestos-fonte de cada binário, sem engenharia reversa:

| Binário                                      | Linguagem | Fonte da revisão                                                                                     | Achado                                                                                                                                                                           |
| -------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@esbuild/win32-x64` 0.28.2                  | Go        | `go.mod` da tag v0.28.2                                                                              | Só `golang.org/x/sys` (BSD-3) + runtime Go (BSD-3). Sem copyleft identificado                                                                                                    |
| `@biomejs/cli-win32-x64` 2.6.9               | Rust      | `Cargo.lock` da tag `@biomejs/biome@2.6.9`, fecho de `biome_cli` (650 crates: 536 crates.io, 12 git) | Inclui `option-ext` 0.2.0 e `colored` 3.1.1 (**MPL-2.0**) e `r-efi` (tripla com LGPL entre as opções). Fecho sobreaproximado; incorporação no binário não verificada (risco R14) |
| `@nomicfoundation/edr-win32-x64-msvc` 0.26.0 | Rust      | ADR-0002 §9–§10                                                                                      | MPL-2.0 no fecho; EVM suspensa                                                                                                                                                   |
| Chromium headless shell rev. 1255            | C++       | `LICENSE.headless_shell`                                                                             | Avisos MPL, LGPL e GPL; Termos de Serviço do Google Chrome (R04)                                                                                                                 |
| Node.js 24.16.0 (ambiente)                   | C++       | não revisado nesta etapa                                                                             | Pendente para a EP-05                                                                                                                                                            |

## Exceções e pendências

0. **Pendência de licenciamento consolidada (decisão do participante, 05h06 BRT):** solc (GPL-3.0), ferramentas EVM (Anvil/EDR/Hardhat, MPL-2.0 no fecho), **Chromium do Playwright** (avisos MPL/LGPL/GPL + Termos de Serviço) e **Biome** (MPL-2.0 no fecho). Nenhuma nova instalação de binário com licenciamento pendente; execuções suspensas e bloqueadas por `tools/suspended.ts` até esclarecimento oficial. Componentes no Cargo.lock não foram comprovados como incorporados aos binários.

1. **ws 8.21.0 → 8.23.1** via `overrides`: corrige GHSA-37g9-w4hg-h9qr. Resolvida.
2. **Ferramentas EVM com MPL-2.0 embutido (Anvil, EDR, Hardhat)**: ver ADR-0002 §9. Bloqueio por interpretação do edital, pendente de decisão.
   2b. **Hardhat / zod 3** (somente em `contracts/`): GHSA-mrhx-c7xc-m3w5 / CVE-2023-54404, sem correção na linha 3.x. **Risco residual aceito condicionalmente** pelo participante, apenas para uso local, com as mitigações do ADR-0002 §8. Não foi suprimido: `npm audit` em `contracts/` continua mostrando 3 alertas altos (a mesma causa raiz, em hardhat, hardhat-zod-utils e zod).
3. **solc GPL-3.0**: ferramenta de compilação não incorporada ao produto, mas a interpretação do edital está pendente. Perguntar à organização. Não presumir permitido.
4. **Navegadores do Playwright** (Chromium, avisos de terceiros próprios): conferir os avisos ao baixar (EP-01).
5. **esbuild** declara um `postinstall` que não foi executado (`ignore-scripts=true`). O build funciona com o binário opcional instalado, comprovado por `npm run build`.
6. Fontes, imagens e datasets: nenhum incluído até agora.

Limitação: o campo `license` vem do manifesto de cada pacote. Não houve leitura do texto integral de cada licença nem auditoria de código-fonte embutido nos binários nativos.
