# Congelamento — rules-v1.1 (EP-03.1 Security Hardening)

- **Versão das regras:** rules-v1.1 (produto AEGIS v3.2).
- **Base:** rules-v1.0, commit `344487d168d6d72c604d3b0aeaec7814f74bf2a6` (preservada em `CONGELAMENTO.md` e na tag local `rules-v1.0-frozen`).
- **Commit de congelamento da v1.1:** registrado em `docs/EP031_SECURITY_HARDENING_REPORT.md` (um arquivo não pode conter o hash do próprio commit).
- **Mudanças:** `docs/human-shield/CHANGELOG_rules-v1.0_v1.1.md`.
- **Avaliação:** a v1.1 **não** foi avaliada no conjunto reservado. Qualquer reexecução com os mesmos 40 casos será diagnóstica e não independente.
- O executor original (`tools/dataset/run-eval.ts`, sha256 `ce100e3f…`) não foi alterado e certifica só a v1.0: na árvore v1.1, o modo final recusa a execução.

Guarda automática: `tools/test/frozen-rules.test.ts` confere estes hashes na árvore atual e os 13 hashes da v1.0 contra o commit 344487d.

SHA-256 dos arquivos congelados (rules-v1.1):

```
0cf5dfc80dd08386d86e09e97177fdcd55460aa0995e1df803568cac6de49899  packages/core/src/heuristics/human-shield.ts
49c5fc93750a1119871d431ecec81655698823e0aee8ca8c15457fdc6e0414c0  packages/core/src/heuristics/synthesis.ts
db3b1beea4c2cb6129be0ca2e0ce55f2de3bed5679bc3824fbee45ebd63a7f7c  packages/core/src/tx/erc20.ts
75b35e8d3a8f2ef80d42bef1e63d0e564dc9f9c8616ce492f4372202363d7df9  packages/core/src/tx/guard.ts
db016467f7356fdfb9f7889f40eb470c1ceef957f10f50c84e6c23b4e27abe4d  packages/core/src/tx/lookalike.ts
b69e31f1c6ce78c1b57b82c198e6868959458f19b0f89d41ee44871a62fd2183  packages/core/src/trust/verify.ts
41668107199f01f16e2130066bcea58cb54fa101becfbd618c4eac9af03cdc16  packages/core/src/trust/subjects.ts
4107c19e5ec07a14262f56d4203146d09b6c8d2b62ca4c6ed4591a2c5100c988  packages/core/src/trust/schema.ts
e1ca2c0617f3338a29bd5d0455c79b7c4125d4f31ab555d6451dcbfb9f43c40c  packages/core/src/trust/url.ts
da6143d915029d800257f8eafbda1159a23877912bb2b26fcd5b1eabffaf0182  packages/core/src/trust/strict-json.ts
0d57f6daba1a5bba46e5948ed49110fd3095914a3c013898f3fcc912899725dc  packages/core/src/trust/issue.ts
247089a1c6fbac57137ea12b049f97065b87205a4e7d496e40c3bdc1e4d8060a  tools/dataset/ep03-adapter.ts
60fd419f355d9c77d9eab88fd19c6deba5dbf2ba8fedc5e8146a8fd59b9c1b10  tools/dataset/ep03-env.ts
99251e9799f8f64e7ce28186957ed8c7b3e0fe9f08fcd77b8621a9d5f3dd8a4b  tools/dataset/run-dev.ts
```
