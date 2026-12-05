# Textos para os campos da plataforma (edital 9.2)

**Data:** 04/12/2026. São rascunhos para o participante revisar.

**Regras:**
- só usar dados medidos e versionados;
- as métricas científicas são da **rules-v1.0** e nunca são atribuídas à v1.3;
- não houve validação humana nem benchmark ampliado.

## (i) Nome

AEGIS: Human-Centered Financial Cybersecurity

### Identidade institucional (para resumo, slides e vídeo)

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

## (ii) Resumo (até cerca de 900 caracteres)

> AEGIS é um verificador preventivo para investidores. Antes de clicar, pagar ou assinar, a pessoa cola um link, carteira, código, mensagem, PDF ou transação, e o AEGIS confere tudo no próprio navegador contra o registro assinado da instituição. O resultado vem em quatro dimensões independentes: procedência, validade e atualidade, sinais de engenharia social e o que uma assinatura autorizaria. Nenhuma dimensão compensa a outra. A atualidade do registro pode ser observada, sob demanda, num contrato publicado na rede de teste Sepolia. O projeto inclui laboratório próprio com falhas corrigidas e testadas, execução EVM local de um token de referência, exercício de resposta a incidente e avaliação científica com limitações declaradas. Empresa, carteiras, tokens e comunicados são fictícios.

## Links públicos

- Demo: https://aegis-hacklab-glina-2026.pages.dev
- Caso do bônus: https://aegis-hacklab-glina-2026.pages.dev/#/?caso=bonus
- Repositório: https://github.com/BhrunoLoth/aegis-hacklab-glina-2026

## (vi) Detalhes técnicos

**Experiência para iniciantes e especialistas:**
- recepção opcional com três caminhos;
- experiência guiada em 3 etapas sobre um resultado real do núcleo;
- glossário contextual de 11 termos, acessível por teclado e toque.

Todos veem o mesmo resultado. Os detalhes técnicos continuam disponíveis sob demanda (decidir, entender, investigar).

**O que faz:**
- verifica links, carteiras por rede, códigos e mensagens, PDFs (SHA-256) e transações ERC-20, contra um registro assinado com EIP-712;
- explica o resultado em português, separando autenticidade, atualidade, manipulação e risco financeiro;
- mostra o que uma assinatura autorizaria (approve ≠ transferência), com evidência registrada de execução EVM local.

**Como testar:** abra a demo, sem login. Na primeira visita, uma recepção opcional oferece três caminhos: mensagem ou link, pedido de pagamento ou assinatura, ou uma experiência guiada de 3 etapas. Termos técnicos têm explicação ao toque. Para ir direto ao caso, use `#/?caso=bonus`. Ou cole um dos exemplos fictícios. A Anatomia de uma fraude executa a criptografia em 11 etapas. O Trust Explorer reúne as evidências.

**Tecnologias:** TypeScript, React 19, viem, zod, esbuild. Contratos Solidity próprios (AegisTrustRegistry e AegisReferenceToken), compilados com solc 0.8.30. Laboratório local com Node.js e Express. Testes com node:test, Playwright (Chromium local) e Hardhat/EDR (EVM local).

**Dados comprovados** (fonte: arquivos em `evidence/` do repositório):
- Avaliação científica **da rules-v1.0**, com 40 casos sintéticos reservados e execução única:
  - golpes com alerta 14/18 (77,8%; IC 95% 54,8–91,0);
  - nenhum golpe classificado como OK (0/18);
  - alertas inadequados em legítimos 3/14;
  - revocação de sinais de engenharia social 12/30 (40,0%), declarada como limitação.
- Laboratório antes/depois: 18/18 verificações (somente 127.0.0.1).
- Testes de mutação dos controles: 57/57.
- Suíte automatizada: ver `docs/RELEASE_GATE_REPORT.md`.
- Execução EVM local: 16/16 casos iguais ao modelo semântico (token de referência próprio).
- Sepolia (rede de teste): registro v5 ancorado em `0xaa58feb4308c0939cd6a2a4a9cd8fc43ed2fbf4f`; atestação somente leitura 10/10.
- Navegador real (desktop e mobile, 320–1920 px, dois temas): ver `evidence/browser/homolog.json`.

