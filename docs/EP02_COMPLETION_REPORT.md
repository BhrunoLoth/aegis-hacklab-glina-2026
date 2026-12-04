# EP-02 — Completion Report: Breach-to-Shield (AEGIS v3.2)

Data: 03/12/2026, entre 05h26 e 06h45 BRT · Base: Master Specification v3.2 §5 e §7, autorização da EP-02 (05h26 BRT) e Edital nº 01/2026, versão 2.
Repositório git local, 0 remotos. Nenhum push, deploy, publicação, transação pública, instalação de ferramenta suspensa ou teste externo.

> **Atualização posterior (EP-03):** o lint está ativo com ESLint (seção 13); onde as tabelas abaixo dizem “lint suspenso”, vale a seção 13. Revisão residual em `docs/lab/REVISAO_RESIDUAL_EP02.md`.

## 1. Veredito

**GO para a EP-03, com ressalvas.** A EP-03 **não foi iniciada**.

A infraestrutura institucional fictícia (fábrica do selo) está implementada e conectada ao Trust Core. O catálogo L1–L6 foi congelado **antes** das correções. As seis classes têm evidência reproduzível do antes e do depois no mesmo cenário. Os controles D06 estão testados. Aprovador e emissor operam fora do laboratório, com verificação independente.

| Situação | Itens |
|---|---|
| Concluído | Laboratório (baseline e corrigido), L1–L6, D06, fábrica do selo, painel, auditoria e alerta de força bruta, ajustes residuais da EP-01, classificação de licenças, checklist de submissão, rascunho da declaração de IA, exportação pública sem baseline |
| Parcial | D12 (falta carga controlada); declaração de IA (ferramentas a confirmar 👤); checklist (publicação, vídeo e selo 👤) |
| Bloqueado | EVM e testnet (R01/R02, opção 2); testes de navegador e lint (R04/R14, suspensos) |
| Pendente | EP-03: decoder ERC-20 em PT-BR, Human Shield, dataset dev/eval, playbook de 30 min |

## 2. Commits (ordem que comprova o congelamento antes da correção)

| Commit | Conteúdo |
|---|---|
| `f4c04be` | Ajustes residuais da EP-01 e **catálogo L1–L6 e modelo de ameaças congelados** (nenhum código de laboratório ainda) |
| `15eeb01` | **Baseline vulnerável** + cenários HTTP por classe + suíte local antes/depois (sem a versão corrigida) |
| `0f2378a` | **Versão corrigida**, fábrica do selo, painel, controles D06, concorrência, mutações da WriteAuthorization |
| `73a5ca4` | Correção de condição de corrida num teste (leitura de arquivo temporário de outro teste) |
| `4c05d18` | Checklist de submissão, declaração de IA, reprodução, exportação pública, matriz. **Código verificado** pela seção 6 |
| commit final | Evidências regeneradas sobre `4c05d18` e este relatório (o hash está no `git log` e na mensagem ao participante) |

## 3. Arquitetura implementada

```
Editor (painel/API) ──> Laboratório 127.0.0.1 (Express + node:sqlite)          [sem chaves]
                          ├─ usuários, sessões, documentos, rascunhos, consumo de authId, auditoria
                          └─ variantes: baseline (L1–L6 vulneráveis) × fixed (controles)
Aprovador (tools/issuer, chave writeApprover) ──WriteAuthorization EIP-712──> Laboratório
Emissor   (tools/issuer, chave registryAuthority) <──evidência── Laboratório
          └─ verifica de forma independente → assina manifesto v+1 → verificador web (raiz fixada)
```

- **Chaves:** fora do projeto (`~/.aegis-d10-keys`, ACL só do usuário). O laboratório recebe somente endereços públicos.
- **Papéis:**
  - editor, que prepara o rascunho;
  - aprovador, que assina o digest exato;
  - autoridade do registro, que emite;
  - administrador, que audita e publica o registro;
  - cliente, dono dos documentos fictícios.

## 4. Protocolo de autorização (WriteAuthorization, AEGIS-LabWrite v1)

**Domínio EIP-712:** `name` AEGIS-LabWrite, `version` 1, `chainId` 31337, `salt` = keccak256("AEGIS lab write domain: local-lab v1").

