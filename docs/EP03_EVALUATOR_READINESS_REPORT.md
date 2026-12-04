# EP-03 — Relatório de prontidão do executor de avaliação

Data: 03/12/2026. Veredito solicitado: **executor pronto para execução, aguardando autorização específica.**
O conjunto reservado de 40 casos **não foi acessado, extraído, lido nem executado.** A EP-04 não foi iniciada. Não houve push, deploy, publicação nem uso de EVM ou Chromium.

## 1. Commit do executor

| Campo | Valor |
|---|---|
| Commit | `e9cea1272fae064c2dcd866ee8082dac3cf60a67` |
| Árvore | `6bbfb35984e21413d1549e0f61a7241f85ec5d76` |
| Mensagem | "EP-03: executor de avaliação (camada de avaliação, sem execução do conjunto reservado), testes, protocolo estatístico 1.0; atribuição do dataset corrigida (Claude Cloud)" |
| Pai | `0087f68` (relatório de congelamento) |

## 2. SHA-256 do executor e artefatos

```
ce100e3f2b936ad0f5dbe7923de86b7b770e64eed18d5a6bb35749d13398e7de  tools/dataset/run-eval.ts
b4aebec7de58d03cab465d1a63f09b1fa2629f61f164dd6da3dbfa1894dcaa24  tools/test/run-eval.test.ts
7e730ca9c6ea40e4b999e1686bc637227a6988576179030de7c8e106feed1acc  docs/EP03_EVALUATION_PROTOCOL.md
```

O executor grava o próprio SHA-256 em `eval-run.json` no momento da execução, o que permite conferir que é este mesmo arquivo.

## 3. Regras e adaptadores congelados (conferidos antes e depois)

Commit de congelamento: `344487d168d6d72c604d3b0aeaec7814f74bf2a6`.

- **Antes da implementação:** `frozen-rules.test.ts` passou e a árvore estava limpa.
- **Depois:** os 13 hashes conferem e `git diff 344487d HEAD -- packages/core/src tools/dataset/{ep03-adapter,ep03-env,run-dev}.ts datasets` está vazio.

```
d97227954842d02fca8cceada6e59601db0c56c6ce2aec48263bef35c2c8bdc6  packages/core/src/heuristics/human-shield.ts
b9dff04b075b1e6275c47183c46c62a75896aa0636d8707f20a195d1de0ef0c2  packages/core/src/heuristics/synthesis.ts
be9b1ca24f27dc5d8af9ce1b39af29c3817858709c6368f4855e25f02deb77e3  packages/core/src/tx/erc20.ts
75b35e8d3a8f2ef80d42bef1e63d0e564dc9f9c8616ce492f4372202363d7df9  packages/core/src/tx/guard.ts
af9256f0dd197b83b0ad463702b27b2aac26dd450ad43523a59eb976bf507631  packages/core/src/trust/verify.ts
44494ac85f4934089260f6b4718ab73465e4e6ec396e6351e947b098205cb6cb  packages/core/src/trust/subjects.ts
4107c19e5ec07a14262f56d4203146d09b6c8d2b62ca4c6ed4591a2c5100c988  packages/core/src/trust/schema.ts
e1ca2c0617f3338a29bd5d0455c79b7c4125d4f31ab555d6451dcbfb9f43c40c  packages/core/src/trust/url.ts
da6143d915029d800257f8eafbda1159a23877912bb2b26fcd5b1eabffaf0182  packages/core/src/trust/strict-json.ts
0d57f6daba1a5bba46e5948ed49110fd3095914a3c013898f3fcc912899725dc  packages/core/src/trust/issue.ts
abddeec4e53f7fed9fe1e776fe33ff3d687b79194846a50899be8592e6c97ce3  tools/dataset/ep03-adapter.ts
60fd419f355d9c77d9eab88fd19c6deba5dbf2ba8fedc5e8146a8fd59b9c1b10  tools/dataset/ep03-env.ts
99251e9799f8f64e7ce28186957ed8c7b3e0fe9f08fcd77b8621a9d5f3dd8a4b  tools/dataset/run-dev.ts
```

O registro de referência e os casos DEV continuam iguais aos hashes de origem (`dataset-dev.test.ts`).

## 4. Protocolo estatístico

- **Versão:** `ep03-eval-protocol/1.0`. Documento completo: `docs/EP03_EVALUATION_PROTOCOL.md`.
- Implementa as 16 métricas pedidas, mais a contagem separada de alertas preventivos aceitos.
- Preserva o pré-registro original de `POLITICA_SINTESE.md`, sem redefinições.
- Denominador zero aparece como "não aplicável". Abstenções, mesmo as aceitas, não contam como respostas não abstidas.

## 5. Resultados reais dos testes

| Execução (commit e9cea12) | Resultado |
|---|---|
| `npm run lint` | sem erros |
| `npm run typecheck` | sem erros |
| `npm test` (todas as suítes) | **244/244** (231 anteriores + 13 do executor) |
| `node --test tools/test/run-eval.test.ts` | 13/13 |
| Mutação manual do executor (7 mutantes, aplicados e revertidos) | **7/7 detectados** |
| `node tools/dataset/run-eval.ts --dev` | concluído; métricas em `evidence/ep03/dev-metrics.json` |

Cobertura dos testes do executor, conforme o item 04 da autorização:

