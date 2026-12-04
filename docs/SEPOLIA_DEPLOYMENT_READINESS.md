# Prontidão para a publicação na Sepolia

- **Data:** 03/12/2026, noite (BRT).
- **Commit:** `9c24ffd`. **Evidência:** `evidence/sepolia/plan.json`.
- **Situação:** infraestrutura preparada. **Nada foi enviado à rede.** A execução depende da sua aprovação operacional, item por item, conforme a seção 7.

## 1. Rede

- **Rede:** Sepolia, rede de teste pública do Ethereum, chainId **11155111**.
- **Ativos:** ETH de teste, sem valor; todos os ativos e contas envolvidos são fictícios.
- **Recusas do script** (`contracts/scripts/sepolia.ts`):
  - qualquer provedor que responda com outro chainId;
  - carteira sem saldo.

## 2. Contratos, código e bytecode

| Contrato | Fonte (sha256) | Bytecode de criação (keccak) | Função na Sepolia |
|---|---|---|---|
| `AegisTrustRegistry` | `20e24867…` (ver `evidence/ep04-registry/registry-local.json`) | `0x13589203…` | Ancorar o registro de demonstração v5 |
| `AegisReferenceToken` | `60383d58…58d7` | `0x98cf9490…8cd1` | Transações fictícias que mostram approve ilimitado, revogação e transferência |

- **Compilação:** solc 0.8.30+commit.73712a01, otimizador com 200 execuções, alvo `cancun` (a Sepolia já suporta Cancun/Prague).
- **Licença do código próprio:** sem licença de código aberto (`UNLICENSED`), conforme a decisão de PI do participante.

## 3. Carteira dedicada de teste

- **Endereço:** `0xE35e8994f7A93b726Bb34c579e5794a434621DB8` (criado com `npm run sepolia:new-wallet --prefix contracts`).
- **Chave:** em `~/.aegis-d10-keys/sepolia/publisher.key`, **fora do repositório**, com ACL só do usuário. Nunca foi impressa, enviada ao chat nem gravada em evidência.
- **Papel no contrato:** publicadora do `AegisTrustRegistry`. Não é a instituição.
- **Assinatura institucional:** a instituição é a raiz de confiança de demonstração, e a assinatura dela já existe no `anchor.json`. A chave institucional **não** vai para a rede.
- **Abastecimento:** você mesmo abastece por um faucet de Sepolia. Os requisitos dos faucets variam: alguns guias citam login Google, cota diária ou saldo mínimo na mainnet. Confira na página do faucet.

## 4. Provedor RPC (escolha sua)

| Opção | Conta | Observação |
|---|---|---|
| Endpoint público sem chave (por exemplo, PublicNode) | Não | Limite de taxa compartilhado. **Os termos de uso não foram conferidos por mim:** confira no site do provedor |
| Provedor com conta (por exemplo, Alchemy ou Infura) | Sim, criada por você | Chave de API fica com você, fora do repositório |

- **Recomendação:** dois provedores independentes. O script e o verificador exigem que as leituras concordem.
- **URLs:** passadas só na linha de comando (`--rpc`). Nunca ficam no repositório nem na configuração do Hardhat (um teste proíbe isso).

## 5. Operações previstas e gás medido

O gás foi medido na EVM local com o mesmo bytecode. Na Sepolia, o consumo deve ser igual para o mesmo estado; o **preço** varia.

| # | Operação | Gás medido |
|---|---|---|
| 1 | Implantar `AegisTrustRegistry` (instituição = raiz de demonstração; publicador = carteira dedicada) | 908.476 |
| 2 | Ancorar o registro v5 (assinatura institucional existente) | 124.067 |
| 3 | Implantar `AegisReferenceToken` (5.000 aBRL-REF para a carteira dedicada) | 392.172 |
| 4 | approve ilimitado para um spender fictício (`0x…ae61`, sem chave) | 46.266 |
| 5 | approve(0): revogação | 23.982 |
| 6 | transfer de 1.500 aBRL-REF para um destinatário fictício (`0x…b0b0`) | 51.275 |
| | **Total** | **1.546.238** |

**Cenários de custo em ETH de teste** (não são cotação):

| Preço do gás | Custo |
|---|---|
| 1 gwei | 0,0015 ETH |
| 5 gwei | 0,0077 ETH |
| 20 gwei | 0,0309 ETH |

Ter **0,05 ETH de teste** cobre os três cenários com folga.

## 6. Licenças e termos aplicáveis

