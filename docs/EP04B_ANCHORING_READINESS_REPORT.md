# EP-04B: prontidão da ancoragem criptográfica (EOA + viem)

- **Data:** 03/12/2026, noite (BRT).
- **Commit:** `1c04964`.
- **Situação:** arquitetura implementada e testada **somente com transportes RPC simulados**.
  - Nenhuma transação real foi enviada ou consultada.
  - Nenhuma conexão externa foi feita.
  - A raiz de confiança, a CSP e as regras congeladas não foram alteradas.
- **D13:** continua **PENDENTE**, porque sem testnet não há cumprimento.

## 1. Componentes

| Peça | Arquivo | Função |
|---|---|---|
| Formato do compromisso | `packages/core/src/anchor/commitment.ts` | Prefixo `AEGIS-ANCHOR/1` mais o tuple ABI. Decodificação estrita: prefixo exato, domínio do protocolo, codificação canônica e limite de 1.024 bytes |
| Delegação | idem | EIP-712 `AnchoringDelegation`, assinada pela **raiz de confiança fixada** |
| Verificador | `packages/core/src/anchor/verify-anchor.ts` | Estados separados de ancoragem e de atualidade, descoberta verificável e política de finalidade |
| Adaptador viem | `packages/core/src/anchor/viem-rpc.ts` | Recebe um `PublicClient` pronto e não cria conexão |
| Cadeia simulada | `tools/anchor/sim-chain.ts` | EIP-1193 em memória, rotulada SIMULADO, com falhas e mentiras configuráveis |
| Script local | `tools/anchor/publish-anchor.ts` | `--dry-run` (padrão), `--simulate`; `--broadcast` é **recusado** com código 2 |
| Testes | `tools/test/anchoring.test.ts` | 17 testes |
| Mutantes | escopos `anchor` e `anchorc` | 10 mutantes, 10 detectados |
| Evidência | `evidence/ep04/anchoring-sim.json` | Registro de demonstração v5 ancorado na cadeia simulada (4/4) |

## 2. Formato do compromisso (versionado)

A transação tem valor zero, vai da carteira dedicada para ela mesma, e o campo `data` é `"AEGIS-ANCHOR/1" ‖ abi.encode(...)`. O tuple contém:

- `protocolDomain` = keccak256("AEGIS anchoring protocol v1");
- `chainId`, a rede da ancoragem;
- `registryEnvironment` (ex.: `local-preview`);
- `issuerId`;
- `registryVersion`;
- `manifestHash`, o mesmo keccak-256 conferido pelo verificador do registro;
- `prevManifestHash`, que encadeia com a ancoragem anterior;
- `delegationHash`.

## 3. Vínculo entre emissor e autoridade de ancoragem

- **Quem assina:** a raiz de confiança (`registryAuthority`, já fixada na distribuição) assina uma delegação para uma **carteira de ancoragem dedicada**. A delegação define:
  - emissor;
  - rede;
  - primeiro nonce coberto;
  - versão mínima;
  - validade.
- **Verificação:** usa a raiz **fixada no verificador**, não a que a delegação declara.
- **Separação de chaves:** a raiz não pode ser a carteira de ancoragem.
- **Por que não ancorar direto com a raiz:** isso exporia a chave do registro a uso on-line frequente. A delegação aplica o menor privilégio. **Nenhuma chave nova foi criada fora dos testes.** Nos testes e na simulação, a carteira de ancoragem é efêmera.

## 4. Verificação e estados

| Ancoragem (`anchor`) | Atualidade (`freshness`) |
|---|---|
| `NAO_VERIFICADA` (RPC indisponível, rede consultada errada, provedores divergentes) | `CONFIRMADA_NO_ESCOPO`: rede, carteira, bloco de corte e nonces conferidos |
| `NAO_ENCONTRADA` (histórico completo, sem esta versão) | `VERSAO_SUPERADA`: versão maior ancorada |
| `INVALIDA` (digest divergente, remetente errado, outra rede, revertida, outra delegação, fora do escopo) | `NAO_CONFIRMADA`: qualquer lacuna, anomalia, delegação expirada ou transação recente sem finalidade |
| `AGUARDANDO_CONFIRMACOES` | — |
| `CONFIRMADA` | — |

- **Conferência local de cada transação:**
  - reserializa a EIP-1559 e recalcula o hash;
  - **recupera o signatário localmente**, sem confiar no campo `from` do RPC (teste com RPC mentiroso);
  - confere destino, valor zero, `chainId` assinado, recibo e formato.
- **Finalidade:** `finalized`, pelo bloco finalizado, ou `confirmations: N`.
- **Vários provedores:** a mesma leitura vai a todos, e qualquer divergência resulta em `NAO_VERIFICADA`.

## 5. Descoberta de versões posteriores, sem confiar em índice

1. A carteira é **dedicada** (premissa declarada).
2. O **nonce** da carteira no bloco de corte diz quantas transações ela fez.
3. Os candidatos vêm de três fontes:
   - o hash informado;
   - um índice auxiliar **não confiável**;
   - uma **varredura limitada** de blocos (`maxBlocks`).
4. A atualidade só é confirmada se **todos** os nonces do intervalo tiverem uma ancoragem válida e encadeada.

**Testes que sustentam isso:**
- um índice que omite a v2 **não** produz falsa atualidade, porque o nonce revela a lacuna;
- a varredura acha a v2 sem índice, mas fora do limite não confirma;
- uma transação estranha da carteira dedicada resulta em `NAO_CONFIRMADA`.

## 6. Ameaças e limites

- **RPC:** os provedores continuam confiados para inclusão, recibo e nonce. Vários provedores independentes reduzem esse risco.
- **Carteira de ancoragem comprometida:** permite **negar serviço** (marcar como superada), mas **não** reabilita registro antigo, porque o hash tem de bater com o manifesto assinado pela raiz.
- **Escopo da atualidade:** vale para o escopo e o bloco consultados, não para o futuro.
- **Integração:** **não foi integrado** ao verificador congelado nem à interface. Fazer isso muda a política de conexão externa (CSP `connect-src`) e a arquitetura de confiança, e **depende de aprovação**.

## 7. O que falta para D13 e precisa de autorização

| Item | Decisão |
|---|---|
| Rede (Sepolia) e resposta da organização (pergunta 4) | Participante / organização |
| Carteira dedicada com chave descartável em `~/.aegis-d10-keys` e ETH de faucet | Participante |
| Provedor(es) RPC e liberação do `connect-src` da CSP **só** para eles | Participante (política de conexão externa) |
| Implementar a transmissão no script (hoje recusada) e publicar a delegação junto ao registro | Depois das autorizações acima |
| Exibir a atualidade na interface, sem substituir "atualidade não confirmada" quando o RPC falhar | Depois das autorizações acima |

## 8. Homologação

- `npm run anchor:dry-run`: mostra a delegação a assinar e a transação não assinada.
- `node tools/anchor/publish-anchor.ts --simulate`: PASS 4/4 e grava a evidência.
- `node tools/anchor/publish-anchor.ts --broadcast`: recusa com código 2.