**Validação com pessoas (qualitativa, inicial):**

> **Validação com pessoas (qualitativa, inicial).** Seis pessoas externas ao desenvolvimento participaram. Cinco, uma com familiaridade com investimentos, usaram a versão pública do Verificador em celulares e computadores. Segundo o relato colhido pelo participante, todas acharam a interface fluida e clara, preencheram os campos sem dificuldade, entenderam os resultados e disseram que teriam interesse em usar a ferramenta. Cinco gravações de tela mostram oito verificações concluídas, todas com o resultado esperado, entre elas a autorização ilimitada para endereço não registrado com a recomendação "Não assine esta solicitação". Uma sexta pessoa foi gravada em computador: medida quadro a quadro, a verificação levou de 1,4 a 3,6 segundos do conteúdo colado ao veredito, abaixo da meta de 10 segundos; o processamento do AEGIS ficou em cerca de 0,2 segundo. É uma amostra pequena e de conveniência, sem questionário padronizado, e o tempo de decisão da pessoa não foi medido. Não substitui a avaliação científica das regras.
>
> Relatório: `docs/AEGIS_HUMAN_VALIDATION_REPORT.md`. As gravações não são publicadas (contêm dados pessoais); o manifesto SHA-256 está em `evidence/human-validation/MANIFEST.sha256`.

**Limitações:**
- **Heurísticas antiphishing (requisito do desafio): atendido, com ressalva.** 68 testes específicos das heurísticas, controles negativos, regressão DEV e mutação 57/57 na rules-v1.3. A taxa de falsos positivos foi medida **exclusivamente na rules-v1.0** (3/14 alertas inadequados em legítimos; 0/18 maliciosos classificados como OK); a rules-v1.3 não tem taxa de falsos positivos cientificamente medida.
- As rules-v1.1 a v1.3 não têm avaliação independente. A campanha independente v13 é validação científica adicional e voluntária do projeto (não exigida pela organização): tem ambiente de referência aceito tecnicamente e execução oficial bloqueada até haver revisão humana independente.
- Sinais heurísticos não são prova de fraude.
- A EVM registrada vale só para o token de referência.
- A Sepolia é rede de teste, com um único provedor RPC.
- Houve só uma rodada qualitativa com seis pessoas; compreensão e tempo de decisão não foram medidos formalmente.

**Componentes e licenças:**
- Componentes de terceiros distribuídos: permissivos (MIT, ISC, BSD, Apache-2.0). Ver SBOM e `docs/licencas-categorias.md`.
- Ferramentas de desenvolvimento, não distribuídas: TypeScript (Apache-2.0), esbuild (MIT), ESLint e typescript-eslint (MIT), Hardhat 3 e EDR (MIT; crates MPL-2.0), solc 0.8.30 (GPL-3.0), Playwright (Apache-2.0), Chromium de testes (avisos MPL/LGPL/GPL), Node.js.
- Código próprio: desenvolvido pela equipe Valhalla Over Digital, com todos os direitos reservados (UNLICENSED). O repositório é público para avaliação, conforme orientação da organização (04/12/2026). Os componentes de terceiros mantêm suas licenças permissivas. Detalhes em `LICENSE.md` e na ADR-0004.

## (vii) Declaração de uso de IA (resumo; completa em `docs/AI_DISCLOSURE.md`)

| Uso | Ferramentas |
|---|---|
| Código, testes e documentação incorporados | Claude Code |
| Ativos visuais da marca (origem declarada pelo participante) e dataset sintético DEV | Claude Cloud |
| Especificação e coordenação | ChatGPT, Claude Desktop |
| Direção visual (referência reimplementada, sem código copiado) | Gemini |
| Ambiente científico de referência, mantido privado | Astra |
| Pesquisa e revisão, sem incorporação | DeepSeek, Perplexity, Grok, OpenRouter |

Planos: Claude Pro, ChatGPT Plus e Google AI Pro. O participante leu os termos em 04/12/2026.
