# Relatório final de liberação (release gate)

**Data:** 04/12/2026 (BRT). Atualizado no mandato "Final Scientific Freeze & Release Authorization Gate".

**Natureza:** conferência técnica preparatória. **Não é parecer jurídico.**

**Versão candidata:**
- repositório público novo em `.tools/release/repo`, com 1 commit gerado do commit privado registrado em `evidence/release/candidate.json`;
- site estático em `.tools/release/site`.

As identidades exatas (commit privado, árvore do repositório público e hash do site) ficam em `evidence/release/candidate.json` e na mensagem de entrega. Elas mudam a cada regeneração.

**Situação:** a versão final e o estado da publicação estão em `docs/FINAL_RELEASE_REPORT.md`.

## 1. Bloqueios reais de conformidade

**Nenhum** (atualizado em 04/12/2026, Gold Master).

- **Termos das ferramentas de IA:** o participante confirmou ter lido os seis documentos oficiais e as condições da promoção do Claude Cloud. Não identificou restrições adicionais relevantes. Isso é declaração do participante, não parecer jurídico.
- **Licença do código próprio:** a organização orientou manter o repositório público para avaliação e documentar a licença, a autoria e os componentes de terceiros. Fica UNLICENSED, documentada em `LICENSE.md` (ADR-0004). É um esclarecimento operacional, não uma alteração formal do edital.
- **Publicação:** o GitHub foi autorizado pelo participante. A demo será publicada por ele, por upload manual no Cloudflare Pages.

## 2. Validação executada nesta versão

| Verificação | Resultado obtido |
|---|---|
| Lint (ESLint) | 0 erros |
| Typecheck (core, lab, web, tools) | 0 erros |
| Suíte completa (`npm test`) | **438/438** aprovados, 0 falhas. Log TAP em `evidence/release-candidate/logs/suite.tap` |
| Mutação | **57/57** mutantes detectados |
| Regressão DEV (rules-v1.3) | 20/20 |
| Integridade das versões congeladas | rules-v1.0 a v1.3 (`frozen-rules.test.ts`); `eval-v13-executor-frozen`, `-v2` (manifesto conferido contra a própria tag) e **`-v3`** (33/33 contra a tag, commit `e57583977e84a66a2124136b5af48bbb18f07c99`) |
| Build | ok |
| Navegador (Playwright + Chromium local, desktop e mobile) | **98 aprovados, 12 pulados por condição declarada.** Os pulados são as matrizes só no desktop e a consulta ao vivo, que só roda com `AEGIS_LIVE_RPC=1`. A consulta ao vivo foi aprovada na rodada anterior desta mesma data: bloco 12.269.825 |
| Testes funcionais novos | `VERSAO_SUPERADA` com RPC artificial: o aviso dominante interrompe a ação e o resultado local fica só como histórico. A resposta tardia da rede, depois de mudar a entrada, é descartada |
| Evidências versionadas: schema e sanitização | aprovadas (coletor da versão candidata) |
| Export público sanitizado | **20/20** (`evidence/public-export/check.json`). Versão candidata 11/11 |
| Licenças diretas e transitivas | `package-lock.json` sem alteração desde a geração do SBOM (`b478b8e`). Workspace: MIT 186, Apache-2.0 16, ISC 9, BSD-2 6, BSD-3 2, BlueOak 2 |
| SBOM | `docs/sbom/sbom-workspace.cdx.json` e `sbom-contracts.cdx.json`, válidos para o lockfile atual |
| Declaração de IA | completa e por tipo de contribuição (`docs/AI_DISCLOSURE.md`) |
| Segredos e dados privados | ausentes no repositório e no site candidatos (verificação automatizada). Bytes científicos em custódia privada |

## 3. Conformidade

