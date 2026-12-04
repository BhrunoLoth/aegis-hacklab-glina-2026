# Playbook de resposta a incidente — AEGIS (D07)

> Procedimento para a instituição fictícia "Aurora Investimentos". Todos os nomes, endereços e códigos são fictícios.
> Tempos de **0–5, 5–10, 10–20 e 20–30 min são metas planejadas**, não medições. Os tempos medidos no exercício
> local estão separados na seção 5 e cobrem só a execução automatizada.

## 1. Cenários cobertos

| Cenário | Exemplo | Severidade inicial |
|---|---|---|
| Carteira oficial comprometida ou publicada por engano | Carteira de aportes exposta | CRÍTICA |
| Site/domínio falso em circulação | `aurora-lnvest.example` | ALTA |
| Comunicado falso usando o nome da instituição | SMS pedindo senha | ALTA |
| Conta de editor ou aprovador comprometida | Rascunho não reconhecido no painel | CRÍTICA |
| Chave da autoridade do registro sob suspeita | Assinatura fora do processo | CRÍTICA (fora do escopo automatizado; ver limitações) |

## 2. Papéis (separação de responsabilidades)

| Papel | Quem (lab) | Pode | Não pode |
|---|---|---|---|
| Coordenador do incidente | `carla.admin` | Classificar severidade, exportar auditoria, encerrar | Aprovar a própria alteração |
| Editor | `ana.editora` | Preparar rascunho (REVOGAR/ADICIONAR) | Aprovar ou publicar |
| Aprovador | `bruno.aprovador` | Revisar o resumo recalculado localmente e assinar a WriteAuthorization | Editar o rascunho aprovado |
| Emissor (operação isolada) | Processo `tools/issuer` | Verificar a evidência de forma independente e assinar a nova versão | Aceitar autorização já consumida, de outra versão ou de outro aprovador |
| Comunicação | Coordenador | Redigir orientação ao investidor | Enviar mensagem sem referência verificável (código no registro) |

Nenhuma decisão de publicação depende de uma pessoa sozinha: a alteração exige editor, aprovador com chave própria e emissor que reverifica tudo (EP-02).

## 3. Fases

### Fase 1 — 0 a 5 min: detecção e classificação
- **Gatilhos:** relato de investidor; resultado PERIGO/ALERTA recorrente no verificador para o mesmo item; evento inesperado na auditoria do painel; alerta de um parceiro.
- **Ações:** analisar a mensagem relatada no AEGIS; identificar o item afetado (URL, carteira, comunicado, conta); atribuir a severidade da tabela 1.
- **Registros:** horário do relato, item afetado, resultado do AEGIS, severidade, responsável.
- **Saída:** incidente aberto com severidade e coordenador.

### Fase 2 — 5 a 10 min: contenção e preservação de evidências
- **Ações:** exportar a auditoria do painel (já sem segredos); conferir rascunhos e autorizações pendentes e não aprovar nada pendente sem revisão; se houver suspeita de conta, encerrar as sessões (troca do segredo de sessão invalida todas) e bloquear a conta afetada.
- **Registros:** cópia da auditoria com hash, lista de autorizações pendentes, contas bloqueadas.
- **Saída:** nenhuma publicação nova possível sem o fluxo completo; evidências preservadas.

### Fase 3 — 10 a 20 min: alteração do registro e aprovação
- **Ações:** o editor prepara um rascunho que REVOGA o item comprometido e ADICIONA um comunicado de alerta com código verificável; o aprovador confere o resumo recalculado localmente (não o texto do servidor) e assina a WriteAuthorization (EIP-712, uso único, versão-base fixa).
- **Registros:** id do rascunho, authId, hash da alteração.
- **Saída:** autorização assinada e consumida uma única vez.

### Fase 4 — 20 a 30 min: publicação e orientação
- **Ações:** o emissor verifica a evidência e assina a nova versão do registro; confirmar no verificador que o item aparece como CANCELADO e o alerta como RECONHECIDO; publicar a orientação ao investidor que aponta o código do alerta e o verificador.
- **Registros:** versão publicada, resultado do verificador, texto da orientação.
- **Saída:** registro atualizado e conferido.

### Encerramento (após 30 min, sem meta de tempo)
- **Critérios:** item revogado no registro publicado; alerta reconhecido pelo verificador; auditoria preservada; contas afetadas recuperadas ou mantidas bloqueadas; causa registrada.
- **Pós-incidente:** revisão em até 5 dias úteis (meta) com lições aprendidas e, se necessário, nova regra ou teste de regressão.

## 4. Modelo de orientação ao investidor (não enviada no exercício)

> Aurora Investimentos (empresa fictícia): a carteira de aportes 0x8bdC…dfAF0 foi desativada. Não envie valores para ela. Confira a carteira vigente no verificador AEGIS com o código AUR-9QX4-K7MT. A Aurora nunca pede senha, frase-semente ou assinatura de carteira por mensagem.

## 5. Exercício local executado (fictício)

- **Script:** `tools/incident/exercise.ts`; executável: `node tools/incident/run-exercise.ts`; teste: `tools/test/incident-exercise.test.ts`.
- **Ambiente:** laboratório corrigido em 127.0.0.1, chaves descartáveis, relógio injetado, ledger em memória. Nenhum sistema externo, nenhuma mensagem real.
- **Evidência:** `evidence/ep03/incident-exercise.json` (commit de referência f2bfbe2).

| Fase planejada | Ação executada | Resultado | Tempo medido (automação) |
|---|---|---|---|
| 0–5 min | Mensagem fictícia analisada | PERIGO (SE-SIG-01, SE-FIN-01, SE-AUT-01) | 6 ms |
| 5–10 min | Auditoria exportada | HTTP 200, evento preservado sem segredos | 8 ms |
| 10–20 min | Rascunho REVOGAR carteira + ADICIONAR alerta | Rascunho criado | 35 ms |
| 10–20 min | Aprovação com WriteAuthorization | Aprovado, consumo único | 49 ms |
| 20–30 min | Emissão independente | Registro v4 assinado | 18 ms |
| 20–30 min | Conferência no verificador | Carteira CANCELADA, alerta RECONHECIDO | 19 ms |

**O que o exercício não mede:** tempo de decisão humana, leitura do resumo pelo aprovador, coordenação entre pessoas, comunicação real. Os milissegundos acima não sustentam a meta de 30 min; mostram apenas que as etapas técnicas funcionam encadeadas.

## 6. Limitações
- Comprometimento da chave da autoridade do registro não tem rotação automatizada nesta versão; o procedimento é manual e está registrado como risco (R21 e riscos de chave).
- O exercício foi feito por uma pessoa que conhece o roteiro; não é um teste de prontidão de equipe.
