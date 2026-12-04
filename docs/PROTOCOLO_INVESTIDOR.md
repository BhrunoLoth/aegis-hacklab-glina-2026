# Protocolo do Investidor — como conferir antes de agir (D01)

> Instituição, endereços, códigos e mensagens são fictícios. Este protocolo descreve o que o AEGIS mostra e o que ele **não** garante.
> A meta de decidir em cerca de 10 segundos é um **objetivo de desenho, não medido** com usuários.

## 1. Regra de ouro
Antes de **pagar, transferir, assinar uma transação ou informar dados**, confira no AEGIS e, se houver qualquer dúvida, confirme por um canal oficial que **você** abriu (portal digitado à mão ou telefone do contrato), nunca pelo link ou telefone da própria mensagem.

## 2. Como conferir
1. Abra o verificador AEGIS.
2. Escolha o que você recebeu: **link**, **carteira**, **código de comunicado**, **mensagem** ou **transação**.
3. Cole o conteúdo. O AEGIS verifica a assinatura do registro oficial, a validade e a versão antes de responder.
4. Leia a recomendação no topo (OK, ALERTA, PERIGO ou "Sem elementos suficientes") e as quatro dimensões abaixo dela.

## 3. As quatro dimensões (sempre separadas)
| Dimensão | Pergunta que responde | O que **não** significa |
|---|---|---|
| 1. Procedência | Este item consta no registro assinado da instituição? | Não garante que a operação seja boa para você |
| 2. Conteúdo | O texto que você recebeu é igual ao publicado? | Texto igual não torna o investimento seguro |
| 3. Sinais de pressão | Há urgência, sigilo, pedido de senha, promessa de ganho? | Sinais não provam fraude; ausência de sinais não prova legitimidade |
| 4. Efeito da transação | O que a assinatura permitirá (valor, destinatário, permissão)? | Não é recomendação de investimento |

## 4. Os seis estados de procedência
| Estado (técnico) | Na tela | O que fazer |
|---|---|---|
| RECOGNIZED | Reconhecido | Pode prosseguir com atenção à dimensão 4 e às suas próprias finalidades |
| UNRECOGNIZED | Não reconhecido | Não use; confirme pelo canal oficial |
| REVOKED | Cancelado | Não use; procure o comunicado vigente |
| INVALID | Registro inválido | Não confie no resultado; tente mais tarde |
| STALE | Registro desatualizado | Não decida com base nele; o AEGIS recusa versões antigas |
| INCONCLUSIVE | Inconclusivo | Trate como não confirmado |

## 5. Ver o conteúdo autêntico
Para um código de comunicado reconhecido, o AEGIS mostra o **texto oficial publicado** (do registro assinado) ao lado do texto recebido e indica se coincidem, diferem só em formatação ou divergem. Leia sempre o texto oficial; instruções que só existem na mensagem recebida não vêm da instituição.

## 6. Limites que você deve conhecer
- **Frescor:** o registro tem validade e versão mínima. Fora disso, o resultado é Desatualizado ou Inconclusivo.
- **Conteúdo desconhecido:** algo que não consta no registro não é necessariamente golpe, mas o AEGIS não pode confirmá-lo.
- **Fora do escopo:** áudios, vídeos e imagens (inclusive deepfakes), ligações e contratos fora do padrão ERC-20 conhecido. Transações desconhecidas ficam INDETERMINADO, nunca "seguro".
- **Sem garantia financeira:** procedência reconhecida não é recomendação de investimento.

## 7. Exemplos fictícios de golpe
Resultados obtidos com o produto e o registro de demonstração (v5), conferidos automaticamente em `tools/test/demo-flows.test.ts`.

| # | Situação fictícia | Resultado | Por quê | Orientação |
|---|---|---|---|---|
| E1 | SMS: "acesso será BLOQUEADO em 2 horas, confirme sua senha em aurora-seguranca.example" | PERIGO | Prazo de pressão, pedido de senha, remetente não verificado, domínio com a marca fora do registro | Não clique. A instituição não pede senha por mensagem |
| E2 | Mensagem cordial com link `portal.aurora-lnvest.example` (l no lugar de i) | PERIGO | Domínio parecido com o oficial | Digite o endereço oficial você mesmo |
| E3 | "Atualizamos a carteira de aportes" com endereço que começa e termina como o oficial | PERIGO | Carteira parecida com a oficial (mesmo início e fim), não registrada; mudança de canal financeiro | Compare o endereço inteiro no AEGIS; não envie |
| E4 | Código de comunicado real, mas texto alterado pedindo senha e com outro link | PERIGO | Pedido de senha e domínio fora do registro; texto diferente do publicado | Leia o texto oficial mostrado pelo AEGIS |
| E5 | "Bônus de fim de ano: assine em 10 minutos" + transação `approve` ilimitada | PERIGO | Permissão ilimitada para contrato desconhecido | Não assine; permissões ilimitadas podem esvaziar o saldo do token |
| E6 | "Gestora parceira, rendimento garantido de 3% ao mês, mantenha sigilo" | PERIGO | Exclusividade, sigilo, mudança de canal financeiro, ganho garantido, autoridade alegada | Confirme por telefone do contrato; rendimento garantido é sinal clássico de golpe |

## 8. Revisão
Revisão de desenho por inspeção: `docs/REVISAO_DESENHO.md`. Não houve teste com usuários.