- **Código próprio:** sem licença aberta. **viem:** MIT. **solc:** GPL-3.0, usado só como ferramenta local e não distribuído (ADR-0003).
- **Termos a conferir por você:** os do provedor RPC escolhido e os do faucet.
- **Explorador:** usado só para consulta pública (sem verificação de código-fonte, que exigiria conta e chave de API).
- **Escopo do esclarecimento:** a organização permitiu contratos próprios e transações fictícias na Sepolia. Testes de exploração de terceiros continuam proibidos e não estão no plano.

## 7. Procedimento de aprovação e execução

1. **Você aprova** rede, contratos, carteira, provedor(es), termos e as seis operações acima.
2. Você abastece a carteira `0xE35e…1DB8` pelo faucet.
3. Execução, com aprovação explícita. As URLs dos provedores vão só na linha de comando:

   ```powershell
   node contracts/scripts/sepolia.ts --execute --rpc <URL_1> --rpc <URL_2> --confirm "AUTORIZO PUBLICACAO SEPOLIA"
   ```

4. O script confere chainId e saldo, executa as seis operações, espera 3 confirmações por transação e grava `evidence/sepolia/deployment.json` com endereços, hashes, blocos, gás e hash do código implantado.
5. Depois disso, fixar o endereço e o hash do código do registro na distribuição e propor a mudança mínima da CSP (`connect-src` só para os provedores aprovados) para ligar a verificação de atualidade na demo. Essa mudança também depende de aprovação.

## 8. Riscos

- **Faucet indisponível ou com exigências:** risco de prazo.
- **RPC público:** limite de taxa e disponibilidade.
- **Transações on-chain:** são públicas e permanentes. Só levam hashes e valores fictícios; nenhum dado pessoal.
- **Chave da carteira de teste:** a exposição dela só afetaria ativos de teste e a função de publicador, que é revogável por rotação institucional.

## 9. Preparação operacional (04/12/2026)

### 9.1 Provedores conferidos

Consultas somente de leitura, feitas em 04/12/2026, manhã. Evidência: `evidence/sepolia/providers.json`.

| Provedor | chainId | Bloco finalizado | `eth_call` | CORS | Situação |
|---|---|---|---|---|---|
| `https://ethereum-sepolia-rpc.publicnode.com` | 11155111 | sim (cerca de 75 blocos atrás do topo) | sim | `allow-origin: *`; preflight 204 | **Apto** |
| `https://eth-sepolia.g.alchemy.com/v2/demo` | — | — | — | — | **Inapto**: HTTP 429 (a chave `demo` é compartilhada e está esgotada) |
| `https://1rpc.io/sepolia` (alternativa avaliada, **não** adotada) | 11155111 | sim | **não** (bloqueado no plano gratuito); depois, tempo esgotado | `*` | Inapto |

- **Termos:** os termos de uso do PublicNode **não** foram encontrados na página oficial durante esta conferência; precisam ser lidos pelo participante. O provedor pode observar IP e horário das consultas.
- **Segundo provedor:** não há um segundo provedor gratuito apto. Para ter consultas independentes, a recomendação é uma chave própria do participante (por exemplo, conta gratuita da Alchemy ou da Infura). **Nenhum provedor foi trocado sem aprovação.**

### 9.2 Saldo e gás atualizados

- **Saldo:** a carteira dedicada tem **0,05 ETH de teste** (lido nos dois provedores que responderam).
- **Preço do gás observado:** cerca de 0,0005 gwei. As 6 operações (1.546.238 de gás) custariam menos de 0,00001 ETH nesse preço.
- **Teto:** o script aplica o teto `--max-eth` (padrão 0,01; máximo aceito 0,05), conferido antes de cada envio com a pior estimativa (`gas × maxFeePerGas`).

### 9.3 Garantias do script de execução (`contracts/scripts/sepolia.ts --execute`)

- **Confirmação:** literal `--confirm "AUTORIZO PUBLICACAO SEPOLIA"`.
- **Bytecode:** conferência explícita, com `--registry-creation-keccak 0x13589203…` e `--token-creation-keccak 0x98cf9490…`. Os valores são impressos se faltarem.
- **Rede:** chainId 11155111 conferido em **todos** os provedores informados.
- **Retomada segura:**
  - cada envio é registrado em `evidence/sepolia/deployment.progress.json` **antes** de esperar o recibo;
  - ao repetir o comando, operações confirmadas **não** são reenviadas e as pendentes são aguardadas;
  - um nonce diferente do número de operações registradas interrompe para reconciliação manual.
- **Finalidade:** 3 confirmações por envio. A verificação de atualidade usa o bloco `finalized`.
- **Verificação independente:** `--verify` repete a consulta ao contrato com todos os provedores e grava `evidence/sepolia/deployment.json`, com endereços, hashes, blocos, gás, preço efetivo, hash do código implantado, instituição, publicador, versão e digest ancorados e o resultado da atualidade.

