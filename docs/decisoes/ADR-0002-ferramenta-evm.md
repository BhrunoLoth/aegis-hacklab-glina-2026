# ADR-0002 — Ferramenta EVM local (D10) e testnet (D13)

Status: **SUSPENSA — OPÇÃO 2 ADOTADA PELO PARTICIPANTE** (03/12/2026, 04h42 BRT). Hardhat, EDR e Anvil não serão executados até esclarecimento oficial da organização sobre ferramentas de desenvolvimento que incorporam componentes copyleft. Arquivos, commits, lockfiles e evidências existentes foram preservados, sem reescrita de histórico. Contingência: modelo semântico de efeitos, explicitamente rotulado, nunca apresentado como execução EVM. solc não será instalado.
Data: 03/12/2026. Base: Master Specification v3.2 §4, §8, §12.

## 1. Versão selecionada (candidata principal da spec)

Hardhat **3.24.0** (MIT), motor `@nomicfoundation/edr` 0.26.0 (MIT), com `viem` 2.58.8 e `overrides.ws = 8.23.1`. Árvore resolvida sem instalar: 92 pacotes, MIT 91 e ISC 1.

## 2. Vulnerabilidades conhecidas (fonte: GitHub Advisory Database, consultada em 03/12/2026)

| Campo                  | Vulnerabilidade 1                                                                                                                                                                                                                                 | Vulnerabilidade 2                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Identificadores        | GHSA-mrhx-c7xc-m3w5 / CVE-2023-54404                                                                                                                                                                                                              | GHSA-37g9-w4hg-h9qr / CVE-2026-140009                                                                                             |
| Dependência afetada    | `zod` 3.25.76, puxado por `hardhat` e `@nomicfoundation/hardhat-zod-utils` (exigem `zod ^3`)                                                                                                                                                      | `ws` 8.21.0, fixado por `viem` 2.58.8                                                                                             |
| Gravidade              | Alta. CVSS 3.1 7,5 (AV:N/AC:L/PR:N/UI:N/A:H); CVSS 4.0 8,2. CWE-770                                                                                                                                                                               | Alta. CVSS 3.1 7,5 (AV:N/AC:L/PR:N/UI:N/A:H). CWE-400/770                                                                         |
| Condição de exploração | O atacante precisa entregar um array grande a um schema Zod de array sem limite de tamanho. Cada elemento inválido gera um objeto de erro, até o processo esgotar a memória (negação de serviço, sem impacto em confidencialidade ou integridade) | Um peer WebSocket malicioso envia Pings e para de ler, e os Pongs automáticos acumulam até esgotar a memória (negação de serviço) |
| Versão corrigida       | `zod` 4.6.6 (não existe correção na linha 3.x; última 3.x: 3.25.76)                                                                                                                                                                               | `ws` 8.23.0                                                                                                                       |
| Situação no AEGIS      | **Sem correção aplicável sem alterar o Hardhat.** Forçar zod 4 por override quebraria a API v3 usada pelo Hardhat (não testado; não recomendado)                                                                                                  | **Corrigido** por override para 8.23.1 (auditoria 0 no workspace principal)                                                       |

Observação: o workspace principal usa `zod` 4.6.7, fora da faixa vulnerável.

## 3. Impacto potencial

- **Produto final (web e lab):** nenhum código do Hardhat entra no bundle web nem no lab. `contracts/` é um projeto npm separado, e `apps/web/build.ts` falha se algum módulo de `contracts/` for empacotado.
- **Desenvolvimento:** o Hardhat valida com Zod apenas a nossa própria configuração (`hardhat.config.ts`) e os argumentos das tarefas que nós mesmos executamos. Não há entrada de terceiros. Explorar a falha exigiria que um atacante já controlasse arquivos do repositório, cenário em que ele teria poderes maiores que um DoS. Se a rede local do Hardhat for exposta via JSON-RPC, a superfície aumenta. Mitigação: executar em processo, ou somente em 127.0.0.1.
- **Avaliação:** classificamos como **risco residual baixo para o nosso uso**. Isso é uma avaliação, não um resultado medido. A decisão de aceitar é do participante.

## 4. Mitigações, se o Hardhat 3 for aceito

1. Projeto isolado em `contracts/` com lockfile próprio, `save-exact` e `ignore-scripts`.
2. `overrides.ws = 8.23.1`.
3. Rede EDR em processo. Se precisar de nó, bind apenas em 127.0.0.1, nunca em 0.0.0.0.
4. Telemetria do Hardhat recusada (`hardhat telemetry --disable`) e nenhuma credencial em variáveis de configuração.
5. Fronteira do build web verificada por teste. `contracts/` fora da CI pública até nova decisão.
6. Reauditar (`npm audit`) a cada atualização e registrar a exceção em `docs/licencas.md`.

## 5. Alternativas compatíveis com o edital

