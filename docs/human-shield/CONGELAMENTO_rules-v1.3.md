# Congelamento — rules-v1.3 (EP-03.3 Security Consistency)

- **Versão das regras:** rules-v1.3 (produto AEGIS v3.2).
- **Base:** rules-v1.2, commit `8a660c86bd0915a450b83884dbf7aea79c192819` (tag `rules-v1.2-frozen`, manifesto `CONGELAMENTO_rules-v1.2.md`). Versões anteriores: v1.1 (53857bc) e v1.0 (344487d).
- **Commit de congelamento da v1.3:** registrado em `docs/EP033_SECURITY_CONSISTENCY_REPORT.md` e na tag local `rules-v1.3-frozen`.
- **Mudanças:** `docs/human-shield/CHANGELOG_rules-v1.2_v1.3.md`.
- **Avaliação:** a v1.3 **não** foi avaliada em conjunto independente. Os casos R32-1..4 e AF-1..3 da auditoria são casos de desenvolvimento e regressão e não poderão ser usados como avaliação independente. As métricas científicas pertencem à v1.0.

Guarda automática: `tools/test/frozen-rules.test.ts` confere estes hashes na árvore atual e as versões v1.2, v1.1 e v1.0 contra os commits de congelamento.

SHA-256 dos arquivos congelados (rules-v1.3):

```
ae84c49c96f961e829df0aebc8dd5f179d5b1ca965fbb9b78a69ee8bf18107c7  packages/core/src/heuristics/human-shield.ts
39b568581aef3a95a28c9b96f2c9da23a847c2912fec220f6756146d467e0aac  packages/core/src/heuristics/synthesis.ts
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
