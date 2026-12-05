# Matriz de cobertura do D10 — rastreabilidade completa (Excellence, 03/12/2026)

**Fontes:**
- Edital nº 01/2026 v2: itens 4.5, 9.2-A, 9.3–9.6, 10.3, 13.1–13.8 e Anexos I–III. O texto foi extraído na EP-02; ver `docs/SUBMISSION_CHECKLIST.md`.
- Master Specification v3.2, §3 (D01–D14) e §§ citados.
- Enunciado e guia do D10 **fornecidos pelo participante**. O guia não pôde ser reverificado na internet (Master Spec §1). Por isso, a correspondência com os níveis usa a regra da própria especificação: **P0 = base funcional (Fácil/Médio)** e **P0 + P1 = alegação de nível avançado (Difícil)**.

**Regra:** um item só é CONCLUÍDO com evidência executada e versionada. Componente visual, proposta ou procedimento não executado não conta.

| ID | Fonte | Dor do usuário | Funcionalidade | Implementação | Evidência | Teste | Limitação | Lacuna | Ação | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| D01 | Spec §3; Anexo I | Leigo não sabe como conferir antes de agir | Protocolo do investidor, exemplos falsos, revisão de desenho, Anatomia guiada | `docs/PROTOCOLO_INVESTIDOR.md`, `apps/web/src/anatomy.tsx` | `evidence/ep03/protocol-examples.json` | `demo-flows.test.ts`, `web-xss.test.ts` | Sem teste com usuários; meta de ~10 s não medida | Teste com pessoas | Roteiro manual do participante | CONCLUÍDO (fictício) |
| D02 | Spec §3; Anexo I "isto é oficial?" | Link, código ou carteira falsos parecendo oficiais | Verificador de link, código, mensagem e carteira por rede contra registro assinado | `packages/core/src/trust/*` | `evidence/ep01/unit-tests.json`, `mutation.json` | `core/test/trust/*`, mutação 31/31 | Cenário local; demo publicada pendente | Demo pública sem login (9.2-A) | Publicar com autorização | PARCIAL |
| D03 | Spec §3 | PDF adulterado | SHA-256 local, sem upload | `verify(document)` | `evidence/ep01/*` | `pdf-examples.test.ts` | Bytes iguais ≠ conteúdo seguro | — | — | CONCLUÍDO |
| D04 | Spec §3; Anexo I "decodificador em português" | Assinar sem saber o que autoriza | Transaction Guard ERC-20 + efeito visual (de quem → o quê → para quem → quando) | `core/src/tx/*`, `apps/web/src/tx-effect.tsx` | `evidence/ep031/*`, `ep03/eval-run.json` | `tx.test.ts`, `hardening-v11.test.ts`, `sandbox.test.ts` | Estático, só ERC-20 conhecido | Simulação EVM (D10) | Depende de desbloqueio EVM | CONCLUÍDO |
| D05 | Edital 4.5; Anexo I "relatório de falhas" | Instituição vulnerável publica dados falsos | Laboratório próprio com 6 classes corrigidas | `apps/lab/*` | `evidence/ep02/before-after.json` | `test:lab-local` 9/9 | Só 127.0.0.1 | — | — | CONCLUÍDO |
| D06 | Anexo I "defesas de base" | Credenciais e sessões fracas | Validação, scrypt, sessões, segredo obrigatório, limitação de requisições | `apps/lab/src/*` | `evidence/ep01/unit-tests.json` | `controls.test.ts` | — | — | — | CONCLUÍDO |
| D07 | Spec §3 | Incidente sem resposta coordenada | Playbook de 30 min + exercício executado + Anatomia (etapas 6–10) | `docs/PLAYBOOK_INCIDENTE.md`, `tools/incident/*` | `evidence/ep03/incident-exercise.json` | `incident-exercise.test.ts`, `sandbox.test.ts` | Tempo humano não medido | — | — | CONCLUÍDO (fictício) |
| D08 | Spec §3 | "Funciona mesmo?" | Dataset congelado, avaliação única, métricas com IC | `tools/dataset/*` | `evidence/ep03/eval-run.json` | `run-eval.test.ts` | Sintético, mesma família de modelos | Conjunto independente | Decisão do participante | CONCLUÍDO (v1.0) |
| D09 | Spec §3 | Falhas escondidas | Todas as falhas do catálogo corrigidas com regressão | `apps/lab/src/fixed/*` | `evidence/ep02/before-after.json` | `apps/lab/test/fixed/*` | Escopo do catálogo | — | — | CONCLUÍDO |
| D10 | Spec §3, §91 | Ver saldo e permissão antes/depois | Simulação EVM descartável | — | — | — | Ferramentas EVM suspensas (licença) | **Tudo** | Autorização/licenciamento EVM | PENDENTE |
| D11 | Spec §3 | Phishing com pressão psicológica | Human Shield + síntese sem compensação (rules-v1.3) | `core/src/heuristics/*` | `evidence/ep033/*`, `ep03/eval-run.json` | `shield.test.ts`, `hardening-v11.test.ts`, `consistency-v12.test.ts`, `consistency-v13.test.ts` | v1.1–v1.3 sem avaliação independente; taxa de FP medida só na v1.0 | Campanha independente v13: validação científica adicional voluntária (não exigida pela organização) | Novo conjunto | CONCLUÍDO (requisito funcional, com ressalva; reclassificado 04/12 23h58) |
| D12 | Spec §3 | Ataque passa despercebido | Auditoria, alertas, carga controlada | `apps/lab/src/audit.ts`, `tools/lab/load-test.ts` | `evidence/d12/load-test.json` | `lab-load.test.ts`, `controls.test.ts` | Loopback, 1 máquina | — | — | CONCLUÍDO (loopback) |
| D13 | Spec §3 | Confirmar atualidade fora do servidor da empresa | Âncora em testnet | — | — | — | Testnet/ETH Sepolia pendente | **Tudo** | Autorização + carteira de teste | PENDENTE |
| D14 | Edital 9.2-A | Banca acessa e avalia | Demo, repositório, README, pitch, plataforma | Interface local pronta (`npm run preview:web`) | `evidence/frontend-p0/checks.json` | `web-xss.test.ts` | Sem publicação | Publicar, gravar o vídeo, enviar o formulário | Autorização de publicação | PENDENTE |

## Itens do edital (resumo)

| Item | Situação | Depende de |
|---|---|---|
| 4.5 laboratório próprio isolado | Atendido (loopback, dados fictícios) | — |
| 9.2-A repositório público, demo sem login, pitch, links | **Pendente** | Autorização de publicação/deploy |
| 9.4 termos das ferramentas de IA | **Pendente** (participante) | Revisão dos termos |
| 9.5 / 13.5 licenças permissivas | Atendido nas categorias A/B; EVM, Chromium e solc suspensos | Interpretação da organização |
| 10.3 desempate / Anexo III mínimos | Rastreado; nenhuma nota presumida | — |

## O que depende de resposta ou autorização

1. **Publicação** de repositório, demo e pitch (9.2-A).
2. **Licenciamento** das ferramentas EVM e do Chromium (D10, teste em navegador).
3. **Testnet**: carteira de teste e ETH Sepolia (D13).
4. **Termos de IA** (9.4).
5. **Novo conjunto de avaliação** independente (D11).
