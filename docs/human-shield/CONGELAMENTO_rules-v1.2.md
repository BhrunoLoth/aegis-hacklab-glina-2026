# Congelamento — rules-v1.2 (EP-03.2 Trust Consistency)

- **Versão das regras:** rules-v1.2 (produto AEGIS v3.2).
- **Base:** rules-v1.1, commit `53857bc9fc26e1a367f00088d0cb995026b7a559` (tag `rules-v1.1-frozen`, manifesto `CONGELAMENTO_rules-v1.1.md`). rules-v1.0 em `CONGELAMENTO.md` (commit 344487d).
- **Commit de congelamento da v1.2:** registrado em `docs/EP032_TRUST_CONSISTENCY_REPORT.md` e na tag local `rules-v1.2-frozen`.
- **Mudanças:** `docs/human-shield/CHANGELOG_rules-v1.1_v1.2.md`.
- **Avaliação:** a v1.2 **não** foi avaliada no conjunto reservado; as métricas científicas pertencem à v1.0. Uma nova avaliação independente depende de autorização separada.

Guarda automática: `tools/test/frozen-rules.test.ts` confere estes hashes na árvore atual, os da v1.1 contra o commit 53857bc e os da v1.0 contra o commit 344487d.

SHA-256 dos arquivos congelados (rules-v1.2):

```
849f58735e5b9c6a26d9e126a638e173aef8aeed7e06ffec56612445d7bd1dea  packages/core/src/heuristics/human-shield.ts
aeaeacf393712e31becf7b31db2c0c931244e97780c4ed687c81d755951a56af  packages/core/src/heuristics/synthesis.ts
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
