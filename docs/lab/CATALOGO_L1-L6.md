# Catálogo de falhas do laboratório L1–L6 (CONGELADO)

**Congelado em 03/12/2026, antes da implementação das correções** (Master Specification v3.2 §7; autorização da EP-02).
Qualquer achado novo será registrado em "Achados adicionais" ao final, sem remover nem reescrever as classes abaixo.

**Escopo e limites:** este catálogo é o conjunto de classes **escolhido** para a demonstração Breach-to-Shield num laboratório fictício e local (edital, item 4.5). Ele **não** demonstra que todas as vulnerabilidades possíveis foram eliminadas. Ficam fora do escopo estudado, e aparecem como limites: XSS armazenado no painel além do escape padrão, criptografia em repouso, cadeia de suprimentos, canais laterais, negação de serviço volumétrica, comprometimento do sistema operacional ou do banco e chaves legítimas roubadas.

**Cenário:** *Aurora Investimentos (empresa fictícia)*. O laboratório é a fábrica do selo: um editor prepara alterações no registro oficial (links, carteiras, comunicados, documentos), um aprovador autoriza o conteúdo exato e a autoridade emissora, fora do laboratório, assina o registro publicado ao verificador. Também guarda documentos fictícios de clientes fictícios.

**Gravidade:** classificação qualitativa (Crítica, Alta, Média), fundamentada no impacto no cenário fictício e na facilidade de exploração. Não é pontuação CVSS oficial.

| ID | Classe | Propriedade afetada | Comportamento vulnerável (baseline) | Impacto no cenário fictício | Causa raiz | Gravidade | Controle corretivo (versão corrigida) | Critério de aceitação | Teste de regressão | Limitações |
|---|---|---|---|---|---|---|---|---|---|---|
| **L1** | Autorização de escrita insuficiente (uma falha, três vetores) | Integridade e autorização da publicação do registro | A aprovação aceita: **(a)** assinatura de qualquer chave válida; **(b)** o *digest* informado pelo cliente, sem recalcular o conteúdo; **(c)** reutilização da mesma autorização | Um atacante com sessão de editor aprova a própria alteração (ex.: troca da carteira de depósito por uma carteira dele), altera o rascunho depois da aprovação ou reaproveita uma autorização antiga | Confiança em dados do cliente; ausência de vínculo entre autorização, signatário, conteúdo e consumo | **Crítica** | `WriteAuthorization` EIP-712 (domínio AEGIS-LabWrite v1), signatário igual ao aprovador configurado, digest recalculado no servidor, finalidade, versão e validade verificadas, consumo único e atômico em SQLite, denylist de `authId`, aprovador ≠ editor | Os três vetores são rejeitados; a escrita legítima é aceita uma única vez, inclusive sob concorrência; a alteração pós-aprovação exige nova aprovação; o emissor independente recusa evidência inválida | `apps/lab/test/fixed/write-authorization.test.ts`; antes/depois em `apps/lab/test-local/` | Não protege contra chave de aprovação roubada nem contra quem controla o servidor e o emissor ao mesmo tempo |
| **L2** | Isolamento de titularidade de documento (IDOR) | Confidencialidade | `GET /api/documents/:id` devolve qualquer documento a qualquer usuário autenticado | Um cliente fictício lê o informe de rendimentos de outro cliente fictício | Autorização por recurso ausente | **Alta** | Autorização por função e recurso: titular ou administrador; resposta 404 indistinguível para recurso alheio | Outro perfil recebe 404; o titular lê | `documents.test.ts` | IDs sequenciais continuam enumeráveis (sem impacto após o controle) |
| **L3** | Segurança de consultas SQL (injeção) | Confidencialidade e integridade do banco | A busca de documentos concatena o termo do usuário no SQL | `' OR 1=1 --` revela documentos de todos os clientes | Montagem de SQL por concatenação | **Alta** | Consultas parametrizadas + validação estrita do termo (tamanho e caracteres) | Entradas fora de especificação não ampliam o conjunto acessível; a busca legítima funciona | `documents.test.ts` | Cobre as consultas do laboratório; não é análise de todo SQL possível |
| **L4** | Upload e contenção de caminho | Integridade do sistema de arquivos e disponibilidade | O nome do arquivo vem do cliente e é concatenado ao diretório, sem limite de tamanho ou tipo | Path traversal grava fora da pasta de documentos (dentro do diretório temporário do teste); arquivo arbitrário aceito como “documento” | Confiança no nome do cliente; ausência de limites | **Alta** | Nome gerado pelo servidor, raiz de armazenamento isolada, verificação do caminho final, limite de bytes, cabeçalho `%PDF-` obrigatório, cota de arquivos por usuário | Gravação fora da raiz impossível; arquivo grande ou não-PDF recusado; PDF legítimo aceito | `upload.test.ts` | Não analisa malware nem o conteúdo do PDF; o tipo é verificado só pelo cabeçalho |
| **L5** | Sessão inadequada | Autenticação | Token determinístico por usuário, sem expiração, sem rotação no login, e o logout não invalida | Um token vazado vale para sempre; sair da conta não encerra o acesso | Sessão sem estado no servidor e sem ciclo de vida | **Alta** | Token aleatório de 256 bits guardado como HMAC no banco, expiração ociosa e absoluta, rotação a cada login, logout que revoga, cookie HttpOnly e SameSite=Strict, verificação de Origin | Sessão expirada ou encerrada é recusada; o login legítimo funciona e gera um token novo | `session.test.ts` | Sem MFA; cookie não usa Secure no http local (documentado) |
| **L6** | Segredo incorporado ao código | Confidencialidade de segredo; autenticação | Marcador sintético fixo no código (`AEGIS-LAB-BASELINE-SEGREDO-FICTICIO-SEM-VALOR`) usado para assinar sessões | Quem lê o código forja a sessão de um administrador | Segredo no código-fonte | **Crítica** | Segredo obrigatório por configuração local (`AEGIS_LAB_SECRET`, mínimo de 32 bytes); a inicialização é recusada sem ele; nenhum segredo no código, no build ou no histórico | Sem configuração válida, o servidor não sobe; o token forjado com o marcador é recusado | `startup-secrets.test.ts` + teste I9 do repositório | O marcador só existe na baseline local e não tem valor real |

## Defesas de base (D06), aplicadas na versão corrigida

- Validação estrita de entradas (Zod `strictObject` e limites).
- Hash de senha com scrypt (N=2^17, r=8, p=1, chave de 32 bytes, sal aleatório de 16 bytes; parâmetros da OWASP Password Storage Cheat Sheet).
- Comparação em tempo constante.
- Sessões com ciclo de vida.
- Autorização por função e recurso.
- Consultas parametrizadas.
- Armazenamento isolado de documentos.
- Limites de tamanho e quantidade.
- Segredo fora do código.
- Limite de requisições com `Retry-After`.
- Cabeçalhos de segurança (CSP, nosniff, no-referrer, frame-ancestors none).
- Auditoria com allowlist de campos.
- Erros genéricos sem stack trace.
- Bind apenas em loopback.

## Achados adicionais

Nenhum até o congelamento. Novos achados serão registrados aqui com data, sem alterar as linhas acima.
