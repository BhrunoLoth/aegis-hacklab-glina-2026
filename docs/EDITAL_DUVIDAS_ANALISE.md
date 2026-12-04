# Dúvidas sobre o edital: análise técnica e perguntas à organização

- **Data:** 03/12/2026, 20h15 BRT.
- **Fonte:** Edital nº 01/2026 v2 (30/11/2026), o PDF anexado pelo participante. O SHA-256 `79a4ce9a…` é idêntico ao das três cópias em Downloads.
- **Texto do edital:** é o mesmo extraído na EP-02.
- **Natureza:** leitura técnica do texto, **não parecer jurídico**. Pelo item 19.6, "os casos omissos serão decididos pela Organizadora, cuja decisão é final".
- **Canais de dúvida (item 3.3):** grupo oficial do WhatsApp e mentorias coletivas (item 8.5). Hoje, 3/12, a mentoria vai das 19h às 21h; amanhã, 4/12, das 18h às 21h. O e-mail `hackathonhacklabglina@gmail.com` serve a pedidos formais e responde em até 3 dias úteis, **depois do prazo de submissão**.

As perguntas complementares repetem as de números 4, 5 e 7 e foram consolidadas. A pergunta nova (check-in) é a de número 9.

## Respostas

### 1. Copyleft e ferramentas locais não distribuídas

- **O que o edital diz:**
  - 9.5 permite componentes permissivos e veda "componentes sob licença de reciprocidade obrigatória (copyleft)".
  - 13.5 permite "componentes de terceiros desde que declarados na documentação e sujeitos a licenças permissivas".
  - 9.4 e 13.5 tratam dos componentes "**nela** [na Solução] empregados".
  - A definição de **Solução** (item 2) é "o resumo, o link do código-fonte em repositório público, a demo, o vídeo pitch ou slides, a documentação técnica e a declaração de uso de IA".
- **Leitura:** a vedação recai sobre o que integra a Solução (repositório, demo e o que é distribuído com eles). Uma ferramenta usada só na máquina do desenvolvedor, que não entra no repositório, no build nem na demo, não é "componente da Solução" pelo texto.
- **Ressalva:** "empregado" admite uma leitura ampla ("usado para produzir"). O edital não trata expressamente de ferramentas de desenvolvimento.
- **Confiança:** moderada a alta.
- **Recomendação:** confirmar. Até lá, manter a política atual (ferramentas copyleft suspensas) e declarar todas as ferramentas nos detalhes do projeto.

### 2. solc (GPL-3.0) só para compilar contratos próprios

- **Leitura:** pelo raciocínio do item 1, o compilador usado localmente e **não distribuído** não é componente da Solução.
- **Licença:** do ponto de vista da GPL, o bytecode gerado a partir de código próprio não é obra derivada do compilador. Isso é entendimento corrente, não conclusão jurídica.
- **Risco concreto:** o solc não pode virar dependência do repositório. Pacotes como `solc` (soljson) ou ferramentas que o baixam e versionam colocariam um componente GPL no `package.json` ou no lockfile da Solução.
- **Confiança:** moderada.
- **Recomendação:** confirmar. Se autorizado, usar o solc como ferramenta externa documentada, fora do lockfile, e publicar só o código-fonte e os artefatos compilados dos contratos próprios.

### 3. Chromium e Playwright para testes automatizados locais

- **Licenças:** Playwright é Apache-2.0 (permissiva). O Chromium é majoritariamente BSD-3, mas o binário reúne componentes de terceiros com licenças diversas, algumas de reciprocidade (por exemplo, LGPL). Por isso a suspensão anterior.
- **Leitura:** é uma ferramenta de teste, executada localmente, que não integra a demo nem o build publicado. Pelo raciocínio do item 1, fica fora da vedação. A demo é aberta pelo avaliador no navegador dele.
- **Confiança:** alta para uso local de teste, condicionada à resposta do item 1.
- **Recomendação:** confirmar junto com o item 1. Se autorizado, manter o Playwright como dependência só de desenvolvimento e declarar.

### 4. Contratos próprios e transações fictícias na Sepolia