| Opção                                                                  | Licença                         | Vulnerabilidades conhecidas        | Prós                                                                                                      | Contras                                                                                                                                   |
| ---------------------------------------------------------------------- | ------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Hardhat 3.24.0** (spec: 1ª opção Windows)                         | MIT (árvore npm MIT/ISC)        | 1 sem correção (zod 3)             | Integração direta com viem, snapshot/revert, Windows nativo                                               | Exceção de segurança documentada                                                                                                          |
| **B. Anvil (Foundry v1.10.1)**, binário oficial win32_amd64 (129,7 MB) | MIT OR Apache-2.0 (repositório) | nenhuma no npm (não há árvore npm) | viem tem ações de teste nativas para Anvil (snapshot, revert, setBalance); processo separado em 127.0.0.1 | Exige baixar o binário do GitHub (autorização sua). Licenças das crates Rust embutidas ainda não conferidas (há SPDX publicado de 7,1 MB) |
| **C. EDR standalone** `@nomicfoundation/edr` 0.26.0                    | MIT (8 pacotes)                 | **0** (auditado lock-only)         | Mesmo motor do Hardhat, sem Zod                                                                           | API interna, pouco documentada, mais integração manual (risco de prazo)                                                                   |
| D. Modelo semântico de efeitos                                         | —                               | —                                  | Contingência prevista na spec                                                                             | **Não é execução EVM**; D10 só parcial                                                                                                    |

Rejeitadas: Hardhat 2.30.0 (traz MPL-2.0, que é copyleft fraco, inclui solc e tem mais alertas de auditoria), Ganache (descontinuado), `@ethereumjs/vm` (MPL-2.0).

**Compilação (vale para A, B e C):** compilar Solidity exige o `solc`, licenciado GPL-3.0, e a admissibilidade pelo edital está pendente de consulta à organização. Uma possível alternativa sem GPL é o compilador Vyper (Apache-2.0), ainda não verificado nesta máquina. O smoke da EP-00 não compila nada.

## 6. Recomendação

Recomendação original (antes da decisão): começar por C, com limite de 30 minutos e fallback para A. **Superada pela decisão do participante**, que autorizou avaliar B e, sem benefício suficiente, usar A. C não foi avaliada nem instalada.

## 7. Avaliação do Anvil/Foundry (03/12/2026, limitada a 15 minutos; sem download)

| Critério           | Anvil (Foundry v1.10.1)                                                                                                                                                         | Hardhat 3.24.0                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Licença declarada  | MIT OR Apache-2.0                                                                                                                                                               | MIT                                                                                                                                             |
| Licenças embutidas | O `deny.toml` oficial do Foundry **permite MPL-2.0 e CDDL-1.0** (copyleft fraco) nas crates compiladas no binário, e `unknown-git = "allow"`. Exigiria auditar o SPDX de 7,1 MB | Árvore npm 100% MIT/ISC (92 pacotes). O binário nativo do EDR (Rust) também não teve as crates auditadas: mesma limitação, ainda não verificada |
| Segurança          | Sem árvore npm. Binário de 129,7 MB fora do lockfile, verificável por sha256/sigstore                                                                                           | 1 alerta alto sem correção (zod 3, seção 2), mitigado                                                                                           |
| Compatibilidade    | viem tem ações de teste para Anvil. Processo separado                                                                                                                           | Integração em processo comprovada pelo smoke (8/8)                                                                                              |
| Desempenho         | Não medido                                                                                                                                                                      | Smoke completo em cerca de 2 s nesta máquina (uma execução, não é benchmark)                                                                    |
| Instalação         | Download manual de 130 MB, verificação de assinatura e auditoria de licenças: estimativa acima de 15 minutos                                                                    | `npm install` com integridade do lockfile: concluído                                                                                            |

**Conclusão:** o Anvil troca um DoS mitigado, em ferramenta local, por uma dúvida de **conformidade de licença** (MPL-2.0/CDDL embutidos) diante da vedação de copyleft do edital. Somam-se um download fora da cadeia controlada e mais tempo de instalação. Benefício insuficiente: adotar A sob as condições da seção 4.

## 8. Condições do participante e como foram atendidas

