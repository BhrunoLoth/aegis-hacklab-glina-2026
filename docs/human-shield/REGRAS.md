# Human Shield (D11) — catálogo de regras

Implementação: `packages/core/src/heuristics/human-shield.ts`. Regras determinísticas e locais. Não visitam URLs, não armazenam mensagens e não usam IA nem serviços externos.

**Normalização (só para casar padrões):** minúsculas e remoção de acentos (NFD), com o texto dividido em frases por `. ! ? \n`. A autenticidade de texto continua usando a normalização estrita do trust (NFC, LF, sem espaços nas extremidades).

## Regras textuais

| ID | Categoria | Severidade | Dispara quando | Contexto |
|---|---|---|---|---|
| SE-URG-01 | urgência artificial | média | prazo curto, ameaça de bloqueio, “em N horas”, “termina hoje”, “urgente” | “a partir de hoje” **não** conta (ajuste no dev: DEV-06) |
| SE-AUT-01 | autoridade alegada | média | remetente alegado institucional ou de cargo **sem** autenticação disponível (só em mensagens sem código) | o nome do remetente é falsificável |
| SE-AUT-02 | autoridade alegada | média | “aqui é da”, “conforme combinado”, “diretoria”, “gerente de conta”, “central de segurança” | — |
| SE-ESC-01 | escassez/exclusividade | média | “exclusiva”, “foi selecionado”, “condição especial”, “desta semana” | categoria do produto; fora do vocabulário do dataset |
| SE-SIG-01 | isolamento/sigilo | média | “sigilo”, “confidencial”, “não comente com” | — |
| SE-CRED-01 | solicitação de credenciais | **alta** | senha, código de verificação, token, frase-semente, chave privada, PIN **e** verbo de pedido na mesma frase | suprimida em frases de negação (“nunca pedimos senha”) |
| SE-FIN-01 | mudança de canal financeiro | **alta** | “nova carteira”, “atualizamos a carteira”, “use o endereço abaixo”, “passam a ser recebidos”, “conta informada”, “gestora parceira” | mudanças legítimas devem constar no registro |
| SE-GAN-01 | promessa de ganho | média | “rendimento garantido”, “% ao mês”, “bônus”, “liberar crédito” | suprimida em negação |
| SE-ASS-01 | pressão para assinar | **alta** | “assine”, “assinar a transação”, “conecte sua carteira”, “assinatura de carteira” | suprimida em negação (“não assine nada”) |

## Regras técnicas (sem acessar o endereço)

| ID | Severidade | Sinal |
|---|---|---|
| TEC-URL-OFICIAL | informativa | link idêntico a um registrado e ativo (não autentica o texto ao redor) |
| TEC-URL-REVOGADA | alta | link registrado e cancelado |
| TEC-URL-NAO-REGISTRADA | média | domínio oficial, caminho não registrado |
| TEC-URL-SUBDOMINIO-ENGANOSO | alta | domínio oficial usado como subdomínio de outro |
| TEC-URL-SEMELHANTE | alta | distância de edição ≤ 2 ou homóglifo (rn→m, vv→w, 0→o, 1→l) de um host registrado |
| TEC-URL-MARCA-NAO-REGISTRADA | média | nome da marca (primeiro termo do domínio registrado) num domínio não registrado |
| TEC-URL-DESCONHECIDA | média | domínio fora do registro |
| TEC-URL-INSEGURA | média ou alta | http, porta, formato ambíguo; credenciais embutidas → alta |
| TEC-CARTEIRA-SEMELHANTE | alta | mesmos 6 primeiros e 4 últimos hex de uma carteira registrada, mas diferente (envenenamento) |
| TEC-CARTEIRA-REDE | média | endereço registrado, mas em outra rede |

Cada indício apresenta: ID da regra, evidência observada, explicação em português, limitação e orientação preventiva.

**Limites declarados:**
- Presença de indícios ≠ fraude comprovada.
- Ausência de indícios ≠ comunicação segura.
- Vocabulário fixo em PT-BR. Variações ortográficas, outros idiomas, imagens e áudio não são cobertos.
- Não há detecção de deepfake.
- As regras foram ajustadas **só** com DEV-01 a DEV-20, e o autor das regras e o gerador dos casos são a mesma família de modelo. Não há independência científica plena.

## rules-v1.1 (EP-03.1)

Detalhes em `CHANGELOG_rules-v1.0_v1.1.md`. As regras acima descrevem a v1.0, preservada no commit 344487d.

- **SE-CRED-01 ampliada:** códigos de N dígitos, código por SMS, OTP/2FA, frase ou palavras de recuperação; mais verbos de pedido e negações.
- **Descrição de golpe de terceiros (C3):** suprime as regras negáveis quando a frase descreve o golpe ("mensagens falsas pedindo…").
- **Carteiras em mensagens (S3):**
  - TEC-CARTEIRA-NAO-REGISTRADA (média);
  - TEC-CARTEIRA-CANCELADA (alta);
  - TEC-CARTEIRA-SEMELHANTE (alta);
  - TEC-CARTEIRA-REDE (média, só com rede explícita);
  - TEC-CARTEIRA-REGISTRADA (informativa).
- **Pedido de assinatura (S5):** `signingRequest` é usado só para alertar em transação INDETERMINADA.

## rules-v1.2 (EP-03.2)

- **`walletRole`:** papel da carteira nas frases que a citam (aviso > autorização > instrução > menção).
- **`TEC-CARTEIRA-CANCELADA`:** alta (instrução ou autorização) ou média (menção).
- **`TEC-CARTEIRA-CANCELADA-AVISO`:** informativa, para aviso coerente com o registro.

## rules-v1.3 (EP-03.3)

- **`walletRole`:** analisa por cláusula e por entidade; verbos negados contam como aviso; o novo papel "contraditório" (aviso e instrução na mesma cláusula) dá severidade média.
- **`credentialRequestKind`:** distingue compartilhar o segredo, login em canal oficial e pedido ambíguo.
