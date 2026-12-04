# AEGIS: relatório de validação humana do Investor Shield

**Data:** 04/12/2026 (BRT).
**Objeto:** versão pública do AEGIS (`https://aegis-hacklab-glina-2026.pages.dev`), percurso do Verificador (Investor Shield).
**Natureza:** rodada **qualitativa inicial** de usabilidade, conduzida pelo participante do hackathon (Bhruno Santos) com pessoas externas ao desenvolvimento.
**Não é:** avaliação científica independente das regras (rules-v1.3), teste estatístico nem medição de eficácia contra golpes reais. A avaliação congelada (EP-03, rules-v1.0) e o bloqueio da campanha v13 continuam intactos.

## 1. Resumo

- **Relatado pelo condutor:** cinco pessoas externas participaram da rodada principal (uma sexta, P6, aparece no adendo da §10), uma delas com familiaridade com investimentos, usando celulares e computadores. As cinco relataram fluidez, clareza das orientações e dos campos, ausência de dificuldade para preencher e compreensão dos resultados. As cinco disseram que teriam interesse em usar a solução no cotidiano.
- **Observado nas gravações:** quatro gravações de tela mostram cinco cenários concluídos no Verificador, em três aparelhos distintos (um Android, um iPhone e um computador). Em todos os cenários observados, o resultado exibido é coerente com o comportamento homologado.
- **Adendo (§10):** uma quinta gravação, em computador, traz três verificações medidas quadro a quadro: do conteúdo colado ao resultado, 2,0 s, 3,6 s e 1,4 s; processamento de cerca de 0,2 s. É um sexto participante (P6). O feedback por WhatsApp é de outra pessoa (PY).
- **Não comprovado pelas gravações:** a identidade e a quantidade de participantes, a correspondência entre gravação e participante, os relatos individuais e o tempo de decisão.

## 2. Método e fontes

| Item | Situação |
|---|---|
| Recrutamento | Contatos do condutor, convidados por WhatsApp. Amostra de conveniência |
| Material de teste | Kit enviado pelo condutor por WhatsApp ("AEGIS — Teste de experiência do investidor"), com mensagens fictícias numeradas (por exemplo, "Teste 2 — Comunicado de segurança" e "Teste 3 — Liberação de investimento"). O texto integral do kit não foi arquivado neste pacote |
| Ambiente | Demo pública, sem login. Navegadores dos próprios participantes, em parte em janela privada |
| Coleta dos relatos | Relato oral ou por mensagem ao condutor. **Não há questionário, transcrição nem registro individual** |
| Gravações | Quatro arquivos recebidos em 04/12/2026 (§7) |
| Análise das gravações | Feita por Claude a partir de **quadros extraídos** com ffmpeg (1 quadro a cada 2,5 a 7 s, mais quadros pontuais). **O áudio não foi ouvido.** Pode haver interações entre quadros que não foram vistas |

## 3. Registro anonimizado

### 3.1 Participantes (relato do condutor)

| Código | Perfil declarado | Dispositivo | Gravação associada |
|---|---|---|---|
| P1 | Familiaridade com investimentos | Não informado | Não associada |
| P2 | Não informado | Não informado | Não associada |
| P3 | Não informado | Não informado | Não associada |
| P4 | Não informado | Não informado | Não associada |
| P5 | Não informado | Não informado | Não associada |

Idade, profissão e escolaridade não foram coletadas e não são presumidas. A ordem P1–P5 é arbitrária.

### 3.2 Gravações

| Código | Arquivo original | Aparelho observado | Horário na tela | Duração |
|---|---|---|---|---|
| G1 | `VIDEO-2026-12-04-17-39-31.mp4` | Celular Android, navegador em modo privado | 17:37–17:38 | 30 s |
| G2 | `VIDEO-2026-12-04-17-52-44.mp4` | O mesmo modelo de tela e teclado de G1 (provavelmente o mesmo aparelho) | 17:44–17:46 | 47 s |
| G3 | `ScreenRecording_12-04-2026 17-55-29_1.mp4` | iPhone | 17:55–17:56 | 38 s |
| G4 | `screen-capture (34).webm` | Computador, Chrome, 1920×862 | sem relógio visível | 111 s |

Quatro gravações não equivalem a cinco participantes. G1 e G2 parecem vir do mesmo aparelho. Nenhuma gravação identifica quem a fez.

## 4. Matriz dos cenários observados

