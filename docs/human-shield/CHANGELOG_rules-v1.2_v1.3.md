# Changelog — rules-v1.2 → rules-v1.3 (EP-03.3 Security Consistency)

- **Base:** rules-v1.2, commit `8a660c8` (tag `rules-v1.2-frozen`).
- **Nova versão:** rules-v1.3, commit `0f77322066167a1eb6cf329fbd9dade9e35cd93b` (tag `rules-v1.3-frozen`). **Sem avaliação independente.**
- **Origem:** auditoria `docs/EP032_RESSALVAS_AUDITORIA.md` (checkpoint `7f2680c`). Os casos R32-1..4 e AF-1..3 passam a ser casos de **desenvolvimento e regressão**.
- **Arquivos alterados em relação à v1.2:** `heuristics/human-shield.ts` e `heuristics/synthesis.ts`. Os outros 12 congelados ficam idênticos.

## P1 — contexto contraditório e associação por entidade (`walletRole`)

| Antes (v1.2) | Agora (v1.3) |
|---|---|
| Analisava a **frase** inteira; um termo de aviso na frase dominava | Analisa as **cláusulas** que citam a carteira, separadas por `, ; :` e por conectivos ("então", "mas", "mesmo assim", "por isso"…). Uma negação sobre a carteira A não neutraliza a instrução para B |
| "não envie para X" contava como aviso e também casava o verbo "envie" | Verbos **negados** ("não envie", "nunca transfira"…) são retirados antes de procurar instrução: contam só como aviso |
| Papéis: instrução, autorização, aviso, menção | Novo papel **contraditório**: aviso e instrução ou autorização na **mesma cláusula** |
| — | Agregação, do mais grave: instrução ou autorização inequívoca em alguma cláusula > contraditório > aviso > menção |

**Severidade para carteira cancelada:**
- instrução ou autorização → **alta (PERIGO)**;
- contraditório → **média (ALERTA)**;
- menção → **média (ALERTA)**;
- aviso inequívoco → **informativo** (`TEC-CARTEIRA-CANCELADA-AVISO`).

## P2 — conteúdo autêntico com pedido perigoso (`authenticatedFloor`)

| Sinal no comunicado autêntico | v1.2 | v1.3 |
|---|---|---|
| Pedido para **revelar ou transmitir** um segredo (senha, OTP, código, frase de recuperação, chave), por exemplo "informe sua senha respondendo a este e-mail" | OK | **PERIGO** |
| Pedido de credencial **ambíguo** ("confirme sua senha para continuar") | OK | **ALERTA** |
| Orientação de **login normal em canal oficial** ("digite sua senha no aplicativo oficial") | OK | OK (não eleva) |
| **Pressão para assinar** (SE-ASS-01) | OK | **ALERTA** (mínimo; outros indícios podem levar a PERIGO) |
| Comunicado educativo ("nunca pedimos senha…") | OK | OK |

- **Nova função:** `credentialRequestKind(texto)` → `compartilhar` | `autenticar_canal_oficial` | `ambiguo` | `null`. Ela só olha frases em que a SE-CRED-01 já dispararia, ou seja, com padrão e verbo de pedido, sem negação e sem descrição de golpe de terceiros.
- **Texto da recomendação:** "O comunicado corresponde ao registro institucional, mas a ação solicitada apresenta risco." O texto **não** afirma comprometimento institucional.
- **Autenticidade:** a procedência continua RECONHECIDA; a autenticidade histórica é preservada.

## Invariantes preservados

- Quatro dimensões independentes.
- Sem pontuação agregada: a saída é o máximo dos pisos.
- Autenticidade ≠ segurança; atualidade ≠ validade.
- Revogação autenticada, rollback e isolamento de autoridades.
- URL exata e normalização C1.
- Abstenção quando a informação é insuficiente.
