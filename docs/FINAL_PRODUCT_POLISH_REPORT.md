# Final Product Polish: relatório

**Data e base:** 04/12/2026, a partir de 3344f35.

**Escopo:** acabamento localizado da camada de apresentação. Não é um novo redesign.

**Inalterados:**
- rules-v1.3 (sem rules-v1.4);
- núcleo;
- executor v13;
- contratos, recibos e bytecode da Sepolia (sem novas transações e sem publicar a v6);
- `package.json` e lockfile (sem novas dependências).

**Referência visual:** vídeo do protótipo enviado pelo participante. Foram extraídos 16 quadros localmente com o Chromium de testes. Nada do protótipo foi copiado.

## 1. Sepolia: sincronização da atualidade (achado real)

**Pergunta do mandato:** a captura anterior mostrava "versão corrente observada" na ficha enquanto o veredito e a dimensão 2 diziam "atualidade não confirmada". Era registro de estados diferentes ou inconsistência real?

**Diagnóstico:** **inconsistência real de apresentação.**

**Causa:** o resultado da consulta ficava preso no estado interno do componente de rede, dentro da ficha. O veredito, a dimensão 2 e o cabeçalho eram calculados só a partir da síntese local, que por desenho tem `freshness: NOT_CONFIRMED_LOCAL`. Nenhuma regra estava errada.

**Correção, só na apresentação (regras intocadas):**
- O resultado da consulta passa a ser **fonte única** (`AssessmentView` → `onResult`). A partir dele, `withNetwork()` atualiza o resumo da dimensão 2, o chip do veredito, a linha "Atualidade" da ficha e o indicador global do cabeçalho (evento `aegis:freshness`).
- `VERSAO_CORRENTE_OBSERVADA`: a dimensão 2 passa a "Válido · versão corrente observada na rede (bloco N)", e o chip diz "Versão corrente observada na Sepolia".
- `VERSAO_SUPERADA`: a dimensão 2 fica Crítica e um aviso no veredito pede nova verificação. A recomendação do núcleo **não** é recalculada, porque as regras estão congeladas.
- `NAO_CONFIRMADA`: tudo continua dizendo "não confirmada".
- Uma nova verificação reinicia o estado. O indicador global volta a "rede só sob demanda".

**Testes:**
- `freshness.spec.ts`, ao vivo com `AEGIS_LIVE_RPC=1`: confere veredito, dimensão 2 (tom e texto), ficha e cabeçalho sincronizados.
  - Execução real: bloco finalizado 12.269.825, versão corrente 5.
  - Métodos enviados: só `eth_chainId`, `eth_blockNumber`, `eth_getBlockByNumber`, `eth_getCode` e `eth_call`.
  - Nenhum dado da entrada sai do dispositivo.
- Teste sem rede: tudo permanece "não confirmada".
- Captura: `evidence/final-polish/screenshots/desktop-sepolia-ao-vivo-sincronizado-viewport.png`.

O provedor continua sendo único (PublicNode, R46).

## 2. Acabamento visual (Investor Shield)