| # | Cenário | Gravação | Entrada observada | Resultado exibido | Coerente com o esperado? |
|---|---|---|---|---|---|
| C1 | Link institucional registrado | G1 | `https://portal.aurora-invest.example/investidor`, digitado no modo Automático | "Nada contradiz o registro". Motivo: registrado como "Portal do investidor" da Aurora (fictícia). Ressalva "Atualidade não confirmada na rede" | Sim |
| C2 | Mensagem educativa de segurança | G2 | "Teste 2 — Comunicado de segurança", copiado do WhatsApp e colado no modo Código ou mensagem | "Sem elementos para concluir": mensagem sem link nem código verificável. Engenharia social: "Nenhum sinal pelas regras" | Sim. O AEGIS não confirma nem acusa sem algo verificável |
| C3 | PDF alterado | G3 | `informe-2026-alterado-ficticio.pdf`, escolhido no seletor de arquivos do iPhone | "Não reconhecido": nenhum documento registrado tem exatamente esses bytes (SHA-256) | Sim |
| C4 | Transferência financeira fictícia | G3 | Transferir 1.500,00 aBRL para a "Carteira de recebimento da tesouraria" (entrada da biblioteca de exemplos, ao que os quadros indicam) | "Nada contradiz o registro", impacto financeiro "Risco baixo", aviso "normalmente irreversível" | Sim |
| C5 | Solicitação de assinatura JSON com autorização ilimitada | G4 | JSON colado no modo Transação (chainId 11155111, `from` fictício) e mensagem pedindo confirmação "em até 10 minutos" para liberar um bônus | "Não assine esta solicitação". Permissão ILIMITADA para endereço não registrado; diagrama Sua carteira → Permite gastar TODO o seu aBRL → endereço não registrado; dimensões com "2 sinais de atenção" e Autorização "Perigo"; camadas da execução EVM registrada abertas | Sim |

**Não observados nas gravações:** "Teste 1 — Atualização cadastral" e "Teste 3 — Liberação de investimento" aparecem no kit, mas a análise deles não está nos quadros vistos. A Anatomia e o Trust Explorer não foram objeto desta rodada.

## 5. Feedbacks qualitativos

### 5.1 Relatados pelo condutor (agregado; sem registro individual)

| Tema | Relato | Quantos relataram, segundo o condutor |
|---|---|---|
| Desempenho | Sistema fluido e rápido | 5 de 5 |
| Clareza | Interface e orientações claras | 5 de 5 |
| Campos | O sistema explica adequadamente os campos | 5 de 5 |
| Preenchimento | Sem dificuldade para preencher seguindo as instruções | 5 de 5 |
| Compreensão | Entenderam os resultados das verificações | 5 de 5 |
| Interesse | Teriam interesse em usar no cotidiano | 5 de 5 (intenção declarada, não uso efetivo) |

### 5.2 Observados nas gravações

- **Ressalva de processo:** em G2, uma pessoa comentou na conversa do WhatsApp que o kit enviado num único texto era difícil de copiar e colar no celular. A dificuldade é do material de teste, não do produto, mas afeta quem recebe golpes pelo mesmo canal.
- **Ressalva de conteúdo (achado M-02 confirmado em uso real):** em G1, G2, G3 e G4 aparece o texto "cenário local, sem âncora em blockchain" na dimensão 2. Com o registro ancorado na Sepolia, ele é impreciso. A correção já está no hotfix que aguarda autorização.
- **Ressalva de privacidade:** G2 mostra uma conversa pessoal de WhatsApp com nomes, e G3 mostra no seletor de arquivos o nome de um arquivo pessoal sem relação com o teste. As gravações não podem ser publicadas sem corte e autorização.
- **Percurso:** nos celulares, a pessoa escolhe o tipo de entrada, cola ou digita, verifica e rola até as quatro dimensões e a lista "Outros cenários fictícios". Nenhum erro de interface, travamento ou mensagem de falha aparece nos quadros vistos.

## 6. Limitações metodológicas

