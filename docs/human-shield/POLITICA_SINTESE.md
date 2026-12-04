# Política de síntese (OK / ALERTA / PERIGO / ABSTEM)

Implementação: `packages/core/src/heuristics/synthesis.ts`. As quatro dimensões continuam separadas no resultado:
1. procedência institucional;
2. integridade, validade e frescor;
3. indícios de engenharia social;
4. risco da autorização financeira.

A síntese é **apenas uma recomendação de ação**.

**Significado das saídas:**
- **OK:** nada verificado contradiz a origem registrada. **Não** significa seguro.
- **ALERTA:** confirmar por um canal oficial antes de agir.
- **PERIGO:** não agir; sinais fortes de golpe ou de risco financeiro alto.
- **ABSTEM:** não há elementos verificáveis suficientes. Não é aprovação nem acusação.

**Severidade dos indícios:**
- Alta: credenciais, mudança de canal financeiro, pressão para assinar, link semelhante, subdomínio enganoso, link revogado, carteira semelhante, credenciais embutidas na URL.
- Informativa: link oficial.
- Média: os demais.

| Entrada | Regra |
|---|---|
| Link | RECOGNIZED → OK. UNRECOGNIZED → PERIGO se houver sinal técnico alto, senão ALERTA. REVOKED → ALERTA. INCONCLUSIVE → PERIGO (sinal alto), ALERTA (outro sinal) ou ABSTEM. INVALID e STALE → ALERTA |
| Carteira | Finalidade não informada → avaliada como envio de aporte (premissa explícita no resultado). RECOGNIZED → OK. REVOKED → PERIGO. UNRECOGNIZED → PERIGO com sinal alto (envenenamento ou texto de mudança de carteira), senão ALERTA. INCONCLUSIVE → ABSTEM (ou PERIGO com sinal alto) |
| Código + mensagem | RECOGNIZED (texto idêntico) → OK, mesmo com urgência. REVOKED ou UNRECOGNIZED (inclui código verdadeiro com texto divergente) → PERIGO com indício alto, senão ALERTA. Código malformado → avaliado como mensagem |
| Mensagem sem código | Texto idêntico a comunicado registrado → OK. Indício alto → PERIGO. Dois ou mais médios → ALERTA. Link não oficial → ALERTA. Demais casos (um indício médio sem link, nenhum indício, só link oficial) → ABSTEM |
| Transação | BAIXO → OK, ATENÇÃO → ALERTA, PERIGO → PERIGO, INDETERMINADO → ABSTEM. O contexto textual só **eleva**: indício alto → PERIGO; dois ou mais médios → ALERTA |

**Tratamento de abstenções na avaliação** (definido antes de qualquer resultado de avaliação):
- Detecção positiva = ALERTA ou PERIGO.
- ABSTEM em caso malicioso = **não detecção** na taxa global.
- Sensibilidade e especificidade são reportadas também condicionadas a casos sem abstenção, com denominadores explícitos.

**Ajustes feitos no conjunto de desenvolvimento** (registro de transparência):
- SE-URG-01 deixou de disparar com “hoje” isolado, só com “hoje” ligado a prazo (DEV-06: “a partir de hoje”).
- Teste de mutação revelou falta de cobertura para “termo de credencial sem pedido”; adicionado teste (sem mudar a regra).

## rules-v1.1 (EP-03.1)

A política acima é a v1.0 (commit 344487d). Mudanças na v1.1:
- **Mensagem com carteira** não confirmada pelo registro → no mínimo ALERTA (análogo a link não oficial).
- **Transação** INDETERMINADA + pedido efetivo de assinatura no contexto → ALERTA. Sem pedido → ABSTÉM. Nunca OK.
- **Código + mensagem** com texto `NORMALIZED_EQUAL` (só espaçamento diferente) → RECOGNIZED → OK.

## rules-v1.2 (EP-03.2)

Detalhes em `CHANGELOG_rules-v1.1_v1.2.md`.
- **Comunicado autêntico** (código reconhecido ou texto idêntico): continua RECONHECIDO. A recomendação considera o estado ATUAL das referências:
  - carteira cancelada usada como instrução ou autorização → PERIGO;
  - carteira cancelada sem contexto, ou link cancelado → ALERTA;
  - aviso coerente com o registro → não eleva.
- **Carteira reconhecida:** o contexto com sinal forte eleva (sem compensação).

## rules-v1.3 (EP-03.3)

Comunicado autêntico:
- pedido para revelar ou transmitir segredo → PERIGO;
- pedido de credencial ambíguo → ALERTA;
- pressão para assinar → no mínimo ALERTA;
- login em canal oficial e aviso educativo → não elevam.

Vale sempre o mais grave entre os pisos. A recomendação explica que o comunicado corresponde ao registro, mas a ação pedida tem risco.
