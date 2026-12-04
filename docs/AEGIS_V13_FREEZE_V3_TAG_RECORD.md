# Registro da tag `eval-v13-executor-frozen-v3`

- **Autorização:** participante, 04/12/2026 (mandato "Final Scientific Freeze & Release Authorization Gate").
- **Tag (anotada):** `eval-v13-executor-frozen-v3` → objeto da tag `d82b29dac4dc3115c2ed6dd562ca2e8ae62bc673`.
- **Commit congelado:** `e57583977e84a66a2124136b5af48bbb18f07c99`. É o commit em que o manifesto `docs/AEGIS_V13_EXECUTOR_FREEZE_V3.md` e os 33 arquivos aprovados coincidem.

## Conferências antes da tag

| Verificação | Resultado |
|---|---|
| Árvore limpa | sim (HEAD `84c6811c9746ec3b9fda7e7b6c37e16724ac8b68`, sem alterações de conteúdo) |
| 33 hashes do manifesto no commit `e575839` | 33/33 conferem |
| Os mesmos 33 arquivos e o manifesto em HEAD | idênticos ao commit `e575839` |
| rules-v1.3 | íntegra (`frozen-rules.test.ts`; tag `rules-v1.3-frozen` → `0f77322066167a1eb6cf329fbd9dade9e35cd93b`) |
| Congelamentos anteriores | `eval-v13-executor-frozen` → `df4850c340b073ba2c96ba2724486b7e9d10365d`; `eval-v13-executor-frozen-v2` → `603a3afabd222b1dfbeec4347955903b9254b58b`. O manifesto v2 confere com o conteúdo da própria tag. Nenhuma tag foi movida |
| Ambiente de referência aceito | fixture `eabc12d7049a7ef1d3c9e3d4304a58bc0baf3b602cb85f12062431d8d471b1a8` e manifesto mapeado `51ec72c51e21ff3e3a0c8e61ff7666cdc51c92975a1bc141c18b282166b84a82`, ambos conferidos nos bytes em custódia privada |

## Conferência depois da tag

O conteúdo versionado na tag foi lido de novo com `git show eval-v13-executor-frozen-v3:<arquivo>`: **33/33 conferem**.

## O que a tag NÃO autoriza

- Geração do benchmark.
- Execução oficial.
- Dispensa da revisão humana independente.
- Alteração das regras.
- Exposição dos bytes privados.

**O bloqueio metodológico continua no código congelado.** `OFFICIAL_PRECONDITIONS` em `tools/dataset/v13/final.ts` mantém pendentes:
- `revisao-humana-independente`;
- `tag-v3-aprovada`.

O valor da segunda é um literal congelado. A aprovação da tag fica registrada **neste documento**, sem alterar arquivos congelados. Para liberar a execução oficial no futuro, será preciso:
1. a revisão humana independente;
2. um novo congelamento (v4) que atualize os dois estados.

Até lá, o modo final recusa a execução antes de abrir a campanha, e nenhuma tentativa é consumida.
