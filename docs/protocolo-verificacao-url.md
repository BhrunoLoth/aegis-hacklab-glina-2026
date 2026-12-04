# Protocolo de verificação de URL (EP-01)

Base: Master Specification v3.2 §5–§6. Implementação: `packages/core/src/trust/`. Cenário atual: **fictício e local** (`local-preview`), sem âncora em blockchain.

## Artefatos publicados com o verificador

- `registry/manifest.json`: bytes UTF-8 exatos assinados. O hash é o keccak256 desses bytes.
- `registry/anchor.json`: `ManifestAnchor` assinado em EIP-712, com `environment`, `issuerId`, `registryVersion`, `manifestHash`, `issuedAt`, `expiresAt` e `signature`.
- `src/trust-root.json`, embutido no bundle: raiz de confiança fixada, com `registryAuthority`, `writeApprover` (sempre recusado para registro), emissor, ambiente e `minRegistryVersion`. Contém só endereços públicos. A autoridade **nunca** é lida do conteúdo recebido.

**Domínio EIP-712:** `name` AEGIS-Registry, `version` 1, `chainId` 31337 e `salt` = keccak256("AEGIS registry domain: local-preview v1"). Assinaturas de outro domínio são recusadas.

## Limites

Manifesto até 64 KiB, âncora até 4 KiB, até 256 entradas, profundidade JSON até 8, strings até 2.048 caracteres, URL até 2.048 caracteres e tolerância de relógio de 5 minutos.

**JSON estrito:** parser próprio que rejeita chaves duplicadas (inclusive escritas com escape equivalente) antes de montar o objeto. Também rejeita `__proto__`/`constructor`/`prototype`, BOM, vírgula sobrando, conteúdo após o fim e UTF-8 inválido. Os esquemas Zod são `strictObject`, então campos desconhecidos são recusados.

## Ordem de avaliação

1. **URL informada:** inválida → INCONCLUSIVE, sem consultar o registro.
2. **Busca do registro:** só arquivos fixos da mesma origem. Falha ou timeout de 5 s → INCONCLUSIVE.
3. **Tamanho, âncora estrita e assinatura:**
   - assinada pela chave `writeApprover` → INVALID (separação de chaves);
   - qualquer outra chave que não a autoridade → INVALID.
4. **Hash e esquema:** keccak256 dos bytes diferente do assinado → INVALID. Manifesto estrito com esquema inválido → INVALID.
5. **Coerência entre âncora e manifesto:** emissor, versão e datas iguais; IDs e endereços únicos; `display` canônico e coerente com `valueHash`. Qualquer divergência → INVALID.
6. **Relógio:** emissão no futuro além da tolerância, ou validade incoerente → INVALID.
7. **Versão:** abaixo do mínimo fixado ou do checkpoint local → INVALID (rollback). Mesma versão com hash diferente → INVALID (conflito). Leitura repetida da mesma versão é permitida.
8. **Correspondência:**
   - entrada REVOKED → **REVOKED**, que prevalece sobre STALE;
   - registro expirado → **STALE**;
   - entrada ACTIVE dentro da validade → **RECOGNIZED**;
   - entrada vencida, ou endereço ausente → **UNRECOGNIZED**.

Uma revogação só é aceita a partir de um registro autenticado. Status alterado sem assinatura válida resulta em INVALID.

## Normalização de URL (política P0)

- Somente `https`, porta padrão, sem usuário ou senha embutidos (o `@` na autoridade é recusado mesmo vazio).
- Sem espaços nem caracteres de controle, e host sem ponto final.
- Host normalizado pelo parser WHATWG: minúsculas e IDN convertido para punycode.
- Caminho e query preservados como serializados.
- O fragmento `#` é descartado e o usuário é informado.
- Igualdade **exata** da forma canônica. Subdomínios, domínios pai, barra final, caixa do caminho e parâmetros diferentes **não** são equivalentes.
- O verificador **nunca** acessa a URL informada (I13), o que é comprovado por teste no núcleo (`fetch` bloqueado) e no navegador (registro de requisições).

## O que o resultado não significa

- RECOGNIZED confirma a origem registrada de um endereço exato. Não autentica mensagens recebidas por esse canal nem garante a segurança de um investimento.
- O checkpoint local é auxiliar e não prova frescor global.
- No cenário local não há confirmação externa de atualidade (âncora em testnet: D13, pendente).

## Extensão da EP-01 completa: carteira, código/mensagem e documento

Todas as entradas compartilham os campos `entryId`, `valueHash`, `label`, `status`, `validUntil` e, se revogadas, `revokedAt` e `revocationReason`. O valor de busca é `valueHash = keccak256(preimagem)`, e cada tipo tem um prefixo próprio, o que impede colisão entre tipos.

