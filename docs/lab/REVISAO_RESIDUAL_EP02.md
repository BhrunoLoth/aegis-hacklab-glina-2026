# Revisão defensiva residual da EP-02 (feita na EP-03)

Data: 03/12/2026. Escopo: os pontos pedidos pelo participante, sem reconstruir o laboratório. O catálogo L1–L6 continua congelado.

| Ponto | Constatação | Ação / evidência | Limite remanescente |
|---|---|---|---|
| Escape no painel, inclusive de conteúdo armazenado | O painel (`apps/lab/public/panel.js`) usa só `textContent`/`replaceChildren`. A API devolve JSON com `nosniff` e CSP `script-src 'self'`. O servidor nunca monta HTML com dados | Teste novo: rascunho com rótulo `<img onerror>` volta como dado JSON (`panel.test.ts`). Regras ESLint proíbem `innerHTML`/`outerHTML`/`document.write` | Sem teste em navegador (Chromium suspenso) |
| Separação de autoridades no mesmo usuário do SO | As chaves `registry-authority` e `write-approver` estão fora do projeto, com ACL só para o usuário, e o laboratório não as lê | Documentado | **Não há isolamento de privilégios entre as autoridades**: qualquer processo do mesmo usuário do Windows (inclusive o laboratório, se comprometido) consegue ler as duas chaves. A separação é lógica e criptográfica (chaves e domínios distintos, verificação independente), não de sistema operacional. Isolamento real exigiria usuários do SO distintos, HSM ou cofre, fora do escopo |
| Atomicidade e persistência do ledger do emissor | Antes era só em memória | `tools/issuer/ledger.ts`: SQLite com reserva por chave primária antes de assinar, confirmação depois e liberação em falha. Teste de reemissão após reinício (`seal-factory.test.ts`) | Um ledger por máquina; sem replicação |
| Reutilização de autorização após reinício | `consumed_auth` fica no SQLite do laboratório | Teste novo: reinício com o mesmo banco → reapresentação recusada (409). Trocar o segredo invalida as sessões anteriores (`restart.test.ts`) | Se o banco for apagado, a proteção do laboratório se perde; o ledger do emissor continua recusando |
| Informações sensíveis nos logs | A auditoria usa allowlist e sanitização; teste sem senhas, tokens nem assinaturas | Já coberto (`controls.test.ts`) | `npm run lab` imprime no **terminal** as senhas fictícias geradas na execução, por desenho (não vão para arquivo nem para a auditoria). Não usar em gravações de tela públicas |
| Chaves privadas em artefatos exportáveis | Chaves fora da árvore do projeto | `key-leak.test.ts` varre código, registro, `dist` e evidências; a exportação pública só copia arquivos versionados | — |
| Marcador da baseline × segredo real | `AEGIS-LAB-BASELINE-SEGREDO-FICTICIO-SEM-VALOR` é um **marcador sintético** que só existe na baseline local (excluída da exportação pública) e não protege nada real | Documentado aqui e no catálogo (L6) | O segredo operacional da versão corrigida (`AEGIS_LAB_SECRET`) nunca é versionado |
| R20 (leitura limitada de PDF) | Mantido | Teste estático preservado; **teste real em navegador continua pendente** (R04) | — |

**Achados novos:** nenhum além do limite de isolamento de privilégios acima, registrado como R21 em `docs/riscos.md`.
