# EP-01 — Completion Report: Trust Core & Verify (AEGIS v3.2)

Data: 03/12/2026, entre 04h35 e 05h35 BRT · Base: Master Specification v3.2 §5–§6, §9–§10 e autorizações do participante (04h33, 04h42 e 05h06 BRT).
Repositório git local, 0 remotos. Nenhum push, deploy, publicação, transação pública, instalação de solc ou licença aplicada.

> **Atualização posterior (EP-02/EP-03, 03/12/2026):** o lint passou a usar ESLint (Biome removido, R14). A afirmação da seção 3 sobre a leitura limitada do PDF estava incorreta até o commit `b478b8e` (R20), quando foi corrigida. O histórico abaixo foi preservado sem alterações.

## 1. Veredito

**EP-01 concluída. GO para a EP-02, com ressalvas.** A EP-02 **não foi iniciada**.

A verificação criptográfica real cobre link, carteira (endereço + rede + finalidade), código e mensagem de comunicado e documento PDF. Há uma caixa única de verificação, os seis estados da especificação e os sete requisitos complementares de segurança. Tudo tem testes unitários, de mutação e de não interpretação de HTML executados e evidências vinculadas ao commit.

Ressalvas, nenhuma bloqueia a EP-02:
1. Ferramentas com licenciamento pendente estão **suspensas e bloqueadas tecnicamente**: EVM, Chromium/Playwright e Biome.
2. Os testes de navegador da UI atual **não foram reexecutados**. Os 32/32 de `e35d10c` são histórico.
3. Cenário local, sem âncora em testnet.
4. Demo não publicada.

## 2. Commits

| Commit | Conteúdo |
|---|---|
| `3ce82f2` | Checkpoint: URL |
| `e35d10c` | Carteira, comunicado, PDF, caixa única; e2e 32/32 (último commit com navegador) |
| `08af6b4` | Requisitos complementares de segurança, suspensão técnica de ferramentas, registro demo v3. **Código verificado** pela seção 4 |
| commit final | Evidências regeneradas sobre `08af6b4` e este relatório (o hash está no `git log` e na mensagem ao participante) |

## 3. Requisitos complementares de segurança (05h06 BRT): como foram atendidos

| # | Requisito | Implementação | Teste |
|---|---|---|---|
| 1 | Fragmento `#` em SPA | Não é mais descartado: integra a forma canônica e a comparação exata. Fragmento registrado só casa com o mesmo fragmento | `#topo`, `#/pagamento`, `#!/resgate` → UNRECOGNIZED; `#/extrato` registrado → RECOGNIZED só com o mesmo fragmento |
| 2 | Chaves fora da árvore | Movidas para `~/.aegis-d10-keys/local-preview`; o emissor recusa diretório dentro do projeto; nada em bundle, registro ou evidências | `tools/test/key-leak.test.ts`: diretório fora, nenhum `.key`/`.pem` na árvore, conteúdo das chaves ausente de código, registro, `dist` e evidências |
| 3 | Assinatura × validade × frescor | `checks`: `authenticity`, `validity`, `freshness` (sempre “não confirmada” no local), `rollback` (“proteção parcial”). A UI mostra cada dimensão separadamente | Dimensões por estado; teste que **demonstra o limite**: no primeiro acesso, uma versão antiga ainda válida é aceita |
| 4 | Carteira: endereço + rede + contexto | Finalidade obrigatória (`deposit`, `payout`, `approval`) conferida contra `uses` assinado; aviso de que reconhecimento ≠ transferência segura | Outra rede, outra finalidade → UNRECOGNIZED; sem finalidade → INCONCLUSIVE; mutação “ignorar finalidade” detectada |
| 5 | Código copiado ≠ conteúdo autenticado | `notice.messageMatch` (`NOT_PROVIDED`, `EQUAL`, `DIFFERENT`) separa existência de correspondência; a UI mostra as duas perguntas | Código legítimo + texto modificado → `DIFFERENT` e UNRECOGNIZED, com trechos destacados |
| 6 | PDF local, limitado, sem interpretação | Leitura de no máximo 20 MB + 1 byte (`File.slice`) antes de processar; só o cabeçalho `%PDF-` e o SHA-256; nada aberto, renderizado ou executado; aviso explícito | Original, 1 byte alterado, vazio, não-PDF, > 20 MB |
| 7 | Sem HTML executável | React escapa; nenhuma API de injeção de HTML | `tools/test/web-xss.test.ts`: renderiza o componente **real** com `<img onerror>`, `<script>`, `<svg onload>` e `javascript:` em todos os campos; verificação estática das fontes |

## 4. Resultados reais (sobre `08af6b4`)

