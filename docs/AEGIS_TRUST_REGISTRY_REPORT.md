# AEGIS Trust Registry: contrato próprio de ancoragem

- **Data:** 03/12/2026, noite (BRT).
- **Código:** `b06c68c`. **Evidência local:** `66b9fb2` (`evidence/ep04-registry/registry-local.json`, **18/18**).
- **Situação:** implementado e testado em EVM local. A publicação na Sepolia está preparada e aguarda aprovação operacional.

## 1. Confronto com a Master Specification v3.2 e com a arquitetura vigente

| Objetivo | Como o contrato atende |
|---|---|
| Publicação por autoridade autorizada | `publish` exige `msg.sender == publisher` **e** a assinatura EIP-712 `ManifestAnchor` da **instituição**: a mesma raiz de confiança (`registryAuthority`) que assina o registro off-chain |
| Identificação do registro | O ambiente (`environment`) e o emissor (`issuerId`) são fixados na implantação; os hashes entram na mensagem assinada |
| Versão crescente | Versão duplicada → `DuplicateVersion`; versão menor → `RegressiveVersion` |
| Digest criptográfico | Só o keccak-256 do manifesto canônico (o mesmo do Trust Core) e o digest anterior, que encadeia as versões no evento |
| Consulta da versão corrente | `currentVersion()`, `currentDigest()` e `recordOf(version)` (digest, emissão, validade, bloco e instante) |
| Eventos | `RegistryAnchored(version, manifestHash, prevManifestHash, publisher, issuedAt, expiresAt)` e `PublisherRotated(previous, next, nonce)` |
| Vínculo institucional × publicação | O publicador **não** consegue ancorar um digest sem a assinatura institucional. A troca do publicador também exige essa assinatura (`rotatePublisher`, com nonce contra replay) |
| Sem dados pessoais | Nenhuma mensagem, documento, credencial ou dado pessoal: apenas versão, hashes e instantes |
| Complementa o Trust Core | A autenticidade e a validade continuam verificadas localmente. O contrato só responde à pergunta de **atualidade** |

**Diferença em relação à alternativa EOA + digest (EP-04B):**
- Na EOA, um publicador comprometido pode marcar a versão como superada, negando serviço.
- No contrato, um publicador comprometido não publica nada sem a assinatura institucional.
- A EOA continua implementada como **contingência** (`packages/core/src/anchor/verify-anchor.ts`).

## 2. Testes locais (EDR em processo)

| # | Cenário | Resultado |
|---|---|---|
| R01 | Publicação autorizada (publicador + assinatura institucional), com evento emitido | PASS (gás 124.087) |
| R02 | Remetente não autorizado | PASS: `UnauthorizedPublisher` |
| R03 | Digest incorreto (assinatura de outro digest) | PASS: `InvalidInstitutionSignature` |
| R03b | Assinatura de outra chave ou de outro emissor | PASS |
| R03c | Assinatura maleável (s alto) | PASS: rejeitada |
| R04 | Versão duplicada | PASS: `DuplicateVersion` |
| R05 | Versão regressiva (v2 depois da v3) | PASS: `RegressiveVersion` |
| R06 | Consulta da versão corrente e do registro da versão | PASS |
| R07 | Atualização após revogação (v4 revoga uma entrada): v3 superada, v4 corrente observada | PASS |
| R08 | Verificador: digest divergente, versão não ancorada, finalidade insuficiente | PASS |
| R09 | Falhas: RPC indisponível, rede incorreta, contrato ou instituição inesperados, provedores divergentes, modo offline → atualidade não confirmada | PASS |
| R10 | Rotação do publicador por assinatura institucional; publicador antigo perde acesso; replay e assinatura de terceiro rejeitados | PASS (gás 35.717) |
| R11 | **O `anchor.json` real do registro de demonstração** (assinado pela raiz) é aceito sem reassinatura e verificado como versão corrente | PASS |
| R12 | Snapshot/revert restaura o estado do contrato | PASS |
| R13 | Nenhuma requisição externa | PASS |

**Gás medido:** implantação 908.476; publicação 124.087; rotação 35.717.

## 3. Verificação de atualidade (núcleo)

`packages/core/src/anchor/registry-contract.ts` (`verifyRegistryFreshness`) roda **depois** de o Trust Core autenticar e validar o registro.

| Situação | Campo e estado |
|---|---|
| Registro assinado válido | `signedRegistry: "VALIDO"` (pré-condição; nunca inferido do contrato) |
| Ancoragem confirmada | `anchor: "CONFIRMADA"` |
| Ancoragem sem finalidade | `anchor: "AGUARDANDO_FINALIDADE"` |
| Digest divergente | `anchor: "DIGEST_DIVERGENTE"` |
| Versão superada | `freshness: "VERSAO_SUPERADA"` |
| Versão corrente observada | `freshness: "VERSAO_CORRENTE_OBSERVADA"` + `observed` (rede, contrato, **bloco consultado**, **política de finalidade**, provedores) |
| RPC indisponível ou modo offline | `failure: "RPC_INDISPONIVEL"`, `freshness: "NAO_CONFIRMADA"` |
| Rede incorreta | `failure: "REDE_INCORRETA"` |
| Contrato ou instituição inesperados | `anchor: "CONTRATO_INESPERADO"`: código e endereço fixados por hash; a instituição precisa ser a raiz fixada |
| Atualidade não confirmada | `freshness: "NAO_CONFIRMADA"` |

- **Privacidade:** ao RPC só vão leituras públicas (`chainId`, `blockNumber`, `getCode` e `eth_call` das consultas com o número da versão). Nenhuma mensagem, PDF ou dado do investidor.
- **Sem frescor absoluto:** a confirmação vale para a rede, o bloco e a política informados.

## 4. Comprometimento e rotação

| Ameaça | Efeito | Tratamento |
|---|---|---|
| Publicador comprometido | Não ancora digest não assinado; no máximo publica, fora de hora, um digest legítimo já assinado | Rotação ou revogação por assinatura institucional (`rotatePublisher`; `address(0)` pausa) |
| Instituição comprometida | Comprometimento total, como no Trust Core | Fora do alcance do contrato: exige novo contrato e nova distribuição da raiz (ADR futura) |
| RPC mentiroso | Pode omitir ou atrasar | Vários provedores com concordância exigida, código fixado por hash e política de finalidade |

**Não alegamos** independência de custodiantes: a instituição e o publicador são chaves do mesmo participante no cenário fictício (R21).

## 5. Integração à interface

- **Situação atual:** o verificador existe no núcleo e foi testado contra a EVM real, mas **não está ligado à demo**.
- **O que a ligação exige:**
  1. o endereço publicado na Sepolia;
  2. o hash do código implantado;
  3. a aprovação da mudança mínima da CSP (`connect-src` só para os provedores aprovados).
- **Até lá:** a interface mantém "Atualidade não confirmada (cenário local)", e o funcionamento offline é preservado.
