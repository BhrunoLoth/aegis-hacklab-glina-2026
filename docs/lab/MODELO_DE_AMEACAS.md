# Modelo de ameaças — fábrica do selo (EP-02)

Base: Master Specification v3.2 §2 (P-Lab), §5 e §7. Cenário fictício e local.

## Ativos

1. Integridade do registro publicado: links, carteiras, comunicados e documentos oficiais.
2. Chave da autoridade do registro (`registryAuthority`).
3. Chave do aprovador (`writeApprover`).
4. Documentos fictícios de clientes.
5. Sessões e credenciais fictícias.
6. Trilha de auditoria.

## Fronteiras de confiança

```
[Navegador do investidor] --(registro estático assinado)--> [Verificador web: raiz de confiança fixada]

[Editor] --HTTP loopback--> [Laboratório: Express + SQLite]  <-- sem chaves de assinatura
[Aprovador: ferramenta local com a chave writeApprover] --(WriteAuthorization assinada)--> [Laboratório]
[Emissor: ferramenta local com a chave registryAuthority] --(lê evidência, verifica de forma independente, assina)--> [registro publicado]
```

- As chaves ficam **fora** do laboratório e fora da árvore do projeto (`~/.aegis-d10-keys`, ACL só do usuário).
- O laboratório só registra rascunhos, aprovações consumidas e publicações; ele não consegue assinar o registro.
- O emissor não confia no laboratório: recalcula o digest, verifica a assinatura do aprovador, a finalidade, a versão e a validade, e mantém o próprio ledger de `authId` usados.

## Ameaças consideradas (STRIDE resumido)

| Ameaça | Exemplo no cenário | Controle | Classe |
|---|---|---|---|
| Falsificação (Spoofing) | Sessão forjada com segredo conhecido; token vazado reutilizado | Segredo por configuração; sessões aleatórias com expiração e revogação | L5, L6 |
| Adulteração (Tampering) | Trocar a carteira de depósito no rascunho depois da aprovação; digest falso | Digest recalculado; consumo vinculado ao conteúdo; emissor independente | L1 |
| Repúdio | Negar a aprovação de uma alteração | Auditoria de eventos com ator, ação, recurso e decisão; autorização assinada | L1, D12 |
| Divulgação de informação | Ler documento de outro cliente; injeção SQL | Autorização por recurso; consultas parametrizadas | L2, L3 |
| Negação de serviço | Upload enorme; força bruta de login | Limites de bytes e de quantidade; limite de requisições com Retry-After (não é proteção contra DDoS) | L4, D06 |
| Elevação de privilégio | Editor aprova a própria alteração; path traversal | Papéis distintos e chave fora do servidor; nome de arquivo gerado pelo servidor | L1, L4 |
| Engenharia social | Aprovador induzido a aprovar algo diferente do que pensa | Tela e CLI de aprovação mostram conteúdo, finalidade, canal afetado, alterações e consequências; a assinatura vincula o digest exato exibido | L1, fator humano |

## Fora de escopo, sem proteção alegada

- Comprometimento simultâneo do servidor e das chaves.
- Root no sistema.
- Edição arbitrária do banco por quem controla o host.
- Comprometimento do código do verificador ou do emissor.
- Chave legítima roubada.

Duas contas sob controle do mesmo desenvolvedor demonstram **separação técnica de papéis**, não independência organizacional real.
