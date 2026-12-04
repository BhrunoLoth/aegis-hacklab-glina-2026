# ADR-0004: licença do código próprio

**Data:** 04/12/2026.

**Status:** **aceita**, depois da orientação da organização. A versão provisória anterior ficou superada.

## Contexto

O edital exige repositório público e licenças permissivas para **componentes de terceiros** (itens 9.2-A, 9.4, 9.5 e 13.5). Também prevê direitos da GLINA sobre a solução (regime de PI, itens 13.1 e seguintes).

O participante definiu como prioridade absoluta a conformidade com o edital e a ausência de qualquer irregularidade que possa causar desclassificação.

## Consulta à organização (04/12/2026)

O participante perguntou, no canal oficial da organização, duas coisas:
1. Se, considerando os itens 9.2-A, 9.5, 13.1 e 13.5, a equipe poderia publicar o código original num repositório público no GitHub mantendo os direitos autorais reservados (UNLICENSED). A pergunta incluía preservar as licenças permissivas dos componentes de terceiros e respeitar integralmente o regime de cessão ou licenciamento à GLINA.
2. Se, em vez disso, seria obrigatório aplicar uma licença permissiva, como MIT, também ao código próprio.

## Resposta da organização (04/12/2026)

Resposta de um representante identificado como "Organização Hacklab Glina", no mesmo canal:

> "Deixe o repositório público para a avaliação"
> "Deixe apenas documentado a licença e que foi desenvolvido pelo time e o que é de terceiros"

**Privacidade:** a captura da conversa fica com o participante. Nomes e dados pessoais não são reproduzidos aqui.

**Natureza:** é um **esclarecimento operacional**, não uma alteração formal do edital.

## Interpretação adotada (decisão do participante)

1. O código próprio continua **UNLICENSED**, com todos os direitos reservados. O repositório é público para avaliação, e a visibilidade não concede licença.
2. A licença e a titularidade ficam documentadas em `LICENSE.md` na raiz:
   - o que foi desenvolvido pela equipe, com as contribuições de IA declaradas em `docs/AI_DISCLOSURE.md`;
   - o que é de terceiros, com as licenças;
   - as ferramentas de desenvolvimento;
   - SBOM e avisos legais.
3. As licenças permissivas de terceiros ficam preservadas: `*.LEGAL.txt`, SBOM e `docs/licencas*.md`.
4. Os direitos da GLINA previstos no edital ficam integralmente preservados.
5. Nenhuma licença aberta é aplicada ao código próprio, e nenhum direito adicional é concedido ao público.

## Impacto nos congelamentos científicos

`LICENSE.md` é um arquivo novo na raiz e **não** consta em nenhum manifesto (v1.x, v2, v3). `package.json` e `package-lock.json` não foram alterados, então os congelamentos e as tags continuam íntegros.