**Campos:** `authId` (bytes32 aleatório), `audience`, `purpose` (`PUBLISH_REGISTRY_CHANGE`), `issuerId`, `draftId`, `draftDigest` (keccak256 do JSON canônico do rascunho), `baseVersion`, `targetVersion` (= base + 1), `editorId`, `approverId`, `notBefore`, `expiresAt` (no máximo 15 min).

**Verificação no laboratório corrigido:**
- O assinante deve ser o aprovador configurado; a autoridade do registro é proibida como assinante.
- O digest é **recalculado** a partir do rascunho armazenado.
- São conferidos finalidade, audiência, rascunho, emissor, versões, papéis (editor ≠ aprovador) e janela de validade.
- Depois disso, numa **transação SQLite** (BEGIN IMMEDIATE):
  1. denylist de `authId`;
  2. releitura do estado e do digest;
  3. INSERT em `consumed_auth`, cuja chave primária impede reuso;
  4. UPDATE condicional do rascunho.
- Qualquer falha faz ROLLBACK, sem escrita parcial.
- Editar o rascunho depois da aprovação o devolve a PENDENTE.

**Emissor independente:**
- Exige consumo registrado pelo laboratório.
- Repete toda a verificação.
- Mantém um **ledger próprio** de `authId`.
- Aplica o rascunho à versão publicada.
- Assina a versão nova.

**Fator humano:** a tela de revisão e o aprovador mostram conteúdo, finalidade, canal afetado, alteração e consequência. O aprovador **recalcula localmente** o resumo e o digest a partir do conteúdo bruto e recusa assinar se o digest exibido pelo laboratório divergir.

## 5. Catálogo L1–L6: evidências antes e depois (`evidence/ep02/before-after.json`, commit `4c05d18`)

Mesmo cenário HTTP, executado nas duas variantes (127.0.0.1, dados fictícios):

| Classe | Baseline (falha reproduzida) | Corrigido (rejeição + fluxo legítimo) | Teste automatizado |
|---|---|---|---|
| L1a assinante não autorizado | assinatura do atacante → **HTTP 200** | **HTTP 403**; aprovador legítimo → 200 | `breach-scenarios`, `controls` |
| L1b parâmetros divergentes | digest divergente → **200**; edição após aprovação mantém **APPROVED** | **403**; edição volta a **PENDING** | idem |
| L1c reutilização | reapresentação → **200** | **409** (já utilizada) | idem + concorrência (10 → 1 efeito) |
| L1 em cadeia | aprovação forjada aceita pela baseline | **emissor independente recusa** (assinante não é o aprovador) | `test-local` |
| L2 IDOR | outro cliente lê → **200** | **404**; titular → 200 | `breach-scenarios` |
| L3 injeção SQL | `' OR 1=1 --` expõe documento alheio | **400**, nada alheio; busca legítima → 1 próprio | idem |
| L4 upload | grava **fora da raiz**; 3 MB e não-PDF aceitos (201) | fora da raiz impossível; 3 MB → **413**; não-PDF → **415**; PDF → 201 | idem |
| L5 sessão | token fixo, válido após logout e após 9 h | rotaciona; logout → **401**; 9 h → **401** | idem |
| L6 segredo no código | token forjado com o marcador → **200** em `/api/audit` | **401**; sem segredo o servidor **não inicia** | idem + `controls` |

Resultado: **18/18 verificações PASS** (9 testes locais, incluindo a cadeia L1).

## 6. Testes e resultados reais (sobre `4c05d18`)

| Comando | Resultado |
|---|---|
| `npm run typecheck` | sem erros (core, lab, web, tools) |
| `npm test` | **184 testes, 184 aprovados, 0 falhas** (inclui as regressões do laboratório corrigido, seguras para CI) |
| `npm run test:lab-local` | **9/9** (baseline × corrigido; somente local) |
| `npm run mutation` | **17/17 mutações detectadas**: 14 no verificador e 3 na WriteAuthorization (assinante, digest, expiração) |
| `npm run build` | ok |
| `npm run smoke` | 3/3 |
| `npm audit` (workspace principal) | 0 vulnerabilidades — **vale só para este workspace** (R06) |
| lint, e2e, EVM | **suspensos** (`tools/suspended.ts`). **Typecheck não equivale a lint** |

