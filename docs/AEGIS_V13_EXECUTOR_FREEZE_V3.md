# Congelamento v3 do executor v13 (candidato · tag pendente de aprovação)

- **Data:** 04/12/2026, depois do aceite técnico do ambiente de referência e antes de qualquer caso do benchmark v13.
- **Estado:** **candidato.** O manifesto confere com a árvore, mas a tag `eval-v13-executor-frozen-v3` **só será criada depois da aprovação expressa do participante**, que é a pré-condição `tag-v3-aprovada` em `tools/dataset/v13/final.ts`.
- **Congelamentos anteriores preservados:**
  - `eval-v13-executor-frozen` (`docs/EVAL_V13_EXECUTOR_FREEZE.md`);
  - `eval-v13-executor-frozen-v2` (`docs/AEGIS_V13_EXECUTOR_FINAL_FREEZE.md`). Esse manifesto continua conferindo com o conteúdo da própria tag (teste `v13-freeze.test.ts`).
- **Protocolo:** `ep03-eval-protocol/1.2` (emenda `AEGIS-V13-EMENDA-1`), sem alteração. Rules-v1.3 intacta (commit `0f77322`).

## Ambiente de referência aprovado (aceite técnico)

| Artefato | Valor |
|---|---|
| ZIP auditado | `bfc9f549e7d891cfd20381e2ca2b2057a43cd253544171f136b74a33f5b893f0` (AEGIS_V13_REFERENCE_ENVIRONMENT_CANDIDATE_V1_1) |
| Fixture (bytes exatos, custódia privada) | `eabc12d7049a7ef1d3c9e3d4304a58bc0baf3b602cb85f12062431d8d471b1a8` |
| Declaração de capacidade | `bc9b26a9fc02b967987d7435f34337d011c57569b0950771d274b4b9390b4770` |
| Manifesto mapeado (privado) | 39.606 bytes · SHA-256 `51ec72c51e21ff3e3a0c8e61ff7666cdc51c92975a1bc141c18b282166b84a82` · keccak256 `0x761c66116ead47194f207af1f3ec197773eb26c084ad592059849b63c6d33dad` · 69 entradas · versão 1 |
| Relógio científico | `2031-04-08T12:00:00Z` |

O hash do fixture está em `APPROVED_REFERENCE_REGISTRIES` (`tools/dataset/v13/env.ts`), coberto por este manifesto.

## Mudanças em relação ao v2

| Arquivo | Mudança |
|---|---|
| `tools/dataset/v13/env.ts` | Registro aprovado (hash do fixture e do manifesto mapeado) |
| `tools/dataset/v13/final.ts` | `EXECUTOR_TAG_V3`, `checkExecutorFreezeV3` e `OFFICIAL_PRECONDITIONS`. O modo final recusa **antes de abrir a campanha** (nenhuma tentativa consumida) enquanto houver pré-condição pendente: revisão humana independente e aprovação da tag v3 |
| `tools/dataset/v13/reference-acceptance.ts` | Inalterado desde 73c41bb. Passa a integrar o congelamento |
| `tools/dataset/v13/reference-receipt.ts` | Novo: recibo de aceite técnico |
| `tools/test/v13-integration.test.ts`, `v13-freeze.test.ts`, `v13-reference-acceptance.test.ts` | Testes do bloqueio por pré-condições, do v2 preservado, do v3 candidato e do registro aprovado |

## SHA-256

