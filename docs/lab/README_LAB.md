# Laboratório Breach-to-Shield — reprodução local

⚠ **Somente local e isolado** (edital 4.5): o laboratório escuta apenas em 127.0.0.1, usa diretórios temporários e dados fictícios. **Nunca** testar sistemas externos. A variante `baseline` é deliberadamente vulnerável: não publicar, não expor e não executar em CI pública.

## Arquitetura

| Componente | Local | Papel |
|---|---|---|
| Aplicação | `apps/lab/src/app.ts` (Express + `node:sqlite`) | Login, painel, documentos fictícios, rascunhos do registro, aprovação, auditoria |
| Variantes | `apps/lab/src/baseline/` × `apps/lab/src/fixed/` | Pontos de variação L1–L6 (`types.ts: VariantHandlers`) |
| Núcleo | `packages/core/src/authz/` | WriteAuthorization EIP-712 (AEGIS-LabWrite), digest, resumo de aprovação, aplicação do rascunho |
| Aprovador e emissor | `tools/issuer/seal-factory.ts` | Fora do laboratório: recalculam o digest, assinam e verificam de forma independente |
| Painel | `apps/lab/public/` | HTML/JS estático, conteúdo dinâmico só via `textContent` |

## Comandos

```
npm ci
npm test                      # inclui as regressões da versão CORRIGIDA (seguras para CI)
npm run test:lab-local        # ⚠ executa baseline e corrigido no mesmo cenário; grava evidence/ep02/before-after.json
npm run mutation              # mutação de controles (verificador + WriteAuthorization)
```

Execução manual (opcional):

```
# PowerShell
$env:AEGIS_LAB_SECRET = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run lab                   # corrigido em http://127.0.0.1:4310 (senhas fictícias exibidas no terminal)
```

Baseline (vulnerável, só local): `AEGIS_LAB_VARIANT=baseline` + `AEGIS_LAB_ALLOW_BASELINE=sim`.

## Evidências

- `evidence/ep02/before-after.json`: por classe, a falha reproduzida na baseline e a rejeição na versão corrigida, com o fluxo legítimo preservado.
- `evidence/ep01/mutation.json`: os controles que, desligados, fazem os testes falharem.

## Limites

- O catálogo L1–L6 é escolhido e **não** prova a ausência de outras vulnerabilidades.
- A concorrência testada é a de requisições HTTP simultâneas num único processo Node com SQLite (escritas serializadas pelo banco). Não houve teste com múltiplos processos.
- O limite de requisições é por processo e em memória, e **não** é proteção contra DDoS.
- Duas contas de teste do mesmo desenvolvedor demonstram separação técnica de papéis, não independência organizacional.
- Não há proteção alegada contra comprometimento das chaves, do emissor, do verificador ou do host.
- Nos testes, o custo do scrypt é reduzido (N=2^12) por velocidade; o padrão de execução é N=2^17 (testado separadamente).
