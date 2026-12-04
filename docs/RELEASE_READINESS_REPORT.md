# Prontidão técnica e de publicação (versão candidata)

- **Data:** 04/12/2026, manhã (BRT).
- **Versão candidata:** gerada do commit privado `420ebc7` (evidências) e posteriores; nenhuma alteração funcional depois disso.
- **Nada foi publicado:** sem push, sem repositório remoto e sem hospedagem.

## 1. Checkpoint de partida e o que mudou desde então

| Resultado anterior (checkpoint `9892382`, aprovado) | Resultado executado nesta versão candidata |
|---|---|
| Suíte 369/369 | **427/427** (`evidence/release-candidate/unit-tests.json`; log TAP completo em `evidence/release-candidate/logs/suite.tap`) |
| Mutação 57/57 | **57/57**, executada de novo |
| DEV 20/20 | **20/20**, executado de novo |
| Navegador 63 aprovados, 7 pulados | **63 aprovados, 0 reprovados, 7 pulados** por desenho, com **40 capturas novas** (`evidence/browser/`) |
| Lint e tipos | **0 erros** (web, núcleo, tools e contratos) |
| EVM 16/16 e registro 18/18 | Inalterados nesta etapa (sem mudança nos contratos); evidências de 03/12 preservadas |

**A validação desta etapa pegou um erro real.** O componente novo de consulta em rede importava `viem` direto na interface, violando a fronteira §4. A suíte reprovou e a correção moveu o cliente HTTP para o núcleo (`httpRegistryRpc`).

## 2. Entregas desta etapa

| Frente | Situação | Onde |
|---|---|---|
| Resposta da organização | Transcrição sanitizada no registro interno (não é documento oficial assinado); ADR-0003 e R41 | `docs/internal/`, `docs/decisoes/ADR-0003…` |
| Integração científica v13 | Já concluída na etapa anterior. O zip reenviado é **idêntico** (sha256 `759231db…`). A geração continua **bloqueada** aguardando a decisão do registro de referência | `docs/AEGIS_V13_GENERATION_READINESS.md` |
| Sepolia | Provedores conferidos, carteira com saldo, script seguro e auditoria de replay. **Transmissão por sua conta** | `docs/SEPOLIA_DEPLOYMENT_READINESS.md` §9 |
| CSP e privacidade | `connect-src` gerado da configuração. Hoje está **inalterado**, porque a consulta está desativada até haver contrato publicado | `apps/web/src/csp.ts`, `network-config.json` |
| Conformidade de IA e licenças | Revisão técnica, sem parecer jurídico | `docs/AI_LICENSING_COMPLIANCE_REVIEW.md` |
| Versão candidata | Repositório novo local e site estático | `.tools/release/` (fora do git); `evidence/release/candidate.json` |

## 3. Versão candidata: conferências

| Verificação | Resultado |
|---|---|
| Repositório público **novo**, sem histórico privado | 1 commit local, **sem remoto** |
| Baseline vulnerável | Ausente (publicá-la é opcional pela transcrição; mantida privada) |
| Chaves, segredos, `.env`, binários, dependências instaladas, artefatos de compilação | Ausentes |
| Conjuntos reservados, pacote científico privado, documentação interna | Ausentes (`docs/v13/` e `docs/internal/` excluídos) |
| Licenças e SBOM | `*.LEGAL.txt` no site; SBOM do workspace e dos contratos; `docs/licencas*.md` |
| Declaração de IA | Presente e atualizada |
| Cabeçalhos HTTP | `_headers` e `headers.json` com: CSP (a do build mais `frame-ancestors 'none'` e `upgrade-insecure-requests`), `nosniff`, `no-referrer`, `X-Frame-Options DENY`, `Permissions-Policy` restritiva, COOP/CORP `same-origin` e HSTS |
| Compressão | Arquivos `.br` e `.gz` pré-gerados. Texto de 1.015,8 KiB vira 264,2 KiB em brotli e 307,1 KiB em gzip |
| Instruções de reprodução | README, relatórios e `npm run homolog:ep04` |
| Export conferido | 20/20 (`evidence/public-export/check.json`) |

## 4. O que depende de você

1. **Sepolia:**
   - aprovar o PublicNode (e ler os termos dele);
   - opcionalmente, um segundo provedor com chave própria, para consultas independentes;
   - rodar o comando literal de `SEPOLIA_DEPLOYMENT_READINESS.md` §9.3.

   Depois disso, eu ligo a consulta de atualidade na interface (configuração e CSP), com testes.
2. **Ambiente científico:** escolher A ou B para o registro sintético v13.
3. **Publicação:** autorizar o push do repositório candidato e a hospedagem do site. Conferir em aba anônima.
4. **Conformidade:**
   - origem dos SVGs de marca;
   - termos das ferramentas incorporadas;
   - redação do edital sobre a licença do código (hoje `UNLICENSED`);
   - lista de ferramentas de desenvolvimento com licenças nos detalhes do projeto.
5. **Direção visual:** enviar a referência do Gemini. O redesenho em três níveis só começa depois dela.
6. **Plataforma:** pitch (vídeo ou slides), submissão e conferência do formulário de check-in.

## 5. Matriz D01–D14

| Status | Entregas |
|---|---|
| CONCLUÍDO | D01, D03–D10, D12 |
| PARCIAL | D02 (demo pública pendente), D11 (sem avaliação independente da v1.3), **D14** (versão candidata pronta, publicação pendente) |
| PENDENTE | D13 (pronta para transmissão) |
