# Integração do dataset ep03-v1.0 (somente desenvolvimento)

**Origem:** pacote `AEGIS_EP03_DEV_ONLY_v1.0.zip` fornecido pelo participante em 03/12/2026. Os arquivos de `dev/` são cópias **byte a byte**, conferidas com `DEV_ORIGINAIS.sha256` (teste `tools/test/dataset-dev.test.ts`). Manifesto do ZIP de origem informado: `f79493a4c25b68028089736a79da9c8c6851e9b6c38c30c4e430ef844a413696`.

**Isolamento:**
- Os 40 casos de avaliação **não estão** neste repositório e não foram acessados, buscados nem regenerados.
- Um teste falha se aparecer qualquer identificador `EVAL-` em `datasets/`.
- A demo Aurora (`apps/web/public/registry`) não foi alterada.

## Ambiente de teste separado (`tools/dataset/ep03-env.ts`)

- O `registry_fixture.json` (não assinado) é convertido num manifesto `aegis.manifest/v1` e **assinado pelo núcleo existente** (`signRegistry`) com autoridades de teste próprias (`aegis-ep03-dataset-test-only:*`).
- Relógio fixo em `evaluation_clock` e checkpoint isolado por consulta.
- Controles de assinatura, validade, rede e rollback são os de produção.

**Mapeamentos fixture → manifesto** (decisões do adaptador, não do gabarito):

| Campo do fixture | Manifesto |
|---|---|
| `entryId` (U1, W1…) | minúsculas (u1, w1…) |
| URL sem `validUntil` (revogada) | `validUntil` = `expiresAt` do registro |
| `revokedAtVersion` | `revokedAt` = `issuedAt` do registro (o fixture não informa o instante) |
| carteira `role` | `label`; `uses: ["deposit"]` (todas descritas como carteiras de aportes) |
| spender `allowanceCeiling` | `allowanceCeilings` (chaves em minúsculas) |
| token | entrada `token` (símbolo, nome, decimais assinados) |
| comunicado | `title` = “Comunicado Cn”; `publishedAt` = `issuedAt`; canal sms ou email |

## Adaptador (`tools/dataset/ep03-adapter.ts`)

- Usa **apenas** `input_type` e `input`.
- Campos de gabarito (`label`, `label_rationale`, `expected`, `tags`, `scenario`, `difficulty`, `origin`) nunca chegam ao classificador. Há teste que altera o gabarito e confirma saída idêntica.
- Carteira sem finalidade informada é avaliada como envio de aporte; a premissa aparece no resultado.

**Alfabeto de códigos:** o produto aceita o alfabeto Crockford (inclui 0 e 1, com O→0 e I/L→1 na digitação). O fixture declara um subconjunto (sem 0/1), e todos os códigos do fixture são válidos no produto.

**Execução no dev:** `node tools/dataset/run-dev.ts`. É **desenvolvimento**, não avaliação; o resultado não é métrica de eficácia.
