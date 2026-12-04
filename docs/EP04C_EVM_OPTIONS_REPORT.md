# EP-04C: opções para execução EVM real (D10)

- **Data:** 03/12/2026, noite (BRT).
- **Situação:** investigação concluída. **Nada foi instalado, baixado ou executado.**
- **Fontes consultadas:**
  - metadados do registro npm (`npm view`, somente leitura);
  - arquivos publicados em unpkg (lidos pela web, sem download para o projeto);
  - docs.rs e repositórios públicos;
  - auditoria de licenças da EP-01 (ADR-0002 §9 e §10).
- **Base:** ADR-0002, `EP04_PROPOSTA_TECNICA.md` e `EDITAL_DUVIDAS_ANALISE.md`.

**Classificação usada:** fato verificado (FV), hipótese (H), estimativa (E) e recomendação (R).

## 1. O que precisa ser provado para D10 virar CONCLUÍDO

1. Executar o bytecode real de um ERC-20 numa EVM. Não basta o modelo semântico da EP-04A.
2. Medir saldo e permissão **antes e depois** em cada caso:
   - `transfer`;
   - `approve` limitado, ilimitado e `approve(0)`;
   - `transferFrom`;
   - saldo insuficiente;
   - permissão insuficiente.
3. Registrar a evidência com:
   - origem do bytecode (versão, integridade e licença);
   - versão do motor;
   - log completo.

Hoje D10 está **PARCIAL**: o modelo semântico existe e está rotulado, mas não há execução.

## 2. Motores avaliados

| Opção | Licença declarada (FV) | Licenças embutidas | Segurança | Integração com o AEGIS | Situação |
|---|---|---|---|---|---|
| **A. Hardhat 3.24.0 + EDR 0.26.0** (já presente em `contracts/node_modules`, isolado) | MIT (Hardhat, EDR 0.26.0, binário `edr-win32-x64-msvc` 0.26.0 de 28,7 MB, `solidity-analyzer` 0.1.2) | O fecho do `Cargo.lock` do EDR inclui `option-ext` e `webpki-roots` (MPL-2.0). FV no fecho declarado; H quanto ao binário (ADR-0002 §10) | 1 alerta alto sem correção: zod 3, DoS, sem entrada de terceiros (ADR-0002 §2). `ws` corrigido por override | Smoke da EP-00 8/8 em processo, com viem | **Suspenso pelo participante** |
| B. EDR standalone 0.26.0 (ou 0.27.0, publicado em 26/11/2026) | MIT | Mesmas crates do EDR | Sem zod | API pouco documentada, integração manual | Não executado. A 0.27.0 **não** foi auditada |
| C. `@ethereumjs/evm` 10.1.3 | **MPL-2.0** (FV, npm) | — | Não auditado | TypeScript puro e em processo, o melhor encaixe técnico | **Bloqueado** sob leitura estrita do edital (copyleft fraco no próprio pacote) |
| D. Tevm (`tevm` 1.0.0-next.149) | MIT no metadado; arquivos adaptados do ethereumjs em MPL-2.0 (documentação do projeto) | MPL-2.0 em arquivos | Versão pré-lançamento (`next`) | Cliente viem nativo | Rejeitado: MPL embutido e versão instável. A documentação recente descreve outra arquitetura (addon nativo), não verificada |
| E. revm (Rust) | MIT (FV, docs.rs) | Não auditado | — | Exige toolchain Rust ou binding WASM. Nenhum binding JS oficial verificado | Rejeitado pelo prazo (E: mais de 6 h) |
| F. evmone (C++) | Apache-2.0 (FV, repositório) | Não auditado | — | Exige compilação nativa e host EVMC | Rejeitado pelo prazo |
| G. Anvil (Foundry 1.10.1) | MIT ou Apache-2.0 | MPL-2.0 e CDDL permitidos no `deny.toml`; 90 crates de git sem metadado | Binário de 130 MB fora do lockfile | Processo separado em 127.0.0.1 | Rejeitado na EP-01 |