```
d02b3bcb77af8c181452d0c1597235533dbc5a6c1b36776c1c2d84e06329766a  tools/dataset/v13/contract.ts
d3d33b583d7d3b3b0095f57672299eda629129c7a1362523fed9e08adc42b476  tools/dataset/v13/score.ts
7af497890d360533f04dc5c8e345ce5714202abb80e746726bc3216c19f07ef2  tools/dataset/v13/metrics.ts
249960a8e430dcfcb4386bb433c730b5595a43f8c8be45c490412be79718617b  tools/dataset/v13/campaign.ts
29b3a60c7c033534a31ecd8fd498ff5d53148829efc0dad489ed9c161d0aee00  tools/dataset/v13/env.ts
d966eb05952bc71c9280d38fe088a86f1751e8bb3374d723aef8fcabda8b7719  tools/dataset/v13/final.ts
02a82c6b38d3e5a8872bd9433f8cd873e33c716f69600c78c3010133b08df7d8  tools/dataset/v13/inventory.ts
4bc0c09bda5ea578a037bdbca96c752d90fd8c801597b915c167ffab3f211cdc  tools/dataset/run-eval-v13.ts
ce100e3f2b936ad0f5dbe7923de86b7b770e64eed18d5a6bb35749d13398e7de  tools/dataset/run-eval.ts
247089a1c6fbac57137ea12b049f97065b87205a4e7d496e40c3bdc1e4d8060a  tools/dataset/ep03-adapter.ts
60fd419f355d9c77d9eab88fd19c6deba5dbf2ba8fedc5e8146a8fd59b9c1b10  tools/dataset/ep03-env.ts
da6143d915029d800257f8eafbda1159a23877912bb2b26fcd5b1eabffaf0182  packages/core/src/trust/strict-json.ts
2811dd3a95f1238f76034f00592e23fcd2025ba350c127e4218c1524ff936d7c  packages/core/src/version.ts
6ba33d0e3f8edfe9bd6a342f2cc2d916007904841e43442bca6944b47bf14457  docs/v13/AEGIS_EVAL_V13_SCHEMA.json
449f1083ae3b005898d8284568886fb167664c4e2e07df49c369c5ea9cb42bfe  docs/v13/AEGIS_EVAL_V13_METHODOLOGY.md
aeb134252a8a0a3b0e93463144221cdd2df586e57e23b757094622ba5b43fefa  docs/v13/AEGIS_EVAL_V13_LABELING_GUIDELINES.md
057cdd90e14fa00b3f4d71edccc2bd0aaab061a52f14c066dd7495f964670568  docs/v13/AEGIS_EVAL_V13_PROTOCOL_AUDIT.md
0c8d995c03b4b0314ff27d48f73269db87878e8ada289562a8680bf35053912d  docs/v13/AEGIS_EVAL_V13_EXECUTOR_INTEGRATION.md
a0112779f14a524ed8630ca575d16b41c895477c5b4a89e59a63f5d1f357bbb5  docs/v13/AEGIS_EVAL_V13_MANIFEST_TEMPLATE.json
5045592ce1ec6e5ba4cdb858406b6264ff06b1e9ae8237edddc32889b57bcfb9  docs/AEGIS_V13_PROTOCOL_AMENDMENT.md
29771ac89aeb73e6321f82cf9f3e59540e772d5c00d4241ee2eaa19fce8a7bd3  docs/EP03_EVALUATION_PROTOCOL_1.1.md
18a58eb5395578c55e6c142c0bde71d63665601f749a5e3a37925e8fbce464c2  docs/human-shield/CONGELAMENTO_rules-v1.3.md
20a5b2ae018fd39e4543ad189af1af1af66dd7620f738c6d71568a7f50f52386  package-lock.json
83c20169f8d815e7c2563f3e61a040f2f89c535189f98169215ecaac667989c9  package.json
8698f3a8047a8fc2a9113974400b1736410e4450f7cf02ee275e2b5c8bcec1ff  packages/core/package.json
bf5f0eea3284a009038cd5858f517b28b08176a9cb34d4d88e2a20b763764af9  datasets/ep03-v1.0/dev/registry_fixture.json
e4735c6de2f12e3d618d883848168ca70eb0e5cb8da0d37893710c005dbaa3b7  tools/test/v13-contract.test.ts
c719553cdd9e457ff914854080a99027dd2acf6ad4450555ed3c1ce1c9eda2be  tools/test/v13-integration.test.ts
be2c578c3fad9f838d726519f50e6590b4a27cd26e752356f2c87aec326896ff  tools/test/fixtures/v13-artificial.ts
52361b0c044b10abeeb37e61ca1c56b36bd35b0681ceac8f0fd90a04f44ff0be  tools/dataset/v13/reference-acceptance.ts
4dc91bd72f87456a9d4c6149f1d950f9db14b530aea5ea576f4ef20764d427c4  tools/dataset/v13/reference-receipt.ts
94231417668abee8877abc3b5a7e475fa2b0ab62cea7173679945f2ecd79e79b  tools/test/v13-reference-acceptance.test.ts
c840c32d06b5a6a64432c57fda91e4bda2d37be86da574ab3f03f8efbf1710f7  tools/test/v13-freeze.test.ts
```
