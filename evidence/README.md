# evidence/

Somente evidências **sanitizadas** em JSON, no formato `aegis.evidence/v1` (`tools/lib/evidence.ts`): schema, id, etapa, cenário, commit, instante, versões de ferramentas, resultados e limitações.

Proibido: tokens, senhas, cookies, assinaturas completas, chaves, dados pessoais, caminhos absolutos de usuário. O teste `tools/test/secrets-evidence.test.ts` valida todos os arquivos daqui. Saídas brutas ficam em `evidence/raw/` (ignorado pelo git) e nunca são publicadas.

O campo `commit` registra o HEAD no momento da geração; a evidência é versionada no commit seguinte.