| Tema | Situação |
|---|---|
| Licença do código próprio | `UNLICENSED`, conforme orientação da organização (04/12/2026), documentada em `LICENSE.md` e na ADR-0004. Nenhuma licença aberta aplicada. Direitos da GLINA preservados |
| Componentes distribuídos | Só permissivos (categoria A). Avisos `*.LEGAL.txt` presentes no site |
| Ferramentas de desenvolvimento | Lista com licenças em `docs/SUBMISSION_PLATFORM_TEXTS.md`. Nenhuma é distribuída |
| Ativos visuais | Origem **declarada pelo participante**: Claude Cloud. O manifesto C2PA preservado é compatível com isso, mas **não** é certificação independente (R49) |
| Direção visual do Gemini | Declarada como referência visual incorporada. Nenhum código copiado |
| Termos das ferramentas de IA | Conferência técnica registrada e leitura confirmada pelo participante (04/12/2026), inclusive dos créditos promocionais do Claude Cloud. Não é parecer jurídico |

## 4. Segurança da entrega

| Item | Conferência |
|---|---|
| Baseline vulnerável | excluída (`apps/lab/src/baseline/`, `apps/lab/test-local/`) |
| Histórico privado | repositório candidato novo, com 1 commit e sem remoto |
| Datasets reservados e materiais internos | ausentes; `docs/v13` e `docs/internal` excluídos. Bytes do ambiente de referência só fora do repositório; no repositório entram apenas hashes |
| Chaves e segredos | ausentes; as chaves ficam em `~/.aegis-d10-keys`, fora do projeto |
| Cabeçalhos (`_headers`) | CSP, nosniff, `no-referrer`, `DENY`, Permissions-Policy, COOP/CORP e HSTS. Formato compatível com Cloudflare Pages |
| CSP | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://ethereum-sepolia-rpc.publicnode.com; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests` |

## 5. Pendências que não impedem a entrega

- Segundo provedor RPC independente (R46).
- Teste com usuários; tempo de decisão não medido.
- Campanha científica oficial v13: bloqueada até haver revisão humana independente. A campanha exploratória está aprovada só como direção, sem implementação.
- Vídeo, pitch e submissão (`docs/PITCH_DEMONSTRATION_GUIDE.md`, `docs/SUBMISSION_PLATFORM_TEXTS.md`, `docs/SUBMISSION_CHECKLIST.md`).

## 6. Comandos de publicação

Ver `docs/PUBLICATION_RUNBOOK.md`. Resumo:
- GitHub: `gh repo create aegis-hacklab-glina-2026 --public --source . --remote origin --push`, executado **dentro** de `.tools/release/repo`;
- Cloudflare Pages: envio direto do conteúdo de `.tools/release/site` pelo painel, ou `npx wrangler@latest pages deploy .tools\release\site --project-name aegis-hacklab-glina-2026`.

**Não executados.**

## 7. Checklist de homologação externa (depois de publicar)

- [ ] Repositório acessível em aba anônima, sem login. Sem baseline, `docs/internal`, `docs/v13`, `.env` nem chaves.
- [ ] Demo `https://aegis-hacklab-glina-2026.pages.dev` abre sem login nem instalação.
- [ ] Cabeçalhos de resposta conferidos no DevTools: CSP igual à do build, `X-Frame-Options`, HSTS e os demais.
- [ ] Nenhuma requisição de terceiros antes de clicar em "Consultar atualidade na rede".
- [ ] Caso do bônus (`#/?caso=bonus`) mostra "Não assine esta solicitação".
- [ ] A consulta ao vivo mostra "Versão corrente observada" no veredito, na dimensão 2, na ficha e no cabeçalho.
- [ ] Anatomia (11 etapas) e Trust Explorer (9 abas) funcionam no celular e no desktop, nos dois temas.
- [ ] Links registrados com data e hora; selo "Projeto enviado" capturado.

## 8. Reprodução

```
npm ci
npm run lint && npm run typecheck && npm test
npm run mutation
npm run build
node tools/e2e/run.ts test
npm run preview:web
node tools/release/prepare-release.ts
```
