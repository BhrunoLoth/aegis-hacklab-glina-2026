# Transaction Guard (D04) — regras de decodificação e risco

Implementação: `packages/core/src/tx/erc20.ts` (+ `tx/guard.ts` com o registro autenticado).

**Princípios:**
- **Decodificar não é executar nem simular.** Não há chamada EVM, RPC, transmissão nem carteira conectada.
- **Metadados confiáveis vêm só do registro assinado e verificado:** entradas `token` (endereço, rede, símbolo, nome, decimais), `spender` (endereço, rede, tetos por token) e `wallet`. Símbolo e decimais nunca são lidos da transação submetida.
- **Escopo:** `transfer`, `approve` (incluindo `approve(0)`) e `transferFrom`. Fora dele, o resultado é INDETERMINADO.
- **Reconhecer um seletor não comprova o comportamento** de um contrato desconhecido.

## Validações (qualquer falha → INDETERMINADO)

| Item | Regra |
|---|---|
| Rede | `chainId` inteiro positivo; o token precisa estar registrado **na mesma rede** |
| Endereços | 0x + 40 hex; caixa mista exige checksum EIP-55 |
| Valor nativo | inteiro decimal, até 78 dígitos |
| Calldata | hex com número par de dígitos, seletor de 4 bytes, no máximo 4 + 32×8 bytes |
| Parâmetros | número exato de palavras de 32 bytes por função; endereço com 12 bytes superiores nulos |

## Tipos de operação e risco

| Operação | Condição | Risco |
|---|---|---|
| **Transferência imediata** (`transfer`) | destino = carteira registrada ativa | BAIXO |
| | destino não registrado | ATENÇÃO |
| | destino = carteira revogada | PERIGO |
| | valor zero (padrão de envenenamento) | no mínimo ATENÇÃO |
| **Concessão de autorização futura** (`approve` > 0) | valor ≥ 2^255 (ilimitado) e spender desconhecido ou revogado | **PERIGO** |
| | ilimitado e spender registrado ativo | **no mínimo ATENÇÃO** |
| | finito, spender registrado, até o teto do token | BAIXO |
| | finito acima do teto, ou spender sem teto para o token | ATENÇÃO |
| | finito, spender desconhecido | ATENÇÃO (revogado → PERIGO) |
| **Revogação de autorização** (`approve(0)`) | spender registrado ativo | BAIXO |
| | spender desconhecido (contexto incompleto) | ATENÇÃO (não é baixo automático) |
| **Uso de autorização existente** (`transferFrom`) | `from` = remetente da transação | ATENÇÃO |
| | `from` ≠ remetente (terceiro movendo fundos) e destino não registrado | PERIGO |
| | destino revogado | PERIGO |
| **Indeterminada** | seletor desconhecido, contrato não registrado, rede divergente, parâmetros inválidos, registro indisponível | INDETERMINADO |

**Agravantes:**
- Valor nativo maior que zero numa chamada ERC-20 impede o risco BAIXO.
- Registro expirado: BAIXO passa a ATENÇÃO.

Cada resultado traz: rede, contrato, função, seletor, parâmetros, remetente, destinatário ou spender (conhecido ou não), valor bruto e formatado em pt-BR com os decimais confiáveis, permissão (CONCEDIDA, REVOGADA ou UTILIZADA), efeito, resumo de 1–2 frases, justificativas e orientação.

**Mapeamento para o dataset ep03-v1.0:** CONFORME → BAIXO, ATENCAO → ATENÇÃO, PERIGO → PERIGO, INDETERMINADO → INDETERMINADO.

**Limitações:**
- Não detecta contratos maliciosos que imitem um token registrado em outro endereço; esses resultam em INDETERMINADO.
- Não cobre Permit/Permit2, multicall nem proxies.
- Reconhecer o contrato não garante que a operação seja financeiramente adequada.

## rules-v1.1 (EP-03.1)

Detalhes em `docs/human-shield/CHANGELOG_rules-v1.0_v1.1.md`. A tabela acima descreve a v1.0, preservada no commit 344487d.

| Operação | Condição nova | Risco |
|---|---|---|
| `transfer` | destino não registrado que **imita** carteira ou contrato registrado (6+4 hex) | PERIGO |
| `approve` > 0 | spender não registrado que imita carteira ou contrato registrado | PERIGO |
| `approve(0)` | spender que imita endereço registrado | ATENÇÃO (com aviso; revogação não amplia risco) |
| `transferFrom` | destino imita endereço registrado | PERIGO |
| `transferFrom` | fundos de terceiro para o **próprio remetente** (destino não registrado) | ATENÇÃO (antes PERIGO); nunca BAIXO |
