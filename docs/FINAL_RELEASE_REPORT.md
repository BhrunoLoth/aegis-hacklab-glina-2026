# AEGIS: relatório final de liberação (Gold Master)

**Data:** 04/12/2026 (BRT).

**Equipe:** Valhalla Over Digital.

**Competição:** HackLab Glina 2026, D10.

**Decisão:** GO para publicação, dada pelo participante e pelo coordenador. A engenharia está encerrada. Não entraram funcionalidades novas depois do checkpoint visual aprovado.

## 1. Identidade da versão

| Item | Valor |
|---|---|
| Produto aprovado (refinamento visual final) | `7258e72ce6f132faf5afb2a1fe7952fe692fb306` |
| Gold Master | Tag `gold-master`, sobre o commit que contém este relatório. Depois do produto aprovado, só mudaram documentação (`docs/`, `README.md`, `LICENSE.md`), evidências e um teste de fronteira de licença |
| Congelamento científico | `eval-v13-executor-frozen-v3` → `e57583977e84a66a2124136b5af48bbb18f07c99`, intacto |
| Regras | rules-v1.3 (`rules-v1.3-frozen` → `0f77322`), intactas |
| Sepolia | AegisTrustRegistry `0xaa58feb4308c0939cd6a2a4a9cd8fc43ed2fbf4f`, registro v5. Nenhuma transação nova |

A versão candidata pública (repositório novo e site) e seus hashes ficam em `evidence/release/candidate.json` e na mensagem de entrega.

## 2. Verificações executadas no Gold Master

| Verificação | Resultado |
|---|---|
| Integridade do Git | Árvore limpa antes de cada etapa; tags históricas preservadas |
| Lint e typecheck | 0 erros |
| Suíte completa | **438/438** |
| Mutação | **57/57** |
| Regressão DEV | 20/20 |
| Build | ok |
| Navegador (desktop e mobile, dois temas, 320–1920 px) | **109 aprovados, 11 pulados por condição declarada.** Inclui a consulta **real** à Sepolia: versão corrente 5 observada no bloco finalizado 12.270.424, só com leituras públicas e nenhum dado da entrada enviado |
| Manifestos científicos | v1.0–v1.3, v13, v13-v2 (conferido contra a própria tag) e v13-v3 conferidos |
| Export público | 20/20 (`evidence/public-export/check.json`). Versão candidata 11/11 |
| Licenças e SBOM | Lockfile inalterado desde o SBOM. Terceiros só com licenças permissivas. `LICENSE.md` documenta o regime |
| Segredos, dados privados, baseline vulnerável, datasets reservados | Ausentes (verificação automatizada) |
| Cabeçalhos e CSP | `_headers` com CSP igual à do build mais `frame-ancestors 'none'`, nosniff, `no-referrer`, `DENY`, Permissions-Policy, COOP/CORP e HSTS |

## 3. Conformidade

- **Termos de IA:** o participante leu os seis documentos oficiais e as condições da promoção do Claude Cloud em 04/12/2026, com os planos Claude Pro, ChatGPT Plus e Google AI Pro. Não é parecer jurídico.
- **Marca:** SVGs criados pelo Claude Cloud, segundo declaração expressa do participante. O manifesto C2PA preservado é compatível com isso, mas não é certificação independente.
- **Licença:** a organização orientou manter o repositório público para avaliação e documentar a licença, o que é da equipe e o que é de terceiros. Por isso, o código próprio é **UNLICENSED** (`LICENSE.md`, ADR-0004), com os direitos da GLINA preservados. É um esclarecimento operacional, não uma alteração formal do edital.
- **Declaração de IA completa:** `docs/AI_DISCLOSURE.md`.

## 4. O que o produto entrega (comprovado)

- **Investor Shield:** verificador de link, carteira por rede, código ou mensagem, PDF (SHA-256) e transação ERC-20. Resultado em três níveis: decidir, entender e investigar. Usa recomendação contextual, como "Não assine esta solicitação", e mostra o impacto financeiro em linguagem simples. Tem o seletor das quatro dimensões.
- **Atualidade em rede:** consulta opcional, só por clique, ao contrato publicado na Sepolia. A resposta é sincronizada no veredito, na dimensão, na ficha e no cabeçalho. Se o registro estiver superado, um aviso dominante interrompe a ação.
- **Para iniciantes:**
  - recepção opcional com três caminhos;
  - experiência guiada em 3 etapas sobre o resultado real do núcleo;
  - glossário contextual de 11 termos.

  A experiência avançada fica preservada, e todos veem o mesmo resultado.
- **Anatomia de uma fraude:** 11 etapas executadas no navegador, com A/B/C, revogação, rollback e evidências rotuladas.
- **Trust Explorer:** 9 abas com evidências versionadas.
- **Laboratório próprio:** 18/18 verificações antes/depois.
- **EVM local:** 16/16 casos iguais ao modelo semântico.
- **Exercício de incidente:** concluído.
- **Avaliação científica:** **da rules-v1.0**. Golpes com alerta 14/18; nenhum golpe classificado como OK.

## 5. Limitações declaradas

- As rules-v1.1 a v1.3 não têm avaliação independente. A campanha oficial v13 está bloqueada até haver revisão humana independente; a exploratória existe só como proposta.
- Sinais heurísticos não são prova de fraude.
- A EVM registrada vale só para o token de referência.
- A Sepolia é rede de teste, consultada por um único provedor RPC.
- Não houve teste com usuários. A meta de 10 segundos não foi medida.

## 6. Publicação

- **GitHub:** repositório público **novo** `aegis-hacklab-glina-2026`, criado só a partir de `.tools/release/repo` (sem histórico privado), com autorização expressa do participante. O endereço e o acesso anônimo conferido estão na mensagem de entrega.
- **Cloudflare Pages:** o participante faz o upload manual (Direct Upload) do **conteúdo** de `.tools/release/site` no projeto `aegis-hacklab-glina-2026`. Endereço previsto: `https://aegis-hacklab-glina-2026.pages.dev`.
- **Depois do deploy:** homologação externa conforme `docs/RELEASE_GATE_REPORT.md` §7.

A submissão oficial só será considerada concluída depois da confirmação do participante.