1. Cinco participantes, recrutados entre contatos do condutor: amostra pequena, de conveniência e sujeita a viés de cortesia. Não é estatisticamente representativa.
2. Os relatos de §5.1 são do condutor, em forma agregada. Não há questionário padronizado, escala, transcrição nem resposta individual arquivada.
3. As gravações não identificam participantes, não cobrem todos eles e não permitem atribuir cenários a pessoas.
4. Tempos medidos numa gravação (G5, §10): a meta de ~10 s foi atendida nos três casos, do conteúdo colado ao veredito (1,4–3,6 s). O tempo de decisão e o percurso completo (receber, abrir o AEGIS, colar, decidir) **não** foram medidos, e três casos de uma pessoa não generalizam.
5. Sem moderação padronizada: o roteiro de `docs/BEGINNER_USER_TEST_SCRIPT.md` não foi aplicado como protocolo formal.
6. Os cenários são fictícios e conhecidos pelo condutor. Os participantes sabiam que estavam testando, o que difere de receber um golpe real.
7. A análise das gravações usou quadros; o áudio não foi ouvido.
8. Esta rodada não avalia a acurácia das regras. Ela não substitui a avaliação independente da rules-v1.3, que segue bloqueada (D11 parcial).

## 7. Manifesto SHA-256

As gravações originais **não** fazem parte do repositório público (dados pessoais visíveis). O manifesto permite conferir os arquivos guardados pelo participante. Ver `MANIFEST.sha256`.

| Gravação | SHA-256 | Tamanho (bytes) |
|---|---|---|
| G1 | `d6e6f017f9264ad5d40b86afaad2bca883ce6ebcea9f5df2a11a1cf3b7f5e010` | 5.120.997 |
| G2 | `5e10a5afa8d7d6d43b3f1966cd13a7469a87ca23669308cc48eeb1a05e375f91` | 6.134.597 |
| G3 | `09338cf2b3000b46c6ecff7c776b92f9b950115a6badf022c802af63fc405509` | 60.215.567 |
| G4 | `bd740c0831b84dfadaf15a87e19c406fa42ecd31b394c3e13f4417f5433f9b7e` | 18.964.891 |
| G5 | `7a541f235a1cb0afe5fbe8f0dd47e8a0d2f18ae71e4a26bed0c0a83418b1d457` | 56.091.865 |
| F1 (captura do WhatsApp) | `f0064fb55c64180f73f6ed8f27ad4cd0d02110f1ad5153bc1a8e3ddfca86bd54` | 1.025.067 |

## 8. Texto para a banca

> **Validação com pessoas (qualitativa, inicial).** Seis pessoas externas ao desenvolvimento participaram. Cinco, uma com familiaridade com investimentos, usaram a versão pública do Verificador em celulares e computadores. Segundo o relato colhido pelo participante, todas acharam a interface fluida e clara, preencheram os campos sem dificuldade, entenderam os resultados e disseram que teriam interesse em usar a ferramenta. Cinco gravações de tela mostram oito verificações concluídas, todas com o resultado esperado, entre elas a autorização ilimitada para endereço não registrado com a recomendação "Não assine esta solicitação". Uma sexta pessoa foi gravada em computador: medida quadro a quadro, a verificação levou de 1,4 a 3,6 segundos do conteúdo colado ao veredito, abaixo da meta de 10 segundos; o processamento do AEGIS ficou em cerca de 0,2 segundo. É uma amostra pequena e de conveniência, sem questionário padronizado, e o tempo de decisão da pessoa não foi medido. Não substitui a avaliação científica das regras.

## 9. Impacto na matriz e nos textos (proposto)

| Item | Antes | Proposto |
|---|---|---|
| D01, limitação | "Sem teste com usuários; meta de ~10 s não medida" | "Rodada qualitativa inicial com 6 participantes (relato do condutor; 5 gravações, 8 verificações observadas). Meta de ~10 s atendida em 3 casos medidos (1,4–3,6 s do conteúdo colado ao veredito, 1 participante); tempo de decisão não medido" |
| D01, status | CONCLUÍDO (fictício) | Sem mudança |
| D11 | PARCIAL | Sem mudança (usabilidade não é avaliação das regras) |
| Pitch, "Não dizer" | "testado com usuários" | Substituir por: não dizer "validado com usuários" sem a ressalva "rodada qualitativa com cinco pessoas"; nunca dizer "adotado" nem "em uso" |
| Limitação 5 do pitch | "Não houve teste com usuários" | "Houve só uma rodada qualitativa com cinco pessoas; compreensão e tempo de decisão não foram medidos formalmente" |

## 10. Adendo: gravação G5 e auditoria temporal (04/12/2026, ~18h40 BRT)

### 10.1 Evidência

| Código | Arquivo original | Aparelho | Horário na tela | Duração |
|---|---|---|---|---|
| G5 | `VIDEO-2026-12-04-18-42-05.mp4` | Computador, Chrome, gravado com OBS; vídeo em 1280×720, 30 quadros/s | 18:39–18:40 | 72,9 s |
| F1 | `IMG_0558.png` | Captura de conversa de WhatsApp com o condutor, 18:43–18:46 | — | — |

