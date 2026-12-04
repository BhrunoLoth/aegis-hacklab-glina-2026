# Changelog — rules-v1.1 → rules-v1.2 (EP-03.2 Trust Consistency)

- **Base:** rules-v1.1, commit `53857bc` (tag `rules-v1.1-frozen`).
- **Nova versão:** rules-v1.2, commit `8a660c86bd0915a450b83884dbf7aea79c192819` (tag `rules-v1.2-frozen`). **Não avaliada no conjunto reservado.**

**Princípio:** quatro dimensões de segurança, nenhuma compensa a outra. A autenticidade histórica de um comunicado é preservada; o estado atual das referências e a recomendação de ação são tratados à parte.

## Causa raiz do R31

Em `synthesis.ts` (v1.1), dois caminhos devolviam OK **incondicionalmente**:
- `code_message` com procedência `RECOGNIZED`;
- `message` com texto idêntico a um comunicado (`EQUAL`).

Indícios calculados (inclusive `TEC-CARTEIRA-CANCELADA`, de severidade alta) eram exibidos, mas não participavam da decisão. A autenticidade da procedência neutralizava a revogação posterior.

## Auditoria dos caminhos de síntese

| Caminho | v1.1 | Risco de compensação | v1.2 |
|---|---|---|---|
| `code_message` RECOGNIZED | OK incondicional | **Sim** (R31) | OK só se nenhuma referência atual contradiz a orientação (`authenticatedFloor`) |
| `message` idêntica a comunicado | OK incondicional | **Sim** (R31) | Mesmo piso aplicado às carteiras e aos links do texto |
| `wallet` RECOGNIZED | OK incondicional | **Sim**: pressão forte no contexto (ex.: pedido de senha) era ignorada | `maxOut(OK, piso dos indícios do contexto)` |
| `url` RECOGNIZED | OK | Não (não há texto) | Inalterado |
| `tx` | `maxOut(risco, piso do contexto)`; INDETERMINADO + pedido → ALERTA | Não | Inalterado |
| `code_message` REVOKED, UNRECOGNIZED, INCONCLUSIVE | Já elevam por indícios | Não | Inalterado |
| Atualidade local não confirmada | OK com ressalva | Não: OK é neutro ("nada contradiz") e a ressalva é obrigatória na interface | Inalterado (invariante documentado e testado) |

## Mudanças

| ID | Arquivo | Mudança |
|---|---|---|
| R31-a | `heuristics/human-shield.ts` | Nova função `walletRole(texto, endereço)`, que analisa só as frases que citam a carteira. **Aviso/revogação** (desativada, cancelada, anterior, "não envie", revogue…) prevalece; depois **autorização** (aprove, autorize, assine…); depois **instrução de pagamento** (envie, transfira, aportes, use…). Sem verbo relevante = **menção** (contexto insuficiente) |
| R31-b | `heuristics/human-shield.ts` | `TEC-CARTEIRA-CANCELADA` passa a ter gravidade conforme o papel: instrução ou autorização → **alta**; menção → **média**; aviso coerente com o registro → `TEC-CARTEIRA-CANCELADA-AVISO`, **informativa** |
| R31-c | `heuristics/synthesis.ts` | Novo `authenticatedFloor` para conteúdo autêntico. Carteira cancelada usada como instrução ou autorização → **PERIGO**; carteira cancelada sem contexto ou link do texto cancelado → **ALERTA**; avisos informativos não elevam. Indícios textuais (palavras do próprio emissor, já autenticadas) não elevam |
| C-1 | `heuristics/synthesis.ts` | Carteira RECOGNIZED: `maxOut(OK, shieldFloor(contexto))`. A procedência não neutraliza pressão forte |

## Comportamento esperado

| Situação | v1.1 | v1.2 |
|---|---|---|
| Comunicado reconhecido que instrui pagamento para carteira revogada depois | OK | **PERIGO** (procedência continua RECONHECIDA) |
| Comunicado reconhecido com carteira válida | OK | OK |
| Mensagem educativa "a carteira X foi desativada; não envie" (X revogada) | PERIGO (sinal alto) | Sem sinal alto; não é PERIGO |
| Mensagem "envie o aporte para X" (X revogada) | PERIGO | PERIGO |
| Mensagem só com o endereço revogado | PERIGO | **ALERTA** (incerteza preservada) |
| Carteira reconhecida + "confirme sua senha" no contexto | OK | **PERIGO** |
| `approve(0)` ao contrato registrado | OK | OK |
| Transação indeterminada com contexto tranquilizador | ABSTÉM | ABSTÉM (nunca OK) |

## Não alterado

URL exata, `approve(0)` para spender desconhecido (ATENÇÃO), mensagem só com link oficial (ABSTÉM), autoridade fixada, revogação, rollback e normalização C1. Não há pontuação agregada.