| Tipo       | Campos assinados                                                            | Preimagem                                             | Normalização da entrada do usuário                                                                                                                                  |
| ---------- | --------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `url`      | `display`                                                                   | URL canônica                                          | ver acima                                                                                                                                                           |
| `wallet`   | `address` (checksum EIP-55), `chainId`, `networkName`                       | `wallet:eip155:<chainId>:<endereço minúsculo>`        | 0x + 40 hex; caixa mista exige checksum válido; a rede é **obrigatória**; o mesmo endereço em outra rede não é equivalente                                          |
| `notice`   | `code`, `channel`, `title`, `publishedAt`, `text` (normalizado), `textHash` | `notice:<código>` (busca) e `text:<texto>` (textHash) | Código: Crockford Base32 sem I/L/O/U, formato `AAA-XXXX-XXXX`, O→0 e I/L→1 na digitação. Texto: NFC, CRLF→LF e remoção de espaços nas extremidades; nada além disso |
| `document` | `sha256`, `fileName`, `sizeBytes`                                           | `sha256:<hex>`                                        | SHA-256 dos bytes exatos, calculado no dispositivo (WebCrypto); exige o cabeçalho `%PDF-`; limite de 20 MB                                                          |

### Regras de resultado para comunicados

- **Só o código** → RECOGNIZED, com o aviso de que isso **não prova** que a mensagem recebida é a oficial. O texto oficial autenticado é exibido para comparação.
- **Código + texto idêntico** (após a normalização declarada) → RECOGNIZED.
- **Código + texto diferente** → UNRECOGNIZED, com o trecho oficial e o recebido destacados. Mensagens adulteradas costumam reaproveitar um código verdadeiro.
- **Mensagem sem código** → busca pelo texto exato. Se não houver correspondência → UNRECOGNIZED. Se um código aparecer dentro da mensagem, ele é extraído e usado.
- Diferenças de caixa, acentuação ou pontuação contam como divergência; não existe equivalência semântica.
- Um comunicado legítimo com linguagem de urgência continua reconhecido: urgência não é tratada como fraude nesta camada (a análise de sinais é o Human Shield, previsto para a EP-03).

**Coerência verificada após a assinatura:** endereço com checksum canônico, texto já normalizado, `textHash` e `valueHash` correspondentes. Textos de comunicado e valores devem ser únicos no registro.

### Caixa única

A detecção do tipo é determinística: carteira, código, link ou mensagem. A seleção manual está sempre disponível e prevalece. Uma mensagem que contém link oferece a verificação separada desse link. O PDF entra por um seletor de arquivo local.

## Requisitos complementares de segurança (EP-01, 05h06 BRT)

- **Fragmento (#):** deixou de ser descartado. Ele faz parte da forma canônica e da comparação exata, porque em aplicações SPA pode levar a outra tela. A empresa pode registrar uma URL com fragmento, e então só o mesmo fragmento é reconhecido. *(Isto substitui a política anterior de descarte informado.)*
- **Dimensões do resultado (`checks`):**
  - `authenticity`: assinatura da autoridade fixada e integridade;
  - `validity`: janela declarada no registro;
  - `freshness`: sempre `NOT_CONFIRMED_LOCAL` no cenário local;
  - `rollback`: `NO_REGRESSION_DETECTED` significa apenas que o checkpoint local não viu retrocesso.

  Assinatura válida não equivale a frescor, e o checkpoint não é proteção integral contra rollback.
- **Carteira:** endereço, rede **e finalidade** (`deposit`, `payout`, `approval`) são conferidos juntos. A entrada assinada lista `uses`. Uma finalidade não registrada → UNRECOGNIZED. Sem finalidade → INCONCLUSIVE. O resultado reconhecido lembra que isso não garante a segurança da transferência.
- **Comunicado:** `notice.messageMatch` separa a **existência** do comunicado oficial (código no registro) da **correspondência** com a mensagem recebida (`NOT_PROVIDED`, `EQUAL`, `DIFFERENT`). Um código legítimo copiado para uma mensagem modificada resulta em `DIFFERENT` e UNRECOGNIZED.
- **PDF:** o navegador lê no máximo 20 MB + 1 byte (`File.slice`) antes de qualquer processamento. Só o cabeçalho `%PDF-` é inspecionado e o SHA-256 é calculado. O documento não é aberto, renderizado nem executado. Bytes idênticos não significam ausência de conteúdo malicioso.
- **Entrada do usuário:** sempre renderizada como texto. Nenhuma API de injeção de HTML (teste `tools/test/web-xss.test.ts`).
