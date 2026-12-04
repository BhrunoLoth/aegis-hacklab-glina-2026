# Conformidade para a publicação pública

- **Data:** 03/12/2026, noite (BRT).
- **Situação:** cópia pública **preparada e conferida localmente** em `.tools/public-export/`. **Nada foi publicado.** Push, repositório público e hospedagem da demo dependem de autorização operacional.
- **Evidência:** `evidence/public-export/check.json`, gerada por `tools/export/verify-export.ts`.

## 1. O que entra

- Código corrigido: núcleo, web, laboratório corrigido, contratos próprios e scripts.
- Aplicação funcional: o build reproduzível com `npm ci && npm run build` gera `apps/web/dist`, uma demo estática, sem login nem instalação, que funciona offline.
- Documentação: relatórios, ADRs, protocolos e matriz.
- Testes permitidos: unitários, de navegador e de contrato, todos locais.
- Evidências sanitizadas: antes/depois do laboratório, execução EVM, registro local, navegador, desempenho e capturas.
- Instruções de reprodução no README, nos relatórios e no `npm run homolog:ep04`.
- Manifestos de congelamento (v1.0–v1.3), manifesto do executor v13 e SBOMs.
- Licenças de terceiros: `*.LEGAL.txt` gerados no build, SBOM e `docs/licencas*.md`.
- Declaração de IA (`docs/AI_DISCLOSURE.md`).

## 2. O que não entra (conferido automaticamente)

| Exclusão | Verificação |
|---|---|
| Baseline vulnerável (`apps/lab/src/baseline/`) e a suíte que a executa (`apps/lab/test-local/`) | Prefixos excluídos e teste `public-export.test.ts` (nenhum import estático da baseline) |
| Histórico Git | A cópia não tem `.git`. Publicar exige um repositório novo a partir dela, **nunca** um push do repositório privado |
| Chaves privadas e segredos | Sem `.key`, `.pem` ou `.env`; varredura de padrões de segredo e caminhos pessoais. As chaves ficam em `~/.aegis-d10-keys`, fora do projeto |
| Dados pessoais | Varredura de caminhos de usuário. Os dados de demonstração são fictícios |
| Dataset reservado | Nenhum ZIP nem conjunto `eval`. Só o conjunto DEV público. A avaliação v1.0 publica apenas identificadores e saídas |
| Arquivos temporários | Sem `test-results/`, `.tools/` nem sondas de teste |
| Dependências instaladas | Sem `node_modules` |
| Componentes copyleft incorporados | Sem binários (`.exe`, `.dll`, `.node`, `.wasm`), compilador (`soljson`), Chromium ou cache do Hardhat. O bundle web só contém pacotes permissivos (categoria A) |
| Documentação interna | `docs/internal/` excluída (registro sanitizado da resposta da organização) |

## 3. Pendências antes de publicar

1. **Autorização operacional** para criar o repositório público e hospedar a demo. A hospedagem deve servir os arquivos com compressão e CSP equivalente (ver `PERFORMANCE_REPORT.md`).
2. **Revisão humana final** da cópia, que a conferência automática não substitui.
3. **Termos das ferramentas de IA** (item 9.4), pelo participante.
4. **Atualidade ao vivo na demo:** se a publicação na Sepolia e a mudança mínima de CSP forem aprovadas, ligar a verificação de atualidade antes de publicar. Caso contrário, a demo continua com "Atualidade não confirmada (cenário local)".
5. **Repositório privado:** continua com todo o histórico e os checkpoints (`rules-v1.x-frozen`, `pre-ep04`, `eval-v13-executor-frozen`).
