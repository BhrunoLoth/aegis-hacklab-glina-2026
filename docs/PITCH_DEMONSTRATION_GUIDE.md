# AEGIS: guia de demonstração e pitch

**Data:** 04/12/2026.

**Finalidade:**
- roteiro da demonstração do produto **real**;
- sequência de telas do vídeo de até 3 minutos;
- dados que podem ser ditos;
- links de evidência;
- limitações obrigatórias;
- checklist da submissão.

**Regra de ouro:** só dizer o que está medido e versionado. Nada sobre a avaliação da rules-v1.3, que ainda não foi feita.

## 1. Mensagem central (15 segundos)

> "Golpe financeiro não depende só de tecnologia: depende de convencer você a agir com pressa. O AEGIS confere, antes de você clicar, pagar ou assinar, quatro coisas diferentes: se veio mesmo da instituição, se o registro é válido e atual, se há sinais de manipulação e o que a assinatura autorizaria de verdade. Nenhuma delas compensa a outra."

**Fechamento institucional (opcional, 5 segundos):** "AEGIS: Autenticidade, Evidência, Governança, Integridade e Segurança. Cinco princípios. Quatro dimensões. Um propósito: proteger o investidor."

Cuidado ao apresentar: os cinco princípios são valores da marca, não as dimensões da análise. As dimensões continuam sendo quatro.

**Gravar a partir da demo pública:** https://aegis-hacklab-glina-2026.pages.dev. Para o caso do bônus, abrir o link direto numa aba nova: `/#/?caso=bonus`. Se abrir a Ajuda durante a gravação, feche-a antes de trocar de tela (achado M-01).

## 2. Roteiro do vídeo (até 3 minutos)

| Tempo | Tela (produto real) | O que mostrar | Fala sugerida |
|---|---|---|---|
| 0:00–0:15 | Início (Investor Shield, tema escuro, com a recepção "Investir não precisa ser complicado. Proteger-se também não.") | "Confira antes de agir", faixa de cenário fictício, estado "Verificação local · rede só sob demanda" | Problema e promessa, sem exagero |
| 0:15–0:50 | "Quero aprender a me proteger" (experiência guiada) ou caso do bônus (`#/?caso=bonus`) | "Não assine esta solicitação", risco principal em linguagem simples, diagrama Sua carteira → Permite gastar TODO o seu aBRL → Endereço não registrado, contradição | "Uma mensagem promete bônus e pede uma assinatura. O AEGIS decodifica neste dispositivo: não é transferência agora, é permissão ilimitada para o futuro" |
| 0:50–1:10 | Seletor das quatro dimensões (teclado ← →) | Procedência: contrato registrado. Validade. Engenharia social com o trecho "Assine" destacado. Autorização: Perigo | "Um contrato legítimo não torna segura qualquer assinatura. Os sinais destacados são os que as regras de fato encontraram" |
| 1:10–1:30 | Atualidade do registro → "Consultar atualidade na rede" | Consulta ao contrato publicado na Sepolia. O veredito, a dimensão 2, a ficha e o cabeçalho passam a mostrar "Versão corrente observada" | "A assinatura prova a origem; a atualidade se observa no contrato público. A consulta é opcional, só por clique, e não envia a sua mensagem" |
| 1:30–1:50 | Biblioteca na coluna esquerda: "Mensagem adulterada com código verdadeiro" | Comparação palavra por palavra com o texto oficial | "Código verdadeiro, texto alterado: não reconhecido, com a diferença destacada" |
| 1:50–2:20 | Anatomia de uma fraude (etapas 4, 8 e 9) | Barra de progresso, legenda "calculado nesta sessão × evidência registrada", revogação assinada, A/B/C | "Você executa a criptografia: a revogação atinge só a carteira comprometida; a imitadora continua não reconhecida" |
| 2:20–2:45 | Trust Explorer: Execução EVM, Sepolia, Limitações | 16/16 casos EVM iguais ao modelo; transações e atestação na Sepolia; limitações declaradas | "Cada número vem de evidência versionada. E dizemos o que ainda não foi medido" |
| 2:45–3:00 | Volta ao início | Tagline e conceito institucional | "Confira antes de agir. Cinco princípios, quatro dimensões, um propósito: proteger o investidor." |

**Dicas de gravação:**
- 1280×720 ou 1920×1080;
- tema escuro, com um corte no claro para mostrar que os dois existem;
- não mostrar terminal, chaves, carteira real nem dados pessoais.

## 3. Dados comprovados que podem ser usados

