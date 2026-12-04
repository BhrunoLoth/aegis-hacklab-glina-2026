# R33 — execuções repetidas da suíte (03/12/2026, HEAD 4a5266c + arquivos não versionados da auditoria)

| Execução | Resultado | Teste reprovado | Arquivo apontado |
|---|---|---|---|
| run1 | # pass 300 # fail 0  | - | - |
| run2 | # pass 300 # fail 0  | - | - |
| run3 | # pass 299 # fail 1  | todas as evidências versionadas seguem o schema e estão sanitizadas | evidence/ep032-audit/hypotheses.json |
| run4 | # pass 299 # fail 1  | todas as evidências versionadas seguem o schema e estão sanitizadas | evidence/ep032-audit/hypotheses.json |
| run5 | # pass 299 # fail 1  | todas as evidências versionadas seguem o schema e estão sanitizadas | evidence/ep032-audit/hypotheses.json |
| run6 | # pass 299 # fail 1  | todas as evidências versionadas seguem o schema e estão sanitizadas | evidence/ep032-audit/hypotheses.json |

Execuções 1–2 ocorreram antes da criação de evidence/ep032-audit/hypotheses.json (formato próprio, ainda fora do schema); 3–6, depois. Arquivos TAP completos ficaram no diretório temporário da sessão.