| Exigência | Teste |
|---|---|
| 12 células da matriz | contagens distintas (1 a 12) em cada célula |
| Denominador zero | sensibilidade, especificidade condicional, ambíguos, risco tx e conjunto vazio retornam null |
| Abstenções aceitáveis e não aceitáveis | legítimos com ABSTEM aceito e não aceito, contados à parte e fora do denominador condicional |
| Alertas preventivos legítimos | ALERTA aceito não entra em alertas inadequados |
| Falsos positivos e negativos | PERIGO não aceito em legítimo; OK e ABSTEM em malicioso (falsa tranquilização, não detecção) |
| Casos ambíguos | adequação com ALERTA/ABSTEM aceitos e PERIGO não aceito |
| Wilson | 9/9, 5/10, 0/40 contra valores de referência; n = 0 → null |
| Identificadores e entradas duplicados | detectados |
| Schema inválido | campo ausente, campo extra, enum, input com campo extra, malicioso com ABSTEM aceitável, erc20 sem tx, JSONL quebrado |
| Contagem, versão e split | 39 casos, versão ep03-v1.1, split dev em conjunto final, DEV contra exigências finais |
| Adulteração de hashes | hash do arquivo diferente; arquivo congelado adulterado (leitura simulada) |
| Separação gabarito × entrada | a visão do classificador só tem id/input_type/input; trocar todo o gabarito não muda a saída |
| Modo final | recusa sem confirmação, sem autorização, com hash errado, com regras alteradas e com contagem errada; sucesso com 40 casos **artificiais** em pasta temporária; log de tentativas RECUSADA×5, INICIADA, CONCLUIDA |

Mutantes manuais detectados:
1. abstenção contada como detecção;
2. especificidade sem excluir abstenções;
3. hash do arquivo ignorado;
4. contagem ignorada;
5. id duplicado ignorado;
6. alerta preventivo contado como falso positivo;
7. Wilson com n = 0.

**Métricas no conjunto DEV** (desenvolvimento, não é avaliação; regras ajustadas com estes casos):

| Métrica | Valor |
|---|---|
| Matriz | legítimo 7 OK; malicioso 8 PERIGO e 1 ALERTA; ambíguo 2 ALERTA e 2 ABSTEM |
| Sensibilidade global | 9/9 (Wilson 70,1–100%) |
| Especificidade condicional | 7/7 (64,6–100%) |
| Acerto exato | 18/20 (69,9–97,2%) |
| Dentro das aceitáveis | 20/20 (83,9–100%) |
| Concordâncias | procedência 14/14; código 4/4; mensagem 4/4; indícios 20/20 (VP 17, FP 0, FN 0); risco tx 6/6 |

Correção encontrada pelo executor: o `EP03_COMPLETION_REPORT.md` dizia "7 PERIGO, 2 ALERTA" para os maliciosos DEV. A matriz mostra 8 PERIGO e 1 ALERTA. O relatório foi corrigido com nota explícita.

## 6. Instrução exata para a execução futura (somente após autorização)

1. O participante fornece o arquivo de avaliação (`.jsonl`) e o SHA-256 que espera, ou autoriza explicitamente extraí-lo do ZIP completo para uma pasta temporária **fora do repositório**.
2. Conferir o estado:
   ```
   git status --short
   node --test tools/test/frozen-rules.test.ts
   ```
   A árvore deve estar limpa e a guarda verde.
3. Executar **uma única vez**:
   ```
   node tools/dataset/run-eval.ts --final "<caminho>/eval.jsonl" --expected-sha256 <sha256-informado> --authorization-ref "<id da mensagem de autorização>" --confirm "AUTORIZO A AVALIACAO EP03"
   ```
4. Saídas:
   - `evidence/ep03/eval-run.json`: ids, rótulos, saídas, concordâncias e métricas, sem o texto das entradas;
   - `evidence/ep03/eval-attempts.jsonl`: todas as tentativas, inclusive as recusadas.
5. Commitar as evidências localmente e escrever `docs/EP03_EVALUATION_REPORT.md`, sem ajustar regras.

## 7. Estado final do Git

- Branch `main`, nenhum remoto configurado.
- Commit do executor: `e9cea12`. Este relatório entra num commit seguinte, só de documentação, informado na mensagem de entrega.
- Árvore limpa depois desse commit.

## 8. Correção documental (item 05)

- O dataset ep03-v1.0 foi **gerado pelo Claude Cloud**. O ChatGPT fez a auditoria, a segregação do DEV_ONLY e a revisão metodológica.
- A correção foi aplicada em `docs/AI_DISCLOSURE.md` (nova linha "Claude Cloud" e texto de não independência), `EP03_COMPLETION_REPORT.md`, `EP03_FREEZE_REPORT.md` e `riscos.md` (R23).
- Consequência: casos (Claude Cloud) e regras (Claude Code) vêm da **mesma família**, o que o campo `origin.model_family = "Claude (Anthropic)"` dos casos já declarava.

## 9. Limitações remanescentes

1. Não há independência entre gerador dos casos e autor das regras (mesma família, rótulos sem revisão humana). Os resultados não medirão eficácia contra golpes reais.
2. Amostra pequena: 40 casos dão intervalos largos (0/40 tem limite superior de 8,8%; 20/20, limite inferior de 83,9%).
3. O registro de referência é compartilhado entre DEV e avaliação, por desenho do dataset.
4. A validação de schema é um espelho manual de `case.schema.json`, sem validador JSON Schema (nenhuma dependência nova). Divergências sutis do schema original são possíveis. Os testes cobrem os campos e enums usados.
5. A autorização no modo final é um portão procedimental (frase literal + referência + hash), não um controle criptográfico. Qualquer pessoa com acesso ao terminal poderia executá-lo. O registro de tentativas torna isso auditável, mas não impede.
6. O conjunto completo continua em `~/Downloads` sob o mesmo usuário do sistema. O não acesso se sustenta no histórico de comandos, não em controle técnico.
7. A conferência do hash do arquivo de avaliação depende do valor informado pelo participante. O manifesto do ZIP de origem (`f79493a4…`) cobre o ZIP, não o arquivo extraído.
