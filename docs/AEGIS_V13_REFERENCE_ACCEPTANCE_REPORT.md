# Relatório de aceite técnico: ambiente de referência v13 (candidato v1.1)

**Data:** 04/12/2026.

**Veredito técnico:** **ACEITO.**

O aceite técnico **não equivale** a revisão humana independente da referência nem dos rótulos.

## 1. Identidade dos artefatos (bytes auditados)

| Artefato | SHA-256 | Conferência |
|---|---|---|
| ZIP `AEGIS_V13_REFERENCE_ENVIRONMENT_CANDIDATE_V1_1.zip` | `bfc9f549e7d891cfd20381e2ca2b2057a43cd253544171f136b74a33f5b893f0` | igual ao informado pelo coordenador |
| Fixture `AEGIS_V13_REFERENCE_REGISTRY.json` (21801 bytes) | `eabc12d7049a7ef1d3c9e3d4304a58bc0baf3b602cb85f12062431d8d471b1a8` | igual |
| Declaração de capacidade | `bc9b26a9fc02b967987d7435f34337d011c57569b0950771d274b4b9390b4770` | igual |
| Schemas do fixture e da declaração | `982ab3d9…` e `9694c484…` | idênticos aos de `docs/v13-handoff/` |
| `SHA256SUMS` interno do ZIP | conferido | 19/19 OK |

**Procedimento:**
- O ZIP foi extraído num diretório isolado de trabalho.
- Os scripts Python do pacote **não** foram executados aqui. A auditoria do coordenador já os executou, e o aceite do repositório usa o verificador próprio.
- Os bytes ficam em **custódia privada**, fora do repositório: `~/.aegis-d10-eval/reference/v1_1/`.

## 2. Verificador de aceite (versionado, inalterado desde 73c41bb)

`node tools/dataset/v13/reference-acceptance.ts <fixture> <declaração>` → **ACEITO**, sem nenhum erro.

**O que ele confere:**
- forma estrita;
- campos aceitos pelo adaptador congelado `ep03-env.ts`, sem campos ignorados;
- URLs canônicas;
- códigos e textos normalizados;
- canais `email` ou `sms`;
- revogações com motivo;
- manifesto aceito pelo schema estrito do núcleo;
- limites;
- capacidade mínima e relações autêntico → revogado verificáveis no texto.

**Contagens:**

| Item | Contagem |
|---|---|
| URLs ativas / revogadas | 12 / 3 |
| Carteiras Sepolia ativas / revogadas / de outra rede | 8 / 2 / 1 |
| Tokens / spenders | 3 / 2 |
| Comunicados ativos válidos / revogados / expirados | 33 / 3 / 2 |
| Textos distintos de comunicados | 38 |
| Declarados: legítimos / autênticos com pedido de risco / educativos | 12 / 8 / 8 |
| Relações de revogação | 5 |

## 3. Recibo (`tools/dataset/v13/reference-receipt.ts`)

| Verificação | Resultado |
|---|---|
| Entradas do manifesto | **69** (limite 256) |
| Comunicados | **38** |
| Manifesto mapeado | **39.606 bytes** (limite 65.536) |
| SHA-256 do manifesto mapeado | `51ec72c51e21ff3e3a0c8e61ff7666cdc51c92975a1bc141c18b282166b84a82` |
| keccak256 do manifesto mapeado | `0x761c66116ead47194f207af1f3ec197773eb26c084ad592059849b63c6d33dad` |
| Relógio científico fixo | `2031-04-08T12:00:00Z`, dentro de [2031-03-01, 2031-05-01) |
| Assinatura interna EIP-712 (`aegis.anchor/v1`) | **Determinística:** duas assinaturas idênticas. A autoridade é exclusiva de avaliação, derivada do rótulo da campanha e separada da raiz do produto |
| Ida e volta criptográfica | Assinado e verificado pelo Trust Core no relógio científico → `RECOGNIZED` |
| Controle negativo | Manifesto alterado → `INVALID` |

**Arquivos privados:**
- recibo: `~/.aegis-d10-eval/reference/v1_1/AEGIS_V13_REFERENCE_ACCEPTANCE_RECEIPT.json`;
- manifesto mapeado: `~/.aegis-d10-eval/reference/v1_1/mapped/AEGIS_V13_REFERENCE_MAPPED_MANIFEST.json`.

**Evidência pública** (só hashes, tamanhos e contagens): `evidence/ep03-v13/reference-acceptance.json`.

## 4. O que não foi feito (por determinação)

- As heurísticas **não** foram executadas sobre os comunicados: nenhuma medição de desempenho e nenhuma seleção de conteúdo.
- O fixture **não** foi alterado.
- O benchmark reservado **não** foi gerado. Os 120 casos **não** foram gerados nem executados.
- A tag v3 **não** foi criada, porque depende da aprovação do participante.

## 5. Congelamento v3 (preparado)

Manifesto: `docs/AEGIS_V13_EXECUTOR_FREEZE_V3.md`, com 33 arquivos e o registro aprovado em `env.ts`. Confere com a árvore (teste `v13-freeze.test.ts`). O manifesto v2 continua conferindo com o conteúdo da própria tag.

A execução oficial continua **bloqueada antes de abrir a campanha** por `OFFICIAL_PRECONDITIONS`:
1. revisão humana independente;
2. aprovação da tag v3.

Nenhuma tentativa é consumida pela recusa (teste dedicado).
