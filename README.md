# AEGIS: Human-Centered Financial Cybersecurity

HackLab Glina 2026 · Desafio D10 ("Não caia no golpe nem deixe invadir") · Equipe Valhalla Over Digital.

O AEGIS é um verificador preventivo para investidores. Antes de clicar, pagar ou assinar, a pessoa cola um link, uma carteira, um código, uma mensagem, um PDF ou uma transação. O AEGIS confere tudo **no próprio navegador**, contra o registro assinado da instituição, e explica o resultado em quatro dimensões independentes:
- procedência;
- validade e atualidade;
- sinais de engenharia social;
- o que uma assinatura autorizaria.

Nenhuma dimensão compensa a outra.

> **Dados fictícios.** Empresa, carteiras, tokens, comunicados e documentos são fictícios. A Sepolia é uma rede de teste e seus ativos não têm valor.
>
> **Licença.** Código próprio com todos os direitos reservados (UNLICENSED). O repositório é público para avaliação, e os componentes de terceiros mantêm suas licenças permissivas. Ver [`LICENSE.md`](LICENSE.md).

## Identidade institucional

**AEGIS** remete à égide, o escudo de proteção. A sigla expressa os **cinco princípios institucionais** da marca:

| Letra | Princípio |
|---|---|
| **A** | Authenticity (Autenticidade) |
| **E** | Evidence (Evidência) |
| **G** | Governance (Governança) |
| **I** | Integrity (Integridade) |
| **S** | Security (Segurança) |

- **Posicionamento:** Human-Centered Financial Cybersecurity.
- **Manifesto:** A confiança não se presume. Se comprova.
- **Slogan:** Confira antes de agir.
- **Conceito:** Cinco princípios. Quatro dimensões. Um propósito: proteger o investidor.

Os cinco princípios são valores da marca. **Não** são dimensões operacionais do núcleo. A análise continua usando as quatro dimensões independentes: procedência, validade e atualidade, sinais de engenharia social e autorização financeira.

## O que há aqui

| Caminho | Conteúdo |
|---|---|
| `packages/core` | Núcleo TypeScript: registro assinado (EIP-712), verificação, Transaction Guard (ERC-20), sinais de engenharia social (rules-v1.3, congeladas) |
| `apps/web` | Demo estática (React): Investor Shield, Anatomia de uma fraude, Trust Explorer, recepção opcional e experiência guiada |
| `apps/lab` | Laboratório próprio antes/depois, somente 127.0.0.1 (a versão vulnerável não é publicada) |
| `contracts/` | Contratos próprios AegisTrustRegistry e AegisReferenceToken (Solidity), com execução EVM local e publicação na Sepolia |
| `tools/` | Emissão do registro, coletores de evidência, export público, avaliação científica |
| `datasets/` | Conjunto sintético de desenvolvimento (público) |
| `evidence/` | Evidências versionadas e sanitizadas: testes, laboratório, EVM, Sepolia, navegador, capturas |
| `docs/` | Matriz D01–D14, relatórios, decisões (ADRs), riscos, licenças, SBOM, declaração de IA |

## Reproduzir (Node 24.16+, npm 11)

```
npm ci
npm run lint && npm run typecheck && npm test
npm run mutation
npm run build
npm run preview:web          # demo em http://127.0.0.1:4321
node tools/e2e/run.ts test   # testes de navegador (Chromium local do Playwright)
```

## Onde estão as evidências

| Tema | Onde |
|---|---|
| Requisitos e status | `docs/matriz-requisitos.md` |
| Liberação | `docs/FINAL_RELEASE_REPORT.md` e `docs/RELEASE_GATE_REPORT.md` |
| Avaliação científica (rules-v1.0) | `docs/EP03_EVALUATION_REPORT.md` |
| EVM local | `docs/EP04_EVM_EXECUTION_REPORT.md` |
| Sepolia | `evidence/sepolia/` |
| Declaração de IA | `docs/AI_DISCLOSURE.md` |
| Licenças | `LICENSE.md`, `docs/licencas-categorias.md`, `docs/sbom/` |

## Validação com pessoas (qualitativa, inicial)

> **Validação com pessoas (qualitativa, inicial).** Seis pessoas externas ao desenvolvimento participaram. Cinco, uma com familiaridade com investimentos, usaram a versão pública do Verificador em celulares e computadores. Segundo o relato colhido pelo participante, todas acharam a interface fluida e clara, preencheram os campos sem dificuldade, entenderam os resultados e disseram que teriam interesse em usar a ferramenta. Cinco gravações de tela mostram oito verificações concluídas, todas com o resultado esperado, entre elas a autorização ilimitada para endereço não registrado com a recomendação "Não assine esta solicitação". Uma sexta pessoa foi gravada em computador: medida quadro a quadro, a verificação levou de 1,4 a 3,6 segundos do conteúdo colado ao veredito, abaixo da meta de 10 segundos; o processamento do AEGIS ficou em cerca de 0,2 segundo. É uma amostra pequena e de conveniência, sem questionário padronizado, e o tempo de decisão da pessoa não foi medido. Não substitui a avaliação científica das regras.
>
> Relatório: `docs/AEGIS_HUMAN_VALIDATION_REPORT.md`. As gravações não são publicadas (contêm dados pessoais); o manifesto SHA-256 está em `evidence/human-validation/MANIFEST.sha256`.

## Limitações declaradas

- **D11 (heurísticas antiphishing):** requisito do desafio atendido, com ressalva. Há 68 testes específicos das heurísticas, controles negativos, regressão DEV e mutação (57/57) na rules-v1.3. A taxa de falsos positivos foi medida **exclusivamente na rules-v1.0**; a rules-v1.3 não tem taxa de falsos positivos cientificamente medida. A campanha independente v13 (120 casos, dois revisores humanos, adjudicação) é validação científica adicional e voluntária, definida pelo projeto, e continua pendente.
- As rules-v1.1 a v1.3 não têm avaliação independente; as métricas publicadas são da rules-v1.0.
- Sinais heurísticos não são prova de fraude.
- A EVM registrada vale só para o token de referência.
- A consulta à Sepolia usa um único provedor.
- Houve só uma rodada qualitativa com seis pessoas; compreensão e tempo de decisão não foram medidos formalmente.

Testes de segurança são feitos apenas no laboratório local próprio. Nenhuma chave real, frase de recuperação ou ativo real é usado.