- **O que o edital diz:**
  - 4.5 veda "testar, varrer ou atacar qualquer outro sistema".
  - Os **testes de segurança** do D-10 devem ocorrer "exclusivamente no laboratório montado pela própria Equipe… em ambiente isolado e com dados de teste".
  - O Anexo I prevê "contrato em rede de teste" nos desafios D-5, D-8 e D-9, o que indica que o uso de rede de teste é esperado no evento. O D-10 não o exige.
- **Leitura:** publicar contratos próprios e fazer transações fictícias na Sepolia, sem atacar nem varrer terceiros, não é teste contra outro sistema.
- **Nuance:** uma rede pública **não é ambiente isolado**. Testes de **segurança** (exploração, ataque) contra o próprio contrato devem continuar no laboratório local. Na Sepolia, só publicação e ancoragem (D13).
- **Atenção:** o RPC público, o faucet e o explorador são serviços de terceiros com termos próprios. Use apenas ETH de teste, sem ativo real.
- **Confiança:** alta para publicação e transações fictícias; a nuance sobre testes de segurança decorre diretamente do 4.5.

### 5. Item 9.4 e IA usada só em pesquisa e revisão

- **O que o edital diz:**
  - 9.4: "os termos de uso das ferramentas de IA generativa **empregadas na Solução** permitem a cessão ou o licenciamento dos **respectivos resultados**".
  - 9.2 (vii) exige declarar "as ferramentas usadas e para quê".
- **Leitura:** a **garantia** sobre os termos alcança as ferramentas cujos resultados integram a Solução: código, textos, dados e imagens incorporados. A **declaração** do 9.2 (vii) alcança todas as ferramentas usadas, inclusive as de pesquisa.
- **Ressalva:** a fronteira entre "pesquisa" e "incorporação" é difícil de provar.
- **Situação do AEGIS:**
  - o código veio do Claude Code;
  - o dataset veio do Claude Cloud;
  - as especificações e o pacote DEV_ONLY passaram pelo ChatGPT e foram incorporados;
  - Gemini, DeepSeek, Perplexity, Grok e OpenRouter estão declarados como revisão.
- **Confiança:** moderada.
- **Recomendação:** confirmar. Independentemente da resposta, revisar os termos das ferramentas que **geraram conteúdo incorporado** (pendência do participante) e manter a declaração completa.

### 6. Publicar código corrigido, testes e evidências; vulnerável só local

- **Leitura:** o 9.2-A (a) exige repositório público com o código-fonte da Solução. Nada no edital obriga publicar código propositalmente vulnerável. O 4.5 exige que os testes de segurança ocorram em ambiente isolado.
- **O que publicar:** a versão corrigida, os testes e as evidências antes/depois atendem ao Anexo I ("relatório de falhas… correções com testes automatizados… defesas de base").
- **Limitação a declarar:** os testes "antes" (`test:lab-local`) dependem da baseline e não rodam a partir do repositório público.
- **Confiança:** alta.
- **Recomendação:** perguntar se a banca espera **reproduzir** o estado vulnerável. Se sim, oferecer acesso controlado (por exemplo, repositório privado ou pacote sob pedido), nunca publicação aberta.

### 7. Demo pública: verificador ao vivo e evidências do laboratório local

- **O que o edital diz:**
  - 9.2 (v): a demo é "a Solução em funcionamento, que o avaliador abre e testa no navegador".
  - 9.2-A (a) e (d): sem configurar, registrar, baixar ou instalar nada.
- **Leitura:** o verificador, o decodificador e a Anatomia atendem como demo funcional. O relatório de falhas, as correções e os testes do laboratório são entregáveis documentais (repositório, detalhes do projeto e evidências).
- **Por que não pôr o laboratório online:** o edital não exige, e expor um laboratório online, principalmente com versão vulnerável, conflita com o "ambiente isolado" do 4.5 e cria superfície de ataque real.
- **Confiança:** moderada a alta.
- **Recomendação:** confirmar.

### 8. Horário do selo "Projeto enviado" depois de edições