| Pedido | O que foi feito |
|---|---|
| Menos bordas | Superfícies em vidro moderado (`--glass-bg` + `backdrop-filter`, só no cabeçalho, no formulário, no veredito e no impacto financeiro), com bordas finas neutras (`--line`) e raio de 22 px. Molduras coloridas grossas foram removidas do veredito, da comparação, das dimensões, do inspetor, dos cartões de estado e das tabelas |
| Imersão discreta | Fundo com duas luzes fixas (gelo e bronze) desenhadas em CSS, sem imagem. Entrada escalonada do resultado. Leve deslocamento nos itens interativos ao passar o cursor. Tudo é desligado com `prefers-reduced-motion` (teste existente) |
| Coluna esquerda após a análise | Mostra um **resumo do item verificado** (tipo, valor, mensagem que acompanhou), mais "Editar" e "Nova verificação". Abaixo, uma **biblioteca compacta de cenários** que verifica na hora. O rótulo de cada cenário é o **tipo** de entrada, nunca um resultado pré-calculado. No celular, a biblioteca fica **depois** do resultado e o cabeçalho de apresentação é ocultado |
| Diagrama financeiro com presença | Cartão "Impacto financeiro decodificado" com pílula de risco, nós maiores, a contradição dentro do cartão e a ficha em linguagem simples |
| Recomendação contextual | Para transação, a mesma saída do núcleo ganha redação de assinatura: PERIGO → "Não assine esta solicitação", ALERTA → "Confirme antes de assinar". Nenhuma classificação nova |
| Risco principal em linguagem simples | `plainRisk()` deriva da decodificação real. Exemplo: "Autoriza um endereço não registrado a gastar todo o seu aBRL, a qualquer momento, sem nova confirmação sua." |
| Dimensões perto da recomendação | Ordem: veredito (com sinais fortes) → impacto financeiro → quatro dimensões. Antes havia um cartão separado de sinais fortes e a faixa das cinco camadas entre eles |
| Recolher detalhes técnicos | Endereços completos, seletor e valor em unidades brutas ficam em "Dados brutos". As cinco camadas numeradas, o modelo semântico e a EVM registrada ficam em "Como foi analisado". Os detalhes extensos ficam em "Investigação técnica" |
| Consolidar repetições | Os sinais fortes entram no veredito sem repetir o motivo ("· é o motivo acima"). Os alertas críticos continuam **visíveis** (teste estático e de navegador) |
| Gelo e bronze | Anel gelo na seleção, ponto de estado nas dimensões, pílulas de tipo em bronze, barra de progresso gelo → bronze na Anatomia |
| Sem percentuais inventados | A barra de exposição do protótipo continua fora. O teste garante a ausência de porcentagem no resultado |

**Tipografia:** só fontes do sistema. A Geist do protótipo exigiria fonte externa ou empacotada, com revisão de licença, e não foi adotada.

## 3. Anatomia de uma fraude

Nenhuma etapa ou experimento foi alterado.

- **Indicador de etapa:** barra de progresso nativa (`<progress>`, 1 a 11) com rótulo acessível.
- **Navegação temporal:** etapa atual destacada com anel gelo e deslocamento ao passar o cursor.
- **Distinção entre execução ao vivo e evidência registrada:** legenda fixa no índice ("calculado nesta sessão" × "evidência registrada"), além dos selos de natureza já existentes.
- **Hierarquia da narrativa:** a síntese dos três cenários saiu do topo para depois da jornada. O primeiro viewport agora mostra a narrativa e a etapa atual.
- **A/B/C, mudanças de estado e evidências:** ganharam as mesmas superfícies do Investor Shield. As palavras não quebram mais no meio ("Reconhecid/o"): cartões e tabelas usam `overflow-wrap: break-word`, sem rolagem horizontal (matriz de larguras).

## 4. Homologação

| Verificação | Resultado |
|---|---|
| Percursos principais: início, caso do bônus, link reconhecido, código sem texto, comunicado adulterado, autorização ilimitada (desktop e mobile × claro e escuro), PDF (desktop × 2 temas), Anatomia e Trust Explorer | Aprovados. 69 capturas reais (viewport inicial e página inteira) em `evidence/final-polish/screenshots/` |
| Consulta ao vivo na Sepolia e falha de RPC | Aprovadas (§1) |
| Cabeçalho fixo | **Defeito real descartado:** o teste mede `getBoundingClientRect().top` = 0 depois de rolar 400, 1200 e 2400 px. O cabeçalho no meio das capturas de página inteira era **artefato de captura** (a página estava rolada no momento). Todas as capturas agora partem do topo |
| Contraste de textos secundários, rótulos e controles (17 seletores, composição das camadas translúcidas) | Escuro: mínimo 6,45:1. Claro: mínimo 5,18:1. **Achado corrigido:** a pílula bronze no tema claro media 4,41:1 e passou a 5,98:1 |
| WCAG | **Não** se declara conformidade. Foram medidos contraste, teclado, foco, movimento reduzido e escala de cinza, sem auditoria completa |

## 5. Validação final executada

Ver `docs/RELEASE_GATE_REPORT.md` §2 para os números desta versão.

## 6. Limitações

- O vidro (`backdrop-filter`) tem custo de renderização. Foi limitado a quatro superfícies; o perfil modesto emulado continua medido em `evidence/perf/performance.json`.
- A biblioteca de cenários usa os mesmos exemplos fictícios do formulário.
- Não houve teste com usuários.
