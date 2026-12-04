# Next Generation — pesquisa competitiva × repositório

Data: 03/12/2026. Base: `AEGIS_Inteligencia_Competitiva_D10.zip` (sha256 `cfa42c7e…`), extraído em pasta isolada fora do repositório. As imagens de terceiros não foram incorporadas.
Regras: **rules-v1.2 (inalterada)**. Sem push, deploy, dependência nova ou ferramenta suspensa. Os novos casos de avaliação não foram acessados. A EP-04 não foi iniciada.

## 1. Comparação: recomendação × estado real

| Recomendação da pesquisa | Estado antes desta etapa | Ação |
|---|---|---|
| Invalidar o resultado ao mudar entrada, exemplo, rede, finalidade, mensagem ou arquivo; descartar respostas fora de ordem | **Lacuna real:** o resultado anterior persistia ao editar, e não havia proteção contra resposta atrasada | **Implementado:** `changed()` em todos os campos materiais e exemplos; identificador de requisição descarta respostas obsoletas |
| Código sem mensagem: "Código encontrado no registro", convidando a comparar | **Lacuna real:** o veredito "Nada contradiz o registro" e a face 1 "Reconhecido" sugeriam conteúdo autenticado | **Implementado:** título, motivo, ação e face 1 limitados ao código |
| Caso do bônus e da permissão ilimitada na primeira tela e na rota da banca | Existia só como exemplo dentro do modo Transação | **Implementado:** cartão "Caso em destaque" na página inicial, link direto `#/?caso=bonus` (identificador restrito) e entrada no Trust Explorer |
| Ordem recomendação → efeito → ação → limites; quem gasta, quanto e quando | Já existia (Excellence: veredito e efeito financeiro visual) | Mantido |
| Reverificação de A (revogado) e B (fora do registro, inalterado) | Parcial: A antes/depois e B só depois | **Implementado:** tabela A/B com resultados reais em v1 e v2 |
| Assinatura da autorização ≠ assinatura da publicação | Não explícito | **Implementado:** dois cartões na etapa 8 (digest da autorização × hash do registro v2) |
| Registro ≠ revogação de allowance em blockchain | Não explícito | **Implementado:** nota na etapa 8 |
| Cópia alterada recusada pela causa verdadeira (não "assinatura inválida" genérica) | Já existia: as etapas 2 e 6 exibem o motivo real do núcleo | Mantido |
| Rótulos de origem: calculado na sessão, exercício local, ciência v1.0, exemplo fictício | Dois rótulos | **Implementado:** quatro tipos, com "Exemplo fictício" sempre presente |
| Cada caso aponta para a prova correspondente | Parcial | **Implementado:** links das etapas 5, 10 e 11 para `#/evidencias/<aba>`, com aba validada |
| Placeholders com contraste insuficiente (4,17 e 4,26:1 medidos pela pesquisa) | Placeholder do navegador | **Ajustado:** `::placeholder` com `--text-2` (contraste não medido em navegador; R28) |
| Estado de carregamento visível | Só o botão mudava | **Implementado:** região de status "Verificando…" |
| Teste humano de compreensão e leitor de tela | Não realizado | **Pendente** (participante) |
| Simulação pré-transação, testnet, C2PA, ZK, IA explicativa | — | **Fora do escopo** (bloqueios ou recomendação da própria pesquisa); não implementado |
| Escore universal ou selo de investimento seguro | — | **Descartado**: contraria "nenhuma compensa a outra" |

## 2. Ressalvas da EP-03.2

Ver `docs/EP032_RESSALVAS_AUDITORIA.md`:
- **R33:** mecanismo reproduzido e mitigado.
- **R32 e R34:** três hipóteses reproduzidas.
- **Proposta rules-v1.3:** aguardando autorização; núcleo não alterado.

## 3. Resultados medidos (commit `d7bdb03`)

| Verificação | Resultado |
|---|---|
| Lint, typecheck, build | sem erros |
| `npm test` | **302/302** (+2 de interface) |
| Interface (renderização estática) | 16/16: código sem texto; invalidação em todos os campos materiais; Anatomia com quatro rótulos de origem, controle A/B e papéis das assinaturas |
| Integridade | v1.0 e v1.1 (Git) e v1.2 (árvore): 3/3 |
| Evidência | `evidence/nextgen/checks.json` (6/6) |

**Limitação:** a invalidação de estado é verificada estruturalmente (todo `onChange` material chama `changed()`; respostas obsoletas são descartadas por identificador). Não há teste comportamental em navegador, porque o Chromium está suspenso e não há jsdom (dependência nova).

**Roteiro manual sugerido:**
1. Verifique um exemplo e depois edite o campo: o resultado some imediatamente.
2. Verifique "Revogar permissão" e clique logo em "Permissão ILIMITADA": só o resultado do segundo aparece.
3. Cole só "AUR-7K2M-Q9PX": o título deve ser "Código encontrado no registro".
4. Abra `#/?caso=bonus`.
5. Na Anatomia, faça as etapas 7 a 9 e confira a tabela A/B e as duas assinaturas.

## 4. Pendências que dependem de autorização

1. rules-v1.3 (P1 e P2).
2. Novo benchmark independente, preparado por outra frente.
3. Publicação (9.2-A).
4. EVM e Chromium.
5. Testnet (D13).
6. Termos das ferramentas de IA.
7. Teste com pessoas.