**Leitura:**
- Nenhum motor maduro com integração viável no prazo está livre de alguma dúvida de copyleft.
- A dúvida de A e B (crates MPL-2.0 no fecho de dependências de uma ferramenta local, que não é distribuída) é a **mesma** já enviada à organização junto com a do solc.
- C e D têm MPL no próprio código JavaScript, o que é mais difícil de defender.

## 3. Bytecode de referência sem compilador

Compilar Solidity exige solc (GPL-3.0), que está vetado até a resposta da organização. A alternativa é **reutilizar um artefato já compilado e publicado**, com origem e licença conferíveis.

| Candidato | Fato verificado (unpkg/npm) | Avaliação |
|---|---|---|
| `@openzeppelin/contracts` **5.6.1** `build/contracts/ERC20.json` | `bytecode: "0x"`: ERC20 é abstrato na v5 | **Inútil** para implantar |
| `@openzeppelin/contracts` **4.9.6** `build/contracts/ERC20PresetFixedSupply.json` | MIT; bytecode não vazio (cerca de 3,5 KB de criação); formato Truffle/Hardhat; pacote com 355 arquivos e 2,0 MB descompactado; integridade npm `sha512-xSmezSup…X99BmA==` | **Candidato recomendado.** O construtor (`name`, `symbol`, `initialSupply`, `owner`) cunha o saldo fictício inicial |
| Bytecode escrito à mão | — | Não recomendado: risco de erro e baixa auditabilidade |
| Solady / Solmate | Solady: MIT, sem artefato compilado publicado verificado. Solmate: AGPL (não usar) | Rejeitados |

**Proveniência do candidato:**
- A versão do compilador não aparece em campo do artefato. Ela é derivável da cauda CBOR do bytecode (`…64736f6c634300080d0033`, ou seja, solc 0.8.13). Isso é decodificação nossa (FV no byte, interpretação documentada).
- Origem: pacote oficial `@openzeppelin/contracts@4.9.6`, conferido por:
  1. integridade sha512 do tarball no lockfile;
  2. sha256 do JSON extraído, registrado na evidência;
  3. comparação do bytecode de execução com a fonte MIT pública. A comparação por recompilação exigiria solc e fica fora desta etapa.
- **Pressupostos a confirmar na execução (H):**
  - na linha 4.x do OpenZeppelin, `_spendAllowance` não reduz uma permissão igual a `type(uint256).max`;
  - `approve` substitui o valor anterior.

  Esses são os mesmos pressupostos do modelo da EP-04A. O teste diferencial da seção 5 os confirma ou refuta com execução real.
- **Licença do bytecode:** o artefato é distribuído pela OpenZeppelin sob MIT. Se a saída de um compilador GPL traz obrigação, é questão de interpretação do edital, já incluída nas dúvidas à organização. Não afirmamos conformidade sem a resposta.

## 4. Separação entre desenvolvimento e produto distribuído (R)

| Camada | Conteúdo | Distribuição |
|---|---|---|
| `contracts/` (já isolado, lockfile próprio, fora dos workspaces, teste `contracts-isolation`) | Hardhat/EDR, artefato OZ 4.9.6, teste diferencial | **Nunca** entra no bundle web nem no repositório público sem nova decisão (`apps/web/build.ts` já falha se empacotar `contracts/`) |
| `evidence/ep04c/` | Resultados medidos (antes/depois por caso), versões, hashes e log TAP | Pode ser publicada, sem chaves e sem binários |
| Interface (`#/`, `#/anatomia`) | Continua mostrando o **modelo semântico** com o rótulo obrigatório | Pode citar a evidência como "execução local registrada", nunca como simulação em tempo real |

## 5. Procedimento de autorização proposto (nada disto foi feito)

