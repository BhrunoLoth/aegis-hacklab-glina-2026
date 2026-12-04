# Congelamento do executor da nova avaliação (rules-v1.3, ep03-eval-protocol/1.1)

- **Data:** 03/12/2026, antes de qualquer contato com o novo conjunto de avaliação.
- **Commit do executor congelado:** `5cb6aa105dc383157f67bda66cb6dab0abc0a3fa`.
- **Conferência:** `checkExecutorFreeze()` em `tools/dataset/run-eval-v13.ts`. O modo final recusa a execução se qualquer hash abaixo divergir.
- **Pendência declarada:** o schema do novo benchmark ainda não foi registrado. Registrá-lo é uma emenda versionada, que exige recongelar o executor (novo manifesto) **antes** de receber os casos.
- **Regras avaliadas:** rules-v1.3, conferida à parte pelos 14 hashes de `docs/human-shield/CONGELAMENTO_rules-v1.3.md`.

## SHA-256

```
4bc0c09bda5ea578a037bdbca96c752d90fd8c801597b915c167ffab3f211cdc  tools/dataset/run-eval-v13.ts
ce100e3f2b936ad0f5dbe7923de86b7b770e64eed18d5a6bb35749d13398e7de  tools/dataset/run-eval.ts
29771ac89aeb73e6321f82cf9f3e59540e772d5c00d4241ee2eaa19fce8a7bd3  docs/EP03_EVALUATION_PROTOCOL_1.1.md
a864b652b8e39515674e4ece63e512a00524aeeb155ee74199ca904668a26b1f  tools/dataset/fixtures-v13/artificial.jsonl
d8bbefa366606df3821496a1e4a2decd31b676c2fb763ff4eac329a2c7422322  tools/dataset/fixtures-v13/build-fixtures.ts
```