Controles D06 testados em `apps/lab/test/fixed/controls.test.ts`:
- scrypt com os parâmetros padrão;
- 429 + Retry-After e alerta de força bruta;
- auditoria sem senhas, tokens ou assinaturas;
- cookie HttpOnly + SameSite=Strict e recusa de outra origem;
- autorização por função;
- validação estrita (campos extras, corpo grande e erro genérico sem stack);
- respostas idênticas para usuário inexistente e senha errada;
- concorrência (mesma autorização e autorizações diferentes);
- expiração, futuro, outro rascunho, autoridade do registro como assinante e autoaprovação;
- revogação de `authId` sem consumo nem escrita parcial;
- tela de revisão.

## 7. Ajustes residuais da EP-01

| # | Ajuste | Situação |
|---|---|---|
| 1 | Chaves fora da árvore + permissões restritivas + ausência de segredos nos artefatos | ✅ ACL via icacls (só o usuário, sem herança), aplicada também a chaves novas; teste de vazamento em código, registro, `dist` e evidências. **Confirmar** `~/.aegis-d10-keys` como diretório exclusivo autorizado 👤 |
| 2 | R11 atualizado | ✅ |
| 3 | Fragmentos de URL | ✅ regressões de rota SPA, fragmento diferente e correspondência exata (desde `08af6b4`) |
| 4 | Link contido em mensagem só transfere o texto | ✅ teste estático: sem `window.open`, `location` nem `href` dinâmico; a função só preenche e verifica |
| 5 | Sem HTML executável | ✅ componente real renderizado com cargas maliciosas |
| 6 | Código oficial ≠ mensagem autenticada | ✅ `messageMatch` |
| 7 | Limitações de frescor, revogação e rollback no primeiro acesso | ✅ `docs/protocolo-verificacao-url.md`, R08 e teste demonstrativo |
| 8 | PDFs válidos | ✅ gerados com xref e offsets corretos (`tools/issuer/pdf.ts`); registro demo **v4** |

## 8. Auditoria de licenciamento

Detalhes em `docs/licencas-categorias.md`.

| Categoria | Situação |
|---|---|
| A (execução) | Permissiva nos manifestos |
| B (bundle distribuído) | Permissiva; avisos em `app.js.LEGAL.txt` + SBOM |
| C (ferramentas auxiliares) | TypeScript, esbuild e node:test em uso. Biome, Chromium e Hardhat/EDR **suspensos**; Anvil não baixado; solc não instalado. Presença em Cargo.lock **não comprovada** no binário |
| D (ambiente externo) | Termos das ferramentas de IA a revisar 👤 |

Nenhuma dependência nova nesta etapa: Express e `node:sqlite` já estavam aprovados.

## 9. Matriz D01–D14 (atualizada só com base em evidência)

| Item | Situação | Observação |
|---|---|---|
| D03, **D05**, **D06** | CONCLUÍDO | D05 e D06 nesta etapa |
| **D09** | CONCLUÍDO | no escopo do catálogo |
| D01, D02 | PARCIAL | |
| **D12** | PARCIAL | auditoria e alerta de força bruta; falta a carga controlada |
| D04, D07, D08, D11, D14 | PENDENTE | |
| D10, D13 | BLOQUEADO | R01/R02 |

## 10. Riscos e limitações

Detalhes em `docs/riscos.md`.

1. O catálogo L1–L6 é **escolhido**; não demonstra ausência de outras vulnerabilidades (XSS armazenado além do escape, CSRF além de SameSite + Origin, criptografia em repouso, cadeia de suprimentos, canais laterais, DoS volumétrico).
2. A concorrência foi testada num único processo Node com SQLite. O limite de requisições fica em memória e não é proteção contra DDoS.
3. Separação de papéis apenas técnica (mesmo desenvolvedor). Sem proteção contra comprometimento das chaves, do emissor, do verificador ou do host.
4. O cookie não usa `Secure` no http local (documentado); não há MFA.
5. Nos testes, scrypt com N=2^12 por velocidade; o padrão N=2^17 é testado à parte.
6. A UI web não é validada em navegador desde `e35d10c` (R04); a verificação estática está limitada ao typecheck (R14).
7. A baseline fica fora da cópia pública. Se a organização exigir o código vulnerável para avaliação, isso será tratado como questão a esclarecer antes.

