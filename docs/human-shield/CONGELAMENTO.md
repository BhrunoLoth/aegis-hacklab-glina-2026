# Congelamento das regras e adaptadores (EP-03)

- **Commit de congelamento:** `344487d168d6d72c604d3b0aeaec7814f74bf2a6` (03/12/2026).
- **Árvore do commit:** `b1ad54d9cae533bf3d52e7a3f72dbf59325e852a`.
- **Dataset de desenvolvimento usado:** ep03-v1.0, DEV-01 a DEV-20 (`dev.jsonl` sha256 `e929c83bb84fa6cebd3ecd2e4746c076ff1a039c020f92c5e3ddcf5f2caa0ccf`).
- **Conjunto de avaliação:** não recebido, não acessado. A avaliação depende de autorização separada.

Qualquer alteração nestes arquivos depois do congelamento invalida a avaliação. Se uma revisão for indispensável depois de ver os resultados, uma nova avaliação será executada e identificada explicitamente, preservando os resultados anteriores.

SHA-256 dos arquivos congelados (no commit acima):

```
d97227954842d02fca8cceada6e59601db0c56c6ce2aec48263bef35c2c8bdc6  packages/core/src/heuristics/human-shield.ts
b9dff04b075b1e6275c47183c46c62a75896aa0636d8707f20a195d1de0ef0c2  packages/core/src/heuristics/synthesis.ts
be9b1ca24f27dc5d8af9ce1b39af29c3817858709c6368f4855e25f02deb77e3  packages/core/src/tx/erc20.ts
75b35e8d3a8f2ef80d42bef1e63d0e564dc9f9c8616ce492f4372202363d7df9  packages/core/src/tx/guard.ts
af9256f0dd197b83b0ad463702b27b2aac26dd450ad43523a59eb976bf507631  packages/core/src/trust/verify.ts
44494ac85f4934089260f6b4718ab73465e4e6ec396e6351e947b098205cb6cb  packages/core/src/trust/subjects.ts
4107c19e5ec07a14262f56d4203146d09b6c8d2b62ca4c6ed4591a2c5100c988  packages/core/src/trust/schema.ts
e1ca2c0617f3338a29bd5d0455c79b7c4125d4f31ab555d6451dcbfb9f43c40c  packages/core/src/trust/url.ts
da6143d915029d800257f8eafbda1159a23877912bb2b26fcd5b1eabffaf0182  packages/core/src/trust/strict-json.ts
0d57f6daba1a5bba46e5948ed49110fd3095914a3c013898f3fcc912899725dc  packages/core/src/trust/issue.ts
abddeec4e53f7fed9fe1e776fe33ff3d687b79194846a50899be8592e6c97ce3  tools/dataset/ep03-adapter.ts
60fd419f355d9c77d9eab88fd19c6deba5dbf2ba8fedc5e8146a8fd59b9c1b10  tools/dataset/ep03-env.ts
99251e9799f8f64e7ce28186957ed8c7b3e0fe9f08fcd77b8621a9d5f3dd8a4b  tools/dataset/run-dev.ts
```

Verificação: `git show 344487d:<arquivo> | sha256sum` ou `git diff 344487d -- <arquivo>` (vazio = inalterado).
