# Changelog — rules-v1.0 → rules-v1.1 (EP-03.1)

- **Base:** rules-v1.0, commit `344487d` (tag local `rules-v1.0-frozen`). Avaliada uma vez no conjunto reservado; resultado preservado (commit `2297317`).
- **Nova versão:** rules-v1.1, commit `53857bc9fc26e1a367f00088d0cb995026b7a559` (tag local `rules-v1.1-frozen`). **Não avaliada no conjunto reservado.**

As mudanças foram generalizadas a partir das **classes** de falha da avaliação. Nenhuma regra usa identificador, frase exata ou endereço dos casos reservados, e os testes usam dados fictícios próprios.

| ID | Arquivo(s) | Mudança | Comportamento anterior → novo |
|---|---|---|---|
| S1 | `tx/lookalike.ts` (novo), `tx/erc20.ts`, `heuristics/human-shield.ts` | Critério único de semelhança visual de endereço (6 primeiros + 4 últimos hex iguais, endereço diferente, formato válido), independente de rede. É aplicado ao destinatário de `transfer`, ao spender de `approve` e ao destino de `transferFrom`, comparando com carteiras **e** contratos registrados | Destino imitando carteira oficial: ATENÇÃO → **PERIGO**. `approve` > 0 para imitação de spender: ATENÇÃO → **PERIGO**. `approve(0)` para imitação: continua ATENÇÃO, com aviso (revogação não amplia risco). O critério passou a exigir 40 dígitos hex (antes um endereço malformado podia casar) |
| S2 | `tx/erc20.ts` | `transferFrom` em que o dono dos fundos é um terceiro e o destino é o **próprio remetente** | PERIGO → **ATENÇÃO**, com explicação do risco (exige permissão do terceiro; pode fazer parte de golpe de "reembolso"). Nunca BAIXO. Terceiro → destino desconhecido continua PERIGO |
| S3 | `heuristics/human-shield.ts` (`addressesInText`, `chainIdInText`, `textWalletIndicators`), `heuristics/synthesis.ts` | Carteiras citadas em mensagens e comunicados são conferidas contra o registro. A rede só é considerada quando está explícita (chainId ou nome); ambígua ou ausente não é presumida | Mensagem com carteira não registrada: ABSTÉM → **ALERTA** (indício médio TEC-CARTEIRA-NAO-REGISTRADA). Carteira cancelada ou imitação: indício alto (PERIGO). Carteira em outra rede: indício médio. Carteira oficial: só informativa, sem transformar a mensagem em OK |
| S4 | `heuristics/human-shield.ts` (SE-CRED-01) | Vocabulário de credenciais ampliado: códigos de N dígitos, código recebido/enviado por SMS, OTP, 2FA, códigos de acesso, autenticação e confirmação, frase ou palavras de recuperação, chave de recuperação. Verbos de pedido ampliados ("me passa", "diga", "leia", "preciso que", etc.) e negações ampliadas ("ninguém", "não passe", "não envie"…) | Pedido de "código de seis dígitos que chegou por SMS" passa a ser pedido de credencial (alta). Avisos educativos continuam suprimidos |
| S5 | `heuristics/synthesis.ts`, `heuristics/human-shield.ts` (`signingRequest`) | Transação INDETERMINADA acompanhada de pedido **efetivo** de assinatura ou autorização (não negado e não descrição de golpe de terceiros) | ABSTÉM → **ALERTA**. O estado técnico continua INDETERMINADO, sem pedido continua ABSTÉM e nunca resulta em OK |
| C1 | `trust/subjects.ts` (`presentationEquivalent`), `trust/verify.ts`, `tools/dataset/ep03-adapter.ts`, `apps/web/src/result-view.tsx` | Novo estado de correspondência `NORMALIZED_EQUAL`: o texto recebido difere do oficial **só** em sequências de espaço, tabulação, quebra de linha ou espaço não separável. Os bytes do manifesto, os hashes, a assinatura e a busca por hash de texto não mudam | Comunicado oficial com quebras de linha diferentes: UNRECOGNIZED/DIFFERENT → **RECOGNIZED/NORMALIZED_EQUAL**. Qualquer diferença de letras, dígitos, pontuação, links, caixa, acentos ou caracteres invisíveis continua DIFFERENT |
| C3 | `heuristics/human-shield.ts` (`THIRD_PARTY_SCAM`) | Uma frase que **descreve golpe de terceiros** (termo de falsidade/golpe + verbo de pedido na terceira pessoa ou no gerúndio) não conta como pedido do emissor nas regras negáveis | "Mensagens falsas pedindo assinatura…" deixa de gerar pressão para assinar. Um pedido direto na mesma frase ("devido a fraudes, confirme sua senha") continua detectado |

## Transformações de texto permitidas e rejeitadas (C1)

| Permitida (equivalência de apresentação) | Rejeitada (divergência) |
|---|---|
| CRLF→LF e trim das extremidades (já na v1.0, `normalizeText`) | Remoção ou inserção de espaço entre caracteres não brancos |
| Sequências de espaço, tabulação, quebra de linha, \f, \v e NBSP contadas como um espaço | Caracteres de largura zero e outros invisíveis |
| — | Diferença de caixa, acento ou pontuação |
| — | Link, número ou palavra diferente |

## Políticas preservadas (não alteradas para concordar com o gabarito)

- Comparação **exata** de URL (parâmetros `utm_*` continuam não reconhecidos).
- `approve(0)` para spender desconhecido continua ATENÇÃO.
- Mensagem neutra só com link oficial continua ABSTÉM (texto não autenticado não vira OK).
- Abstenção sem evidência suficiente; INDETERMINADO nunca vira OK; quatro dimensões separadas; autoridade criptográfica fixada; revogação e rollback.
