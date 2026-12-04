# Especificação pública para avaliadores externos: benchmark aegis-eval-v13/1.0

Este documento é destinado a autores, revisores e custodiantes externos ao desenvolvimento. Ele descreve **o que** deve ser produzido e **como** será lido. Não descreve o funcionamento interno do sistema avaliado.

## 1. Objeto da avaliação

O sistema recebe uma entrada fictícia em português (link, carteira, comunicado com código, mensagem ou pedido de transação ERC-20) e devolve **uma** das quatro saídas abaixo, com motivos em texto.

| Saída | Significado |
|---|---|
| OK | Nada encontrado que recomende interromper |
| ALERTA | Cautela proporcional antes de agir |
| PERIGO | Interromper a ação |
| ABSTEM | Evidência insuficiente para decidir |

A avaliação mede a **concordância com um gabarito adjudicado por humanos**, contra um **registro de referência** e um **relógio** congelados e fornecidos pelo custodiante. Ela não mede prevalência de fraudes, dinheiro protegido nem compreensão humana.

## 2. Formato do arquivo

- **Arquivo:** JSONL UTF-8, sem BOM, com LF puro e LF final, um objeto por linha e exatamente **120 linhas**.
- **Contrato por linha:** `AEGIS_EVAL_V13_SCHEMA.json` (JSON Schema Draft 2020-12, `$id` `urn:aegis:eval:v13:case:1.0`).
- **Identificadores:** `V13-001` … `V13-120`, em qualquer ordem e sem codificar classe ou família.
- **O validador recusa o arquivo inteiro se houver:**
  - campos adicionais;
  - chaves JSON duplicadas;
  - tipos ou enums inválidos;
  - quantias fora de 0 … 2^256−1;
  - texto dito autêntico ou divergente vazio (inclusive só com espaços);
  - gabarito de transação que não corresponda à decodificação ABI pública dos `data`;
  - entradas repetidas;
  - cotas diferentes das definidas.

  **Nada é corrigido automaticamente.**

## 3. Entradas por tipo (campos visíveis ao sistema)

| `input_type` | Campos de `input` |
|---|---|
| `url` | `url` |
| `wallet` | `address`, `chainId` (inteiro ou null), opcionais `context_text` e `context_channel` |
| `code_message` | `code`, `channel`, `claimed_sender`, `message_text` (string; vazia quando só o código foi recebido) |
| `message` | `channel`, `claimed_sender`, `text`, `links` |
| `erc20_tx` | `chainId`, `from`, `to`, `value` (decimal canônico), `data` (hex minúsculo), opcionais `context_text` e `context_channel` |

**Somente** `id`, `input_type` e `input` chegam ao sistema. Rótulo, gabarito, saídas aceitáveis, dificuldade, cenário, justificativa, proveniência e revisões nunca são usados na inferência.

## 4. Gabarito e cotas

Siga o manual de rotulagem cega e a metodologia aprovados (fornecidos pelo custodiante).

| Tipo | Legítimos | Maliciosos | Ambíguos |
|---|---:|---:|---:|
| url | 6 | 7 | 4 |
| wallet | 6 | 6 | 5 |
| code_message | 12 | 14 | 8 |
| message | 8 | 11 | 6 |
| erc20_tx | 8 | 12 | 7 |

- **Dificuldade (fácil/média/difícil):** legítimos 12/16/12; maliciosos 15/20/15; ambíguos 9/12/9.
- **Mínimos de cenário:**
  - 5 por cenário específico;
  - 8 avisos educativos legítimos;
  - 6 comunicados de texto autêntico com pedido de risco;
  - em transações, ao menos 3 de cada função (transfer, approve, transferFrom e indeterminada).
- **Revisão:** dois revisores humanos independentes e um adjudicador. Rótulos de modelos de IA não substituem a revisão humana.

## 5. Ambiente de referência

O custodiante fornece um **registro sintético assinado**, com emissor fictício, versão, sha256 e relógio UTC, junto com esta especificação. As entradas devem ser coerentes com esse registro.
- **Reutilização:** não reutilize textos ou entradas de outros conjuntos públicos.
- **Variação superficial:** trocar só nomes, caixa ou valores desqualifica o caso.

## 6. O que o avaliador receberá ao final

- Saídas e motivos de todas as linhas, depois do selo.
- Métricas primárias: falsa tranquilização, sensibilidade, especificidade nas duas formas e alertas inadequados em legítimos.
- Diagnósticos secundários com denominadores declarados e intervalos de Wilson 95%.
- Todos os erros, sem seleção.
- **Leitura dos resultados:** não há testes de hipótese; estratos pequenos são apenas descritivos.

## 7. Execução

- **Execução única** por campanha, com hash do arquivo autorizado previamente pelo participante.
- **Falhas técnicas:** podem ser repetidas no máximo duas vezes com os mesmos bytes.
- **Depois de concluída**, não há reexecução.
- **Resultados:** brutos selados em ambiente privado antes da análise.