| Dado | Valor | Fonte |
|---|---|---|
| Avaliação científica (rules-v1.0, 40 casos sintéticos reservados, execução única) | Golpes com alerta 14/18 (77,8%; IC 95% 54,8–91,0). **Nenhum golpe classificado como OK (0/18)**. Alertas inadequados em legítimos 3/14 (21,4%) | `evidence/ep03/eval-run.json`; `docs/EP03_EVALUATION_REPORT.md` |
| Revocação de sinais de engenharia social (v1.0) | 12/30 (40,0%), apresentada como **limitação** | idem |
| Laboratório próprio antes/depois | 18/18 verificações (somente 127.0.0.1) | `evidence/ep02/before-after.json` |
| Testes de mutação dos controles | 57/57 mutantes detectados | `evidence/ep01/mutation.json` |
| Suíte automatizada | Total registrado em `evidence/release-candidate/unit-tests.json`. Ver `docs/RELEASE_GATE_REPORT.md` §2 | idem |
| Execução EVM local (token de referência próprio) | 16/16 casos com efeito observado igual ao modelo semântico | `evidence/ep04-evm/observations.json` |
| Sepolia (rede de teste) | AegisTrustRegistry `0xaa58feb4308c0939cd6a2a4a9cd8fc43ed2fbf4f`, registro v5 ancorado. Atestação somente leitura 10/10 aprovada. Versão corrente observada em bloco finalizado | `evidence/sepolia/deployment.json`, `attestation.json`, `live-ui-freshness.json` |
| Navegador real | Ver `docs/RELEASE_GATE_REPORT.md` §2 (desktop e mobile, 320–1920 px, dois temas) | `evidence/browser/homolog.json` |
| Contraste medido | Texto principal e secundário ≥ 4,5:1 nos seletores testados, nos dois temas | `apps/web/e2e/journeys.spec.ts` |

**Não dizer:**
- "seguro", "invulnerável" ou "100% offline";
- "aprovado pela CVM";
- "conforme WCAG";
- qualquer métrica da rules-v1.3;
- "validado com usuários" sem a ressalva "rodada qualitativa com seis pessoas"; nunca dizer "adotado" nem "em uso";
- "tempo de decisão de 10 s medido".

## 4. Limitações que devem ser declaradas (no vídeo ou na página)

1. As rules-v1.1 a v1.3 não têm avaliação independente. As métricas publicadas são da rules-v1.0. O requisito D11 do desafio está atendido com ressalva (taxa de falsos positivos só na v1.0); a campanha v13 é validação científica adicional voluntária, pendente.
2. Os sinais de engenharia social são indícios, não prova de fraude. A ausência de sinais não prova segurança.
3. A EVM registrada vale para o token de referência próprio, em rede simulada local. Não vale para contratos arbitrários.
4. A Sepolia é rede de teste, com ativos fictícios. A consulta de atualidade usa um único provedor (PublicNode).
5. Houve só uma rodada qualitativa com seis pessoas; compreensão e tempo de decisão não foram medidos formalmente (`docs/AEGIS_HUMAN_VALIDATION_REPORT.md`).
6. Empresa, carteiras, tokens, comunicados e documentos são fictícios.

## 5. Links de evidência (no repositório público, depois de autorizado)

- `docs/matriz-requisitos.md`: matriz D01–D14.
- `docs/EP03_EVALUATION_REPORT.md`: avaliação científica v1.0.
- `docs/EP04_EVM_EXECUTION_REPORT.md` e `evidence/ep04-evm/`.
- `docs/SEPOLIA_DEPLOYMENT_READINESS.md` e `evidence/sepolia/`.
- `docs/BROWSER_HOMOLOGATION_REPORT.md` e `evidence/browser/`, `evidence/final-polish/screenshots/`.
- `docs/AI_DISCLOSURE.md`, `docs/licencas-categorias.md`, `docs/sbom/`.
- `docs/RELEASE_GATE_REPORT.md`.

## 6. Checklist dos campos da submissão (edital 9.2 e 9.2-A)

| Campo | Situação | Ação |
|---|---|---|
| (i) Nome | 👤 | Confirmar "AEGIS: Human-Centered Financial Cybersecurity" |
| (ii) Resumo | Rascunho abaixo | Revisar |
| (iii) Vídeo ≤ 3 min (link público, não privado) | 👤 | Gravar com o roteiro §2. Testar o link em aba anônima |
| (iv) Repositório público | 👤 Autorização | Publicar a cópia de `.tools/release/repo` como repositório **novo** (nunca o privado) |
| (v) Demo sem login | 👤 Autorização | Hospedar `.tools/release/site` com os cabeçalhos de `_headers` |
| (vi) Documentação técnica | Pronta | README, `docs/`; colar a lista de ferramentas de desenvolvimento com licenças (`docs/RELEASE_GATE_REPORT.md` §3.3) |
| (vii) Declaração de IA | Pronta, com pendência de termos | `docs/AI_DISCLOSURE.md` |
| 9.2-A (c) Links públicos até 07/12 | 👤 | Conferir em aba anônima e registrar |
| 9.2-A (f) Selo "Projeto enviado" | 👤 | Capturar a tela do selo |

**Rascunho de resumo (revisar):**

> AEGIS é um verificador preventivo para investidores. Antes de clicar, pagar ou assinar, a pessoa cola um link, carteira, código, mensagem, PDF ou transação, e o AEGIS confere tudo no próprio dispositivo contra o registro assinado da instituição. Ele explica o resultado em quatro dimensões independentes: procedência, validade e atualidade, sinais de engenharia social e o que uma assinatura autorizaria. A atualidade do registro pode ser observada, sob demanda, num contrato publicado na Sepolia. O projeto inclui um laboratório próprio com falhas corrigidas e testes, a execução EVM local de um token de referência, resposta a incidente e uma avaliação científica com limitações declaradas. Todos os dados são fictícios.