| Condição                                      | Implementação                                                                                                                                                                                                                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Isolamento em contracts/ com lockfile próprio | `contracts/package-lock.json`, fora dos workspaces (teste `contracts-isolation`)                                                                                                                                                                                                                  |
| Nenhuma exposição pública                     | EDR em processo, nenhum nó JSON-RPC aberto                                                                                                                                                                                                                                                        |
| Nenhuma entrada ou configuração não confiável | `hardhat.config.ts` vazio e versionado; teste proíbe URLs, contas, chaves e solidity                                                                                                                                                                                                              |
| Telemetria desativada                         | `HARDHAT_DISABLE_TELEMETRY=true` no script. A telemetria do Hardhat é opt-out e fica ativa por padrão sem arquivo de consentimento. Não usamos `hardhat telemetry --disable`, porque esse comando envia um evento de analytics ao gravar a escolha. Nenhum diretório global do Hardhat foi criado |
| Nenhuma inclusão no bundle público            | `apps/web/build.ts` falha se empacotar `contracts/`; o lockfile raiz não contém hardhat (teste)                                                                                                                                                                                                   |
| Documentação do risco residual                | Seções 2–4 deste ADR e `docs/licencas.md`                                                                                                                                                                                                                                                         |
| Testes de funcionamento                       | `npm run smoke:evm`, 8/8 PASS, `evidence/ep00/evm-smoke.json`                                                                                                                                                                                                                                     |
| Nenhum override do Zod 3 para Zod 4           | Teste falha se houver override de zod ou se a versão mudar de 3.25.76 sem nova análise                                                                                                                                                                                                            |
| solc não instalado/baixado                    | Sem config solidity, sem `artifacts/`; diretório global `hardhat-nodejs` inexistente após o smoke                                                                                                                                                                                                 |

## 9. Reavaliação da EP-01: auditoria de licenças embutidas (03/12/2026)

Método, sem baixar nenhum executável: `Cargo.lock` oficial da versão fixada → fecho de dependências a partir do crate raiz → licenças das crates suspeitas confirmadas uma a uma no crates.io (`/api/v1/crates/<nome>/<versão>`). O fecho é uma sobreaproximação, porque o Cargo.lock não informa as features ativadas no binário.

| Opção                                                                                                      | Tempo               | Fecho                                                        | Resultado                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Anvil v1.10.1 (`foundry_v1.10.1_win32_amd64.zip`, sha256 `997c006f…46d8e`, attestation GitHub nº 72812599) | ~12 min (limite 20) | 1.122 crates: 1.006 do crates.io, 90 de git, 26 do workspace | **MPL-2.0**: `option-ext` 0.2.0, `colored` 3.1.1. `r-efi` 6.0.0 é tripla e inclui LGPL entre as opções. As 90 crates de git (tempo, reth, monad, base etc.) não têm metadado de licença no registro. O SPDX do release (7,1 MB, sha256 conferido) descreve o repositório inteiro, com 2.525 de 2.535 itens NOASSERTION, e não serve como inventário do binário. **O zip não foi baixado.** |
| EDR 0.26.0 (`@nomicfoundation/edr`, também o motor do Hardhat 3)                                           | ~4 min (limite 15)  | 872 crates: 775 do crates.io, 17 de git                      | **MPL-2.0**: `option-ext` 0.2.0 (cadeia `edr_napi ← edr_artifact ← foundry-compilers ← dirs ← dirs-sys ← option-ext`) e `webpki-roots` 0.26.8                                                                                                                                                                                                                                              |
| Hardhat 3.24.0                                                                                             | —                   | usa o EDR acima                                              | Mesmo achado. A auditoria npm da EP-00 só cobria os manifestos dos pacotes npm, e essa limitação estava registrada                                                                                                                                                                                                                                                                         |

**Conclusão:** sob leitura estrita da vedação de copyleft do edital, as três opções ficam bloqueadas pelo mesmo motivo do solc: um componente copyleft numa ferramenta local, que não é distribuída nem incorporada ao produto. A dúvida é de **interpretação do edital** e deve ir à organização junto com a do solc.

**Encaminhamento pedido ao participante:** (1) autorizar o Hardhat 3, registrando o MPL-2.0 como risco pendente de confirmação, ou (2) aguardar a organização e usar o modelo semântico como contingência, sem alegar execução EVM.

**Lembrete (pedido do participante):** uma transferência nativa comprova apenas a fundação EVM, não a simulação de contratos inteligentes (D10).

## 10. Decisão do participante (03/12/2026, 04h42 BRT) e precisão do achado

**Decisão:** opção 2. A EVM fica suspensa, a questão será tratada fora do caminho crítico e não haverá busca indefinida por alternativas.

**Precisão (Cargo.lock × binário):** o achado da seção 9 vem do `Cargo.lock`, que lista **todas** as crates resolvíveis do workspace. O fecho calculado a partir do crate raiz é uma **sobreaproximação**, porque o Cargo.lock não registra features nem dependências específicas de plataforma. **Não foi verificado** quais dessas crates estão de fato compiladas nos binários (`anvil.exe`, que nem foi baixado, ou `edr.win32-x64-msvc.node`). Uma confirmação exigiria `cargo tree -e normal --target x86_64-pc-windows-msvc` com as features do build oficial, ou um SBOM gerado do próprio binário (cargo-auditable/cargo-sbom), que não foi feito. Portanto:

- Fato verificado: crates MPL-2.0 aparecem no fecho de dependências declarado das três opções.
- Hipótese, não verificada: essas crates estão incorporadas aos binários usados.
- A auditoria npm (230 componentes: 138 + 92) **não** cobre o conteúdo de binários nativos (EDR, esbuild, Biome, Chromium).
