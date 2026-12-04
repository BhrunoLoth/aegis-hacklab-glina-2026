# Isolamento do laboratório (EP-00)

Base: Master Specification v3.2, §7, e edital item 4.5 (laboratório próprio isolado; proibido testar qualquer outro sistema).

Controles já presentes na fundação:

- `apps/lab` só aceita bind em `127.0.0.1` ou `::1`; outros hosts são recusados (`apps/lab/test/server.test.ts`, invariante I10 preliminar).
- Dados do lab (`*.sqlite`, `lab-data/`, `apps/lab/var/`, `tmp/`) são ignorados pelo git.
- O build web falha se incluir código de `apps/lab`, `tools/` ou `contracts/` (`apps/web/build.ts`).
- A CI preparada roda apenas suítes do core e da variante corrigida.

Ainda não implementado (etapas futuras):

- Baseline vulnerável: **não implementada na EP-00**. No EP-02 ficará em diretório separado, com histórico local privado, nunca servida na internet e nunca executada em CI externa.
- Catálogo L1–L6 deve ser registrado e congelado antes das correções.
- Diretórios temporários por execução de teste, limite de requisições, logs com allowlist.