**Execução:** feita **pelo participante** num terminal, depois de aprovar o provedor. O ambiente de automação deste assistente bloqueou a chamada de execução com a frase literal, e isso está correto: a transmissão é decisão sua.

```powershell
node contracts/scripts/sepolia.ts --execute --rpc https://ethereum-sepolia-rpc.publicnode.com --confirm "AUTORIZO PUBLICACAO SEPOLIA" --registry-creation-keccak 0x135892033339d2ccbfc92cdf22893b1fc90c197a05fe71a5c4a3230fb9c695c0 --token-creation-keccak 0x98cf9490573637d2a5ab92fc2a6a62a120af020bc69408360313195a05ff8cd1 --max-eth 0.01
```

### 9.4 Auditoria de replay e do vínculo institucional

| Assinatura | Domínio vinculado | Replay entre redes ou implantações | Mitigação |
|---|---|---|---|
| `ManifestAnchor` (instituição → versão + digest) | Domínio EIP-712 do **registro** (`AEGIS-Registry`, versão 1, chainId 31337, salt `local-preview`), igual ao do Trust Core off-chain. O contrato fixa esse domínio no construtor | **Possível por desenho:** a mesma assinatura vale em qualquer implantação com a mesma instituição e o mesmo domínio. Ela só atesta o que a instituição já assinou (versão X tem o digest H); não cria nada falso | O verificador **fixa endereço e hash do código** do contrato e exige que `institution()` seja a raiz fixada. Uma implantação de terceiro não é consultada |
| `PublisherRotation` | Inclui `address(this)` **e** `block.chainid` | **Impedido**: só vale naquele contrato e naquela rede, com nonce sequencial | Testado (R10) |

**Ressalva:** o domínio `local-preview` com chainId 31337 é o do cenário fictício de demonstração. Numa implantação real, o registro precisaria de um domínio próprio de produção, o que exige nova raiz de confiança e nova distribuição.

### 9.5 Proposta separada, que **não** integra as 6 operações

Para demonstrar uma mudança de versão observável na rede:

1. assinar um registro v6 com a raiz de demonstração;
2. ancorá-lo (gás estimado de cerca de 124 mil);
3. mostrar que a v5 passa a "VERSAO_SUPERADA".

Isso exige autorização própria, porque a chave institucional de demonstração assinaria um novo manifesto.

## 10. Checklist operacional definitivo (04/12/2026, após o abastecimento)

Pré-voo **somente leitura**, sem assinatura nem transmissão: `contracts/scripts/sepolia-preflight.ts`. Evidência: `evidence/sepolia/preflight.json`.

| # | Item | Resultado |
|---|---|---|
| 1 | Recibo do abastecimento `0x0438a03d…aa25` | Sucesso, bloco 12.268.510, **finalizado** (205 confirmações na conferência) |
| 2 | Destinatário e valor | `0xE35e…1DB8`, **0,05 ETH de teste** (remetente: faucet) |
| 3 | Saldo e nonce | 0,05 ETH de teste; nonce 0 (nenhum envio anterior) |
| 4 | Provedores | PublicNode **apto** (chainId, bloco finalizado, `eth_call`, CORS). Alchemy `demo` **inapto** (HTTP 429). Termos do PublicNode: **conferir antes de aprovar**. Segundo provedor independente: **recomendado**, com chave própria |
| 5 | Integridade do bytecode | Registro `0x135892033339d2ccbfc92cdf22893b1fc90c197a05fe71a5c4a3230fb9c695c0`; token `0x98cf9490573637d2a5ab92fc2a6a62a120af020bc69408360313195a05ff8cd1`. Iguais aos artefatos compilados (solc 0.8.30, sha256 do binário conferido) e exigidos explicitamente pelo script |
| 6 | Replay entre redes e implantações | Auditado (§9.4): rotação do publicador presa ao contrato e à rede; âncora institucional reutilizável por desenho, neutralizada pela fixação de endereço e hash do código no verificador |
| 7 | Gás | Estimativa **do provedor** para as implantações: 6.081.052 (registro) e 2.568.888 (token), contra 908.476 e 392.172 medidos na EVM local. A estimativa do provedor é **limite superior**; o consumo real fica no recibo. Total conservador das 6 operações: 8.895.530 |
| 8 | Custo e saldo | Pior caso com as taxas atuais (maxFee de cerca de 0,0004 gwei): **0,0000038 ETH de teste**. Teto `--max-eth 0.01`. Saldo suficiente mesmo com taxas 100× maiores |
| 9 | Recuperação de falha parcial | Cada envio é gravado em `deployment.progress.json` antes da espera. Ao repetir o comando, nada confirmado é reenviado. Nonce divergente interrompe para reconciliação |
| 10 | Finalidade | 3 confirmações por envio; atualidade conferida no bloco `finalized` com `--verify` |
| 11 | Rede liberada no script | Só os hosts passados em `--rpc`. Qualquer outro acesso externo continua bloqueado |
| 12 | Chaves | Chave da carteira dedicada em `~/.aegis-d10-keys/sepolia/` (fora do repositório). A chave institucional **não** vai para a rede: a assinatura do v5 já existe |