G5 mostra abas, perfil do navegador e títulos pessoais. F1 mostra nome e foto do contato. Os dois ficam **fora do repositório público**; só os hashes entram (§7).

### 10.2 Participante

| Código | Situação |
|---|---|
| P6 (PX) | Pessoa que aparece em G5. **Participante novo**, fora dos cinco de §3.1 (confirmado pelo condutor em 04/12/2026, 18h56 BRT). Não é a mesma pessoa de F1 (confirmado às 18h55) |
| PY | Pessoa que deu o feedback de F1. Não está confirmado se é um dos cinco participantes de §3.1 |

A amostra passa a ter **seis participantes**. PY só será contado se o condutor confirmar que é outra pessoa nova.

### 10.3 Método da medição

- Quadros a 30 quadros/s (resolução de 33 ms), com luminância média de regiões fixas da tela (ffmpeg `signalstats` e detecção de cena), conferida visualmente em quadros extraídos.
- **Conteúdo colado:** primeiro quadro com o texto completo no campo.
- **Clique em Verificar:** quadro em que o painel de resultado se esvazia (a interface mostra "Verificando…"). É a reação da interface ao clique, não o clique físico; a diferença é de no máximo poucos quadros.
- **Resultado:** primeiro quadro com o veredito renderizado.

### 10.4 Resultados

| # | Cenário | Entrada | Resultado exibido | Colado | Clique | Resultado | Uso (colado → clique) | Processamento (clique → resultado) | Total (colado → resultado) |
|---|---|---|---|---|---|---|---|---|---|
| C6 | Link institucional | `https://portal.aurora-invest.example/investidor` (modo Link) | "Nada contradiz o registro" | 11,70 s | 13,50 s | 13,70 s | 1,80 s | 0,20 s | **2,0 s** |
| C7 | Link não registrado | `https://aurora-invest-seguranca.example/validacao` (modo Link) | "Confirme antes de agir": endereço fora do registro; Procedência "Não reconhecido"; 1 sinal de atenção | 32,37 s | 35,80 s | 35,97 s | 3,43 s | 0,17 s | **3,6 s** |
| C8 | Mensagem pedindo senha | "Olá! Para evitar o bloqueio da sua conta de investimentos, confirme sua senha de acesso nos próximos 10 minutos." (modo Código ou mensagem) | "Não aja por esta mensagem": pede senha; 1 sinal forte de manipulação, CRÍTICO | 53,23 s | 54,43 s | 54,60 s | 1,20 s | 0,17 s | **1,4 s** |

Os tempos são da linha do tempo de G5. A estimativa preliminar do condutor (~2 s, ~3 s e ~1 s) é compatível. Em C7, cerca de 1,5 s do uso é o cursor parado sobre o botão antes do clique.

**Tempo de decisão: não mensurável.** A gravação não tem um ato de decisão observável nem fala registrada (o áudio não foi analisado). Como referência de leitura, não de decisão, a pessoa permaneceu na tela de resultado cerca de 13 s em C6 e 11 s em C7 antes de começar a verificação seguinte, e percorreu as dimensões em C8 até o fim da gravação.

**Meta de verificação em ~10 s: atendida nos três casos medidos.** Do conteúdo colado ao veredito, o tempo ficou entre 1,4 e 3,6 s, abaixo da meta, com o processamento do AEGIS em torno de 0,2 s. Escopo da medição: uma pessoa, um computador, conteúdo já preparado. Não foram medidos o tempo para chegar ao AEGIS, o preenchimento a partir de uma mensagem real nem a decisão.

### 10.5 Feedback espontâneo (F1, anonimizado)

| Momento | Autor | Conteúdo |
|---|---|---|
| 18:43 | Condutor | Pergunta o que a pessoa achou |
| 18:44 | PY | "mano massa"; "é anti golpe né" |
| 18:45 | Condutor | Pergunta se, sendo investidor, usaria |
| 18:45 | PY | "Po usaria"; "é útil" |

A segunda resposta veio de uma pergunta hipotética e direta do condutor, que tende a produzir respostas positivas. Registra **intenção declarada**, não uso. PY entendeu espontaneamente a finalidade ("anti golpe").

### 10.6 Ressalva confirmada

Em C7, a dimensão de Procedência mostra de novo "Cenário fictício e local: registro de demonstração, sem âncora em blockchain" (achado M-02).