## 11. Reprodução

Ver `docs/lab/README_LAB.md`:
- `npm test`
- `npm run test:lab-local` (só local)
- `npm run mutation`
- `npm run lab` (com `AEGIS_LAB_SECRET`)
- `node tools/export/public-export.ts` (cópia local para publicação futura, sem baseline e sem CI)

## 12. Próximo passo (EP-03, aguarda autorização)

Decoder ERC-20 em PT-BR (transfer, approve, approve(0), transferFrom; desconhecido = indeterminado), Human Shield (regras explicáveis), dataset dev/eval congelado com métricas e abstenções, e playbook de 30 minutos com exercício fictício. A EVM continua fora do caminho crítico.

## 13. Complementos de 03/12/2026, 05h32 BRT (aceite da EP-01 e decisão sobre lint)

Commit de código **`b478b8e`**. Evidências regeneradas sobre ele: 187/187 testes, 9/9 antes/depois (18/18 verificações), 17/17 mutações, 3/3 smoke.

**Lint (ESLint, 15 min):**
- Versões exatas: eslint 10.16.0, @eslint/js 10.0.1 e typescript-eslint 8.74.0 (compatível com TypeScript 6.0.3 e Node 24).
- A árvore ganhou **94 pacotes**, todos permissivos (MIT 68, Apache-2.0 12, BSD-2 6, ISC 5, BlueOak 2, BSD-3 1). Auditoria com 0 vulnerabilidades e nenhum script de instalação.
- O Biome foi **removido** (sem execução depois da suspensão). Lockfile e SBOM foram atualizados (221 + 92 componentes).
- Configuração mínima em `eslint.config.js`: recomendadas de JS e TS, mais proibição de `eval`, `new Function` e `innerHTML`/`outerHTML`/`document.write`. O teste de controle confirmou que as regras disparam.
- `npm run lint` voltou ao `check` e à CI preparada.

**Achado real do lint (R20):** a leitura limitada do PDF na interface (`File.slice` até 20 MB + 1) **não estava aplicada** — a substituição de código na EP-01 falhou sem aviso. A interface lia o arquivo inteiro, e o núcleo recusava acima de 20 MB só depois. Os relatórios da EP-01 afirmavam que a leitura limitada existia, o que estava **incorreto**. Corrigido em `b478b8e`, com teste de regressão estático (`web-xss.test.ts`). Não houve teste em navegador (Chromium suspenso).

**Permissões efetivas do diretório de chaves (`~/.aegis-d10-keys`):** a herança está protegida (desligada) no diretório, no subdiretório e nos dois arquivos. A única entrada é o usuário `DESKTOP-773EGJH\Bhruno` (FullControl), sem SYSTEM, Administradores nem Usuários. Administradores do Windows ainda podem tomar posse do arquivo; isso é um limite do sistema operacional, não um controle do AEGIS.

**PDFs de demonstração:** validados por um verificador estrutural próprio (`tools/test/pdf-examples.test.ts`, sem interpretar conteúdo ativo). O teste confere:
- cabeçalho `%PDF-1.4`;
- cada offset da tabela xref aponta para o objeto correto;
- `startxref` aponta para `xref`;
- o `/Length` do stream coincide;
- trailer com `/Root` e marcador `%%EOF`;
- ausência de `/JavaScript`, `/JS`, `/OpenAction`, `/AA`, `/AcroForm`, `/EmbeddedFile`, `/Launch` e `/URI`.

A abertura num leitor de PDF real **não foi testada** por mim; recomenda-se que o participante abra os dois arquivos.

**Divulgação (R19):** para extrair o texto do edital e montar o checklist, usei uma vez o PyMuPDF (`fitz`, **AGPL-3.0**) já instalado no seu ambiente. Ele fica na categoria D: não é incorporado nem distribuído e não é usado pela solução. Não será usado de novo sem decisão sua.