### Autorização operacional definitiva (pelo participante)

1. Aprovar o PublicNode (depois de ler os termos) e, se quiser, informar um segundo provedor.
2. Rodar, num terminal seu:

```powershell
node contracts/scripts/sepolia.ts --execute --rpc https://ethereum-sepolia-rpc.publicnode.com --confirm "AUTORIZO PUBLICACAO SEPOLIA" --registry-creation-keccak 0x135892033339d2ccbfc92cdf22893b1fc90c197a05fe71a5c4a3230fb9c695c0 --token-creation-keccak 0x98cf9490573637d2a5ab92fc2a6a62a120af020bc69408360313195a05ff8cd1 --max-eth 0.01
```

3. Uns 15 minutos depois, quando os blocos estiverem finalizados:

```powershell
node contracts/scripts/sepolia.ts --verify --rpc https://ethereum-sepolia-rpc.publicnode.com
```

4. Enviar a saída. Eu fixo endereço e hash do código na configuração de rede, gero a CSP mínima, testo e registro as evidências.

## 11. Publicação realizada (04/12/2026, executada pelo participante)

O participante rodou a execução no próprio terminal. Os 6 envios foram confirmados com 3 confirmações cada e **nenhuma transação foi repetida**. A verificação independente e a atestação foram feitas só com leituras depois da finalidade.

**Evidências:**
- `evidence/sepolia/deployment.json`
- `evidence/sepolia/deployment.progress.json`
- `evidence/sepolia/attestation.json`
- `evidence/sepolia/live-ui-freshness.json`

| Item | Valor |
|---|---|
| Rede | Sepolia, chainId 11155111 |
| AegisTrustRegistry | `0xaa58feb4308c0939cd6a2a4a9cd8fc43ed2fbf4f`; implantação na tx `0xa2bc66fa…8ade`, bloco 12.268.751; código implantado keccak `0x6552cf50…f2fb` (igual ao artefato com immutables mascarados) |
| Ancoragem v5 | tx `0x821e65a5…25ae`, bloco 12.268.754, evento `RegistryAnchored`; versão 5; digest `0xf583a270…08a7` |
| Instituição e publicador | `0xb9D8…50e3` (raiz de demonstração) e `0xE35e…1DB8` (carteira dedicada) |
| AegisReferenceToken | `0x0f7486a57d6968ef3de243a504661f99da49d20c`; tx `0xe83045ed…b562`, bloco 12.268.758; keccak `0x4bdde788…cc01` (igual ao da execução local) |
| approve ilimitado, approve(0), transfer | blocos 12.268.761, 12.268.764 e 12.268.767. Estado atual: permissão 0; saldos de 3.500 e 1.500 aBRL-REF |
| Gás efetivamente consumido | 9.342.148 unidades; custo 0,0000037 ETH de teste |
| Atualidade | **CONFIRMADA / VERSAO_CORRENTE_OBSERVADA** no bloco finalizado 12.268.785 (política `finalized`) |
| Interface | Consulta opcional ligada ao contrato publicado. CSP `connect-src 'self' https://ethereum-sepolia-rpc.publicnode.com`. Teste ao vivo em Chromium: "Versão corrente observada no contrato · rede 11155111, bloco finalizado 12268785, versão corrente 5", com só leituras públicas enviadas |

**Gás real × local:** o consumo na Sepolia foi bem maior que o medido no EDR local. Por exemplo, a implantação do registro gastou 6,03 milhões contra 0,91 milhão, e a ancoragem 470 mil contra 124 mil. A estimativa prévia do provedor já indicava isso. A causa provável é a diferença entre a tabela de gás da rede atual e a do simulador; **não foi investigada a fundo**. Os efeitos semânticos (estado e eventos) são os mesmos.

**Pendências:**
- um segundo provedor independente (chave própria do participante);
- a atualização v6 para demonstrar mudança de versão, que exige autorização à parte.