- **O que o edital diz:**
  - 10.3: o desempate final é pela "Solução que tiver recebido **primeiro** o selo 'Projeto enviado', conforme registro da Plataforma".
  - 9.2: permite editar "quantas vezes for necessário" até o prazo, e "será avaliada a versão… registrada no encerramento do prazo". Sem link do pitch, o selo não é exibido.
- **Leitura:** o edital **não diz** se uma edição posterior preserva ou reinicia o horário do selo. A redação "recebido primeiro" sugere o primeiro registro, mas depende da Plataforma.
- **Confiança:** baixa, porque é um comportamento técnico da Plataforma.
- **Recomendação:** perguntar. Na prática, enviar cedo com todos os campos válidos e **nunca esvaziar o campo do pitch** em edições posteriores.

### 9. Confirmação do check-in (bônus de 10 pontos)

- **O que o edital diz:**
  - 8.3: o check-in é feito durante a live de 27/11, conforme instruções da própria live.
  - Anexo III: o bônus vale se a composição definitiva incluir ao menos um participante com check-in.
  - Item 16: os dados do check-in são dados tratados pelo evento.
- **Leitura:** o edital **não prevê** um procedimento de confirmação.
- **Caminhos:**
  - perguntar no grupo do WhatsApp ou na mentoria;
  - formalmente, pedir confirmação como titular de dados pelo e-mail oficial (item 3.3), que responde em até 3 dias úteis, depois do prazo.
- **Recomendação:** perguntar hoje ou amanhã na mentoria ou no grupo, informando o nome público e o e-mail da inscrição. **Não afirmar o bônus** na documentação sem confirmação.

## Resumo para decisão interna

| # | Tema | Leitura do texto | Confiança | Precisa confirmar? |
|---|---|---|---|---|
| 1 | Copyleft em ferramenta local | Não se aplica ao que não integra a Solução | Moderada a alta | Sim |
| 2 | solc | Permitido como ferramenta não distribuída, fora do lockfile | Moderada | Sim |
| 3 | Chromium e Playwright | Permitido para testes locais | Alta (condicionada ao 1) | Sim, junto com o 1 |
| 4 | Sepolia | Permitido para publicação e transações fictícias; testes de segurança só no laboratório | Alta | Recomendável |
| 5 | 9.4 e IA de pesquisa | Garantia de termos só para resultados incorporados; declaração de todas | Moderada | Sim |
| 6 | Publicar corrigido, vulnerável local | Permitido | Alta | Opcional (reprodução) |
| 7 | Laboratório online | Não exigido; evidências bastam | Moderada a alta | Sim |
| 8 | Selo após edição | Não definido no edital | Baixa | Sim |
| 9 | Check-in | Sem procedimento previsto | — | Sim |

## Mensagem pronta para o grupo ou a mentoria

> Olá! Equipe Valhalla Over Digital, desafio D-10. Algumas dúvidas técnicas para garantir conformidade com o edital v2:
> 1) A vedação de copyleft (9.5/13.5) vale para ferramentas usadas só no ambiente local de desenvolvimento, que não entram no repositório, no build nem na demo? Em especial: solc (GPL-3.0) para compilar contratos próprios, sem distribuí-lo, e Chromium/Playwright só para testes automatizados locais.
> 2) Podemos publicar contratos próprios e fazer transações fictícias na Sepolia, mantendo todos os testes de segurança no laboratório local isolado (item 4.5)?
> 3) A garantia do 9.4 sobre os termos de IA vale também para ferramentas usadas só em pesquisa e revisão, cujos resultados não foram incorporados? Vamos declarar todas no 9.2 (vii).
> 4) No D-10, podemos publicar o código corrigido, os testes e as evidências antes/depois, mantendo a versão vulnerável só no ambiente local isolado? A banca precisa reproduzir o estado vulnerável?
> 5) A demo pode ser o verificador funcionando no navegador, com as evidências do laboratório executado localmente, sem disponibilizar o laboratório online?
> 6) Se editarmos o projeto depois de receber o selo "Projeto enviado", o horário original do selo vale para o desempate (10.3)?
> 7) Como confirmar que o check-in da live de abertura foi registrado para o bônus de 10 pontos?
> Obrigado!