| Passo | Ação | O que precisa ser autorizado |
|---|---|---|
| 0 | Decidir o caminho de licença: resposta da organização **ou** decisão do participante de aceitar, como risco registrado, as crates MPL-2.0 no fecho do EDR, numa ferramenta local não distribuída | Participante |
| 1 | Liberar a execução da ferramenta suspensa **já instalada**: Hardhat 3.24.0 / EDR 0.26.0 em `contracts/`, em processo, sem JSON-RPC aberto e com telemetria desativada. Sem nova instalação do motor | Participante |
| 2 | Baixar `@openzeppelin/contracts@4.9.6` (exato, `--ignore-scripts`, 2,0 MB) como devDependency de `contracts/`, conferir a integridade do lockfile e extrair só `ERC20PresetFixedSupply.json`, registrando o sha256 | Participante (download) |
| 3 | Teste diferencial: para cada caso da EP-04A, executar no EDR e comparar com `simulateErc20`, exigindo saldos e permissões **iguais**. Inclui ilimitado sem decréscimo, rejeição sem mudança de estado e fronteiras | Coberto pelo passo 1 |
| 4 | Evidência `evidence/ep04c/` com log TAP. D10 só passa a CONCLUÍDO se todos os casos baterem. Qualquer divergência vira achado documentado e corrige o modelo ou o rótulo | — |

- **Estimativa (E, não validada):** de 2 a 3 h depois das autorizações dos passos 0 a 2.
- **Condição de interrupção:** 60 minutos sem conseguir implantar o artefato. Nesse caso, manter D10 PARCIAL e documentar.

## 6. Reprodutibilidade e segurança

- Versões exatas (`save-exact`) e lockfile com integridade.
- `npm ci --ignore-scripts` em `contracts/`. O binário do EDR vem como dependência opcional por plataforma, sem script de instalação. Isso é H: conferir no passo 2 com `npm ci --ignore-scripts --dry-run`.
- Registrar na evidência: versão do Node, sha256 do `.node` do EDR (28.732.928 bytes) e sha256 do artefato.
- Nenhuma chave real: contas efêmeras do próprio EDR.
- Reauditar (`npm audit`) depois do passo 2. O alerta zod 3 continua como exceção documentada (ADR-0002 §2).
- O EDR 0.27.0 (26/11/2026) **não** deve ser adotado sem refazer a auditoria de crates. Manter a 0.26.0, já auditada.

## 7. Recomendação

Opção **A**, com o artefato **OpenZeppelin 4.9.6 `ERC20PresetFixedSupply`** e o teste diferencial modelo × execução, condicionada aos passos 0 a 2.
- É a única combinação que reaproveita um motor já instalado, isolado e testado (smoke 8/8) sem compilador, e que transforma a EP-04A numa hipótese **verificável** em vez de substituí-la.
- Enquanto não houver autorização, D10 permanece **PARCIAL** e a interface mostra apenas o modelo rotulado.

## 8. Referências

- `npm view` (03/12/2026):
  - `@openzeppelin/contracts` 5.6.1 e 4.9.6 (MIT);
  - `@nomicfoundation/edr` 0.27.0 (MIT, 26/11/2026);
  - `hardhat` 3.24.0 (MIT);
  - `@ethereumjs/evm` 10.1.3 (MPL-2.0);
  - `tevm` 1.0.0-next.149 (MIT);
  - `solady` 0.1.27 (MIT).
- unpkg:
  - https://unpkg.com/@openzeppelin/contracts@5.6.1/build/contracts/ERC20.json
  - https://unpkg.com/@openzeppelin/contracts@4.9.6/build/contracts/ERC20PresetFixedSupply.json
  - https://unpkg.com/@openzeppelin/contracts@4.9.6/package.json
- revm (MIT): https://docs.rs/crate/revm/latest
- evmone (Apache-2.0): https://github.com/chfast/evmone
- Tevm (MIT com arquivos MPL-2.0 adaptados do ethereumjs): https://www.npmjs.com/package/@tevm/evm
- ADR-0002 §2, §9 e §10 (auditoria de crates do EDR e do Anvil).
