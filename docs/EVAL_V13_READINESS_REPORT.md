# Prontidão da nova avaliação (rules-v1.3)

- **Data:** 03/12/2026, noite (BRT).
- **Situação:** protocolo pré-registrado e executor congelado. **Nenhum caso de avaliação foi acessado**:
  - nem o novo conjunto reservado;
  - nem o conjunto reservado original.

  A execução final depende de autorização separada **e** do schema aprovado do benchmark.

## 1. Entregas

| Item | Onde | Commit / tag |
|---|---|---|
| Protocolo `ep03-eval-protocol/1.1` | `docs/EP03_EVALUATION_PROTOCOL_1.1.md` | `a005652` |
| Executor novo | `tools/dataset/run-eval-v13.ts` | `a005652` (tipagem do teste em `5cb6aa1`) |
| Fixtures artificiais (21) e gerador | `tools/dataset/fixtures-v13/` | `a005652` |
| Testes | `tools/test/eval-v13.test.ts` (13) | `df4850c` |
| Congelamento por commit e SHA-256 | `docs/EVAL_V13_EXECUTOR_FREEZE.md` | `df4850c`, tag `eval-v13-executor-frozen` |
| Executor original | `tools/dataset/run-eval.ts` | **Inalterado** (teste com `git diff --quiet`) |

## 2. O que foi pré-registrado (resumo do protocolo)

- **Primárias:**
  1. falsa tranquilização;
  2. sensibilidade global;
  3. especificidade nas duas formas;
  4. alertas inadequados em legítimos.
- **As 16 métricas da 1.0 são mantidas**, calculadas pela mesma função importada.
- **Abstenção:** nunca conta como detecção e entra nos denominadores globais. As condicionais são sempre mostradas junto com as globais.
- **Acrescentado na 1.1:**
  - concordância dos **parâmetros de ABI** (`to`, `from`, `spender`, `amount`), com endereço normalizado e quantia como inteiro;
  - **justificativa**: J1–J3 automáticos e J4 manual, fora das métricas automáticas;
  - **estratos** por cenário-chave, tipo de entrada e dificuldade (n < 5 só descritivo);
  - FP em avisos educativos e OK em ambíguos.
- **Intervalos:** Wilson 95% e nenhum teste de hipótese. A comparação com a v1.0 é só descritiva.
- **Tentativas:**
  - execução única;
  - registro de toda tentativa (só por acréscimo);
  - falha técnica invalida a execução inteira, com até 2 novas tentativas com o mesmo hash;
  - conjunto inválido é recusado inteiro.

## 3. Modo final e bloqueios

O modo final exige:
- a confirmação literal `AUTORIZO A AVALIACAO V13`;
- a referência da autorização;
- o hash do arquivo;
- o **schema aprovado** registrado;
- a rules-v1.3 íntegra (14 hashes e `RULES_VERSION`);
- o executor congelado;
- nenhuma execução concluída anterior.

**Hoje o registro de schemas contém só `fixture-artificial/1`**, recusado no modo final, e um teste confere isso.

## 4. Achado durante a preparação (com fixtures, antes de qualquer caso)

- **O que aconteceu:** a primeira versão da concordância de parâmetros comparava todas as chaves do gabarito. Nas fixtures derivadas do DEV, isso dava 2/6 só por causa de campos de apresentação (`amount_human`, `selector`).
- **Correção:** a regra foi fixada para comparar só os parâmetros de ABI e está registrada no §6 do protocolo.
- **Por que isso não compromete o pré-registro:** a decisão é anterior ao congelamento e a qualquer contato com o conjunto novo.

## 5. Próximos passos, que dependem de terceiros ou de autorização

1. A frente de avaliação entrega o **schema e o manifesto** (quantidade, padrão de ids, origem e independência), sem os casos.
2. Emenda: registrar o schema em `SCHEMAS`, testar com fixtures no novo formato e **recongelar** o executor (novo manifesto e tag).
3. O participante informa o sha256 do arquivo e autoriza a execução única.
4. O resultado bruto vai num commit separado **antes** da análise. Depois vem o relatório com todos os erros e a comparação descritiva com a v1.0.

## 6. Limitações

- **Fixtures:** derivadas do DEV público. Os números produzidos com elas **não são métricas**.
- **Schema:** o do benchmark é desconhecido. O corpo dos casos é validado hoje pelo schema ep03-v1.0 e pode precisar de emenda.
- **J4:** depende de revisão humana.
- **Independência e tamanho da amostra:** dependem do benchmark.
