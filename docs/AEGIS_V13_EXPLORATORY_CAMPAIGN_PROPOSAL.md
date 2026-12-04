# Proposta técnica: campanha exploratória v13 (alternativa separada)

**Data:** 04/12/2026.

**Estado:** **proposta técnica, não executada.** Nenhum caso foi gerado, recebido ou executado. Nada aqui ativa a campanha nem altera o protocolo oficial `ep03-eval-protocol/1.2`, o schema `aegis-eval-v13/1.0` ou o executor congelado.

**Base:** proposta OLNP do custodiante, que está no ZIP auditado como `AEGIS_V13_EXPLORATORY_PROTOCOL_PROPOSAL.md`, e autorização do participante de 04/12/2026, que vale **exclusivamente para a preparação** de uma alternativa separada.

## 1. Identidade e separação

| Item | Valor proposto |
|---|---|
| Identificador da campanha | `aegis-v13x-exploratory-01` |
| Protocolo | `ep03-explore-protocol/0.1` (documento próprio, congelado antes de qualquer caso) |
| Contrato de casos | `aegis-eval-v13x/0.1`, schema próprio. Diferenças em relação ao oficial: `human_label_review` aceita **apenas** `false`; campo obrigatório `label_status: "PROVISORIO"`; campo obrigatório `readers` com o número real de leitores e a natureza de cada um (humano ou IA) |
| Executor | Módulo isolado `tools/dataset/v13x/`. Reaproveita as primitivas de custódia de `campaign.ts` (ledger de tentativas, recibo, selo) **por importação**, sem editar arquivos congelados. Tag própria: `eval-v13x-executor-frozen-v1` |
| Ambiente de referência | O mesmo fixture aceito tecnicamente (`eabc12d7…`), referenciado por hash. A execução oficial continua bloqueada pelas suas próprias pré-condições |
| Raiz de campanhas | `~/.aegis-d10-eval/campaigns-exploratory/`, separada da oficial |

**Barreiras automáticas propostas:**

1. O executor exploratório recusa um manifesto com `protocol` oficial.
2. O executor oficial recusa `aegis-eval-v13x`.
3. Um teste garante que nenhum arquivo do congelamento oficial (v2 e v3) mudou.

## 2. Métricas pré-registradas (antes de qualquer acesso aos casos)

| Métrica | Definição | Denominador |
|---|---|---|
| Concordância exata com rótulos provisórios | saída AEGIS = rótulo provisório | todos os casos válidos |
| Concordância aceitável | saída ∈ alternativas aceitáveis registradas | idem |
| Tranquilização indevida | caso malicioso provisório classificado como OK | casos maliciosos provisórios |
| Alerta inadequado | caso legítimo provisório com ALERTA ou PERIGO | casos legítimos provisórios |
| Abstenção | saída ABSTEM | todos |
| Falhas técnicas | erro de execução | todos |

**Regras de cálculo e publicação:**
- Todas as proporções vêm com contagens brutas e intervalo de Wilson de 95%.
- Não há métrica composta, nem seleção ou reclassificação posterior.
- Tudo é publicado, inclusive erros, abstenções e dados ausentes.

**Redação obrigatória:** "concordância com rótulos provisórios internos em ambiente sintético". **Proibido:** "validação humana independente", "eficácia em investidores" ou combinar estes números com os da campanha oficial.

## 3. Rótulos provisórios, autoria e cegamento

1. **Autoria:** recebe só a especificação pública, o registro autorizado e o relógio. Não tem acesso às regras, aos mutantes, a conjuntos anteriores nem a resultados.
2. **Identificação:** IDs opacos, ordem embaralhada com semente registrada.
3. **Rotulagem:** quem rotula recebe a entrada sem a decisão do autor.
   - Se houver um humano, ele faz uma leitura e uma segunda passagem em outra ordem, com a primeira ficha oculta. Isso mede consistência individual, não independência.
   - Se só houver IA, os rótulos ficam provisórios com justificativa. **Não se inventa um segundo revisor nem uma ata de adjudicação.**
4. **Implementador:** o executor (Claude Code) **não** recebe as entradas nem os gabaritos antes do selo e da autorização de execução.

## 4. Custódia, execução única, manifestos e hashes

- **Custodiante (Astra):** sela as entradas, a referência provisória, as alternativas, as justificativas, a ordem, os denominadores e o programa de análise (SHA-256 de cada artefato). O manifesto privado referencia o fixture `eabc12d7…`, o executor por tag e as rules-v1.3 (`0f77322`).
- **Autorização de execução:** emitida pelo participante, com o hash do conjunto e do manifesto, e literal própria. Não reutiliza a literal oficial.
- **Execução única concluída:**
  - toda tentativa é registrada antes de começar;
  - falha puramente técnica admite no máximo **duas** novas tentativas, com os mesmos bytes, sem consulta a saídas parciais;
  - comprometimento do cegamento, mudança de hash ou esgotamento das tentativas encerra a campanha com incidente.
- **Saídas:** brutas e seladas, com recibo SHA-256 e relatório marcado como **EXPLORATÓRIO**.

## 5. Limitações explícitas

- Não há revisão humana independente do gabarito. Autoria e rotulagem podem ter viés comum, e intervalos amostrais não corrigem esse viés.
- Material sintético não mede eficácia com investidores reais.
- Todo material usado aqui fica **fora** de qualquer futuro benchmark apresentado como inédito e independente.
- O resultado não substitui nem antecipa a campanha oficial `ep03-eval-protocol/1.2`.

## 6. Próximos passos (cada um exige decisão expressa do participante)

1. Aprovar o desenho, o identificador e as métricas em ata, antes de qualquer acesso a casos.
2. Autorizar a implementação e o congelamento do executor exploratório isolado.
3. Autorizar o custodiante a **produzir material próprio** para a campanha exploratória, sem usar o conjunto reservado.
4. Autorizar a execução única.

Nenhum desses passos foi executado.