| Comando | Resultado |
|---|---|
| `npm run typecheck` | core, lab, web e tools sem erros |
| `npm test` | **150 testes, 150 aprovados, 0 falhas** |
| `npm run build` | ok (546 módulos de entrada) |
| `npm run mutation` | **14/14 mutações detectadas** (inclui finalidade da carteira e divergência de texto) |
| `npm run smoke` | 3/3 |
| `npm audit` (workspace principal) | 0 vulnerabilidades — **vale só para este workspace** (R06) |
| `npm run lint` / `npm run e2e` / `npm run smoke:evm` | **bloqueados** por `tools/suspended.ts` (exit 2). Não executados |

Os ajustes posteriores ao commit `e35d10c` (finalidade da carteira, novas linhas da UI) estão no arquivo `apps/web/e2e/verify.spec.ts`, mas **não foram executados**, porque o Chromium está suspenso. A formatação automática (Biome) também não rodou depois da suspensão.

## 5. Funcionalidades entregues

| Tipo | Comportamento |
|---|---|
| Link | Igualdade exata (com caminho, query e fragmento); https, porta padrão, sem credenciais, IDN em punycode; o link nunca é acessado |
| Carteira | 0x + 40 hex, checksum EIP-55 em caixa mista, rede obrigatória, finalidade obrigatória, CAIP-10 |
| Código / mensagem | Código Crockford `AAA-XXXX-XXXX`; texto oficial autenticado exibido; existência × correspondência; extração de código da mensagem; busca por texto exato; urgência legítima continua reconhecida |
| Documento | SHA-256 local com limite; sem upload e sem interpretação |
| Caixa única | Detecção determinística + seleção manual; verificação separada do link contido numa mensagem; Enter verifica e Shift+Enter quebra a linha |
| Registro | Manifesto v1 assinado (EIP-712 local), autoridade fixada, chave de aprovação recusada, limites, JSON estrito, coerência por tipo, rollback parcial, revogação autenticada |

O registro demo **v3** (empresa fictícia, domínios `.example`) foi emitido em 03/12/2026 às 08h22 UTC e é válido até 17/01/2027. Contém:
- 3 links, 1 deles revogado;
- 1 carteira Sepolia fictícia, com finalidade `deposit`;
- 3 comunicados, 1 deles revogado;
- 1 PDF.

## 6. Evidências

| Arquivo | Commit | Conteúdo |
|---|---|---|
| `evidence/ep01/unit-tests.json` | `08af6b4` | 150/150 |
| `evidence/ep01/mutation.json` | `08af6b4` | 14/14 |
| `evidence/ep01/demo-registry.json` | `08af6b4` | metadados públicos do registro |
| `evidence/ep00/env-smoke.json` | `08af6b4` | smoke de ambiente |
| `evidence/ep01/browser-e2e.json` | `e35d10c` | **histórico**, não regenerado |
| `evidence/ep00/evm-smoke.json` | `85b2d7c` | **histórico** |

## 7. Matriz D01–D14

| Item | Situação | Observação |
|---|---|---|
| **D03** | CONCLUÍDO | cenário local |
| **D02** | PARCIAL | falta a demo publicada sem login e a âncora em testnet |
| **D01** | PARCIAL | falta o protocolo documentado e a revisão de desenho |
| Demais | PENDENTE | D10 e D13 bloqueados (R01/R02) |

## 8. Licenciamento e riscos (detalhes em `docs/riscos.md` e `docs/licencas.md`)

- **Pendência consolidada:**
  - solc (GPL-3.0);
  - EVM (Anvil/EDR/Hardhat);
  - Chromium do Playwright (avisos MPL/LGPL/GPL e Termos do Google Chrome);
  - Biome (MPL-2.0 no fecho do Cargo.lock).
- Todas estão suspensas, com bloqueio técnico. Nenhum binário novo foi instalado.
- Componentes listados no Cargo.lock **não foram comprovados** como incorporados aos binários.
- A ausência de lint automático reduz a verificação estática ao `tsc` estrito até haver decisão (R14).

## 9. Limitações

1. Cenário local: sem confirmação externa de frescor; o checkpoint não protege o primeiro acesso, e isso está demonstrado em teste.
2. Exatidão de URL e de texto gera alertas para variações legítimas (R09), a medir no D08.
3. O código de comunicado é consulta, não autenticação.
4. PDF: correspondência de bytes, sem análise de conteúdo nem de malware.
5. A UI atual não foi validada em navegador depois de `e35d10c`. A renderização do resultado foi testada sem navegador (`react-dom/server`).
6. Bundle de cerca de 745 KB, dominado pelo Zod (R10); carregamento não medido.
7. Acessibilidade sem auditoria WCAG nem teste com pessoas.

## 10. Próximo passo (EP-02, aguarda autorização)

Fábrica do selo no laboratório:
- catálogo L1–L6 congelado antes das correções;
- baseline separada e não publicada;
- editor e aprovador com `WriteAuthorization` EIP-712 e consumo atômico em SQLite;
- controles D06;
- regressões antes e depois.

**Decisão pendente:** a ferramenta de lint (R14).
