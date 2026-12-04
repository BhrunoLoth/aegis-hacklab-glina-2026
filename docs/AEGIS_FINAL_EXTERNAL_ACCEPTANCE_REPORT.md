# AEGIS: relatório de aceite externo final

**Data:** 04/12/2026 (BRT).

**Ambiente:** produção pública.
- Demo: `https://aegis-hacklab-glina-2026.pages.dev` (Cloudflare Pages, deploy manual do participante).
- Repositório: `https://github.com/BhrunoLoth/aegis-hacklab-glina-2026` (commit público `f3800f2ec1769bf4491eea8215f56e661c565212`).

**Método:**
- só navegação normal, por um navegador real (Chromium do Playwright, a partir da máquina do participante), com os exemplos fictícios autorizados;
- nenhum teste ofensivo;
- nenhum novo deploy, push ou correção.

## 1. Parecer

**GO COM RESSALVAS.**

O produto publicado funciona por inteiro nos percursos homologados, nos dois temas, no desktop e no celular, com zoom emulado de 100% a 200%. Os cabeçalhos de segurança e a CSP estão ativos, e não há exposição de material privado. As ressalvas são três achados de severidade média e baixa (§5). Nenhum bloqueia a submissão. Corrigi-los exige um hotfix de apresentação, um novo push e um novo deploy, que dependem de autorização.

## 2. Integridade da publicação (`evidence/external-acceptance/integrity.txt`)

| Verificação | Resultado |
|---|---|
| Arquivos servidos × manifesto aprovado (`866da47c…`, 87 arquivos) | **30/30** arquivos conferem byte a byte. As 56 variantes `.br`/`.gz` são pré-compressões. `index.html` é servido em `/`: `/index.html` responde 308 para `/`, o comportamento padrão do Cloudflare Pages |
| `_headers` | Consumido pelo Cloudflare e aplicado como cabeçalhos; não é servido como arquivo |
| Hotfix efetivamente servido | `app.js` `46ade05a…` e `styles.css` `084b87f4…` iguais ao hotfix. Matriz D01–D14 inteira na barra do Trust Explorer |
| HTTPS | `http://` responde 301 para `https://`. HSTS `max-age=31536000` |
| CSP real | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://ethereum-sepolia-rpc.publicnode.com; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests` |
| Demais cabeçalhos | `x-frame-options: DENY`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `permissions-policy` restritiva, COOP e CORP `same-origin` |
| Acesso sem login | Demo e repositório responderam 200 sem autenticação |
| Materiais privados e laboratório vulnerável | Não servidos. Caminhos de baseline, `docs/internal`, `docs/v13` e `.env` devolvem apenas o `index.html` do app (fallback de rota), nunca o conteúdo. No repositório público, o arquivo da baseline responde 404 |

## 3. Homologação funcional na demo pública

O roteiro executado, o log e as capturas estão em `evidence/external-acceptance/`. Projetos: desktop (1440×900) e celular (Pixel 7).

| Percurso | Desktop | Celular | Observação |
|---|---|---|---|
| Link oficial → "Nada contradiz o registro" (Reconhecido) | ✅ | ✅ | Claro e escuro |
| Link parecido → "Não aja por esta mensagem" | ✅ | ✅ | |
| Código sem texto → "Código encontrado no registro" | ✅ | ✅ | |
| Comunicado adulterado → "Confirme antes de agir", com divergência destacada | ✅ | ✅ | |
| Mensagem com pressão e pedido de senha → sinais fortes visíveis | ✅ | ✅ | |
| Carteira oficial (rede e finalidade) → "Nada contradiz o registro" | ✅ | ✅ | |
| Cinco transações → BAIXO, PERIGO, BAIXO, BAIXO, INDETERMINADO | ✅ | ✅ | Igual ao esperado |
| Invalidação de resultado obsoleto ao editar | ✅ | ✅ | |
| PDF oficial reconhecido; PDF adulterado `UNRECOGNIZED` | ✅ | n/a | Upload homologado no desktop. Bytes dos PDFs servidos iguais aos do repositório |
| Caso do bônus → "Não assine esta solicitação"; dimensões por teclado (Home/End) | ✅ | ✅ | |
| Experiência guiada (3 etapas e conclusão) e glossário | ✅ | ✅ | |
| Anatomia de uma fraude, 11 etapas executadas | ✅ | ✅ | No celular, depois de fechar a Ajuda (achado M-01) |
| Trust Explorer: 9 abas inteiras e Matriz alcançável por teclado | ✅ | ✅ | |
| Sepolia ao vivo | ✅ | n/a | Versão corrente 5 no bloco finalizado 12.270.860. Veredito, ficha e cabeçalho sincronizados. Nenhuma consulta antes do clique. Nenhum dado da entrada enviado ao provedor |
| Falha de rede (provedor bloqueado só naquela aba do navegador de teste) | ✅ | n/a | "Não confirmada" explícita; a verificação local continua válida |
| Zoom 100%, 125%, 150% e 200% | ✅ | n/a | **Zoom emulado:** `devicePixelRatio` igual ao zoom e viewport CSS 1920/z, que é como o zoom do navegador afeta o layout e as media queries. **Não** foi usado o controle de zoom da interface do navegador. Sem rolagem horizontal; Matriz visível nos quatro níveis |
| Teclado: pular para o conteúdo, Enter verifica, foco no resultado | ✅ | ✅ | |
| Requisições a terceiros e erros de console | ✅ | ✅ | Nenhuma requisição a terceiros e nenhum erro de console nos percursos do verificador |

**Total:** 13 percursos aprovados e 3 pulados por condição: PDF, Sepolia e zoom só no projeto desktop. A primeira rodada teve falhas, todas de **roteiro de teste**, não do produto:
- caminho local dos PDFs;
- link direto aberto sem recarregar a página, que gerou o achado L-01;
- tempo da Anatomia no celular, causado pela Ajuda aberta (achado M-01).

## 4. Reconciliação da matriz D01–D14

| ID | Antes | Agora | Justificativa |
|---|---|---|---|
| D02 | PARCIAL | **CONCLUÍDO** | As duas pendências registradas eram "demo publicada sem login" e "âncora em testnet". Ambas estão cumpridas com evidência (§2 e §3; D13) |
| D11 | PARCIAL | PARCIAL (mantido) | Avaliação independente da rules-v1.3 continua bloqueada (revisão humana pendente) |
| D14 | PARCIAL | PARCIAL (mantido) | Pitch, vídeo e submissão ainda não concluídos |
| Demais | CONCLUÍDO | sem mudança | |

**Situação final:** 12 CONCLUÍDOS (D01–D10, D12, D13) e 2 PARCIAIS (D11, D14).

**Observação:** a aba Matriz da demo pública ainda mostra D02 como PARCIAL. O resumo é gerado no build, e esta reconciliação é posterior ao último deploy. A demo passa a refletir o novo estado no próximo deploy autorizado.

## 5. Problemas encontrados (por severidade)

| ID | Severidade | Problema | Impacto | Correção proposta (aguarda autorização) |
|---|---|---|---|---|
| M-01 | **Média** | A Ajuda continua aberta ao trocar de rota. No celular ela é uma camada fixa que cobre a página até ser fechada no próprio botão. Clicar fora ou apertar Esc não fecha | Pode confundir quem abre a Ajuda e depois navega, principalmente no celular | Fechar a Ajuda ao mudar de rota, com Esc e ao clicar fora (só apresentação) |
| M-02 | **Média** | O texto "cenário local, sem âncora em blockchain" aparece na dimensão 2 (`FRESHNESS_NOTE`, interface) e, no nível de investigação, nos motivos do núcleo (`verify.ts`). **No contexto publicado ele está impreciso:** o registro v5 **está** ancorado na Sepolia. O que ocorre é que a verificação local não consulta a âncora, e a consulta é opcional | Um avaliador pode entender que não existe âncora em blockchain | Interface: trocar por "Atualidade não confirmada nesta verificação local; a versão publicada na Sepolia pode ser consultada abaixo (opcional)". Os textos do núcleo **não** serão alterados (núcleo preservado) e podem ser contextualizados no nível de investigação |
| L-01 | Baixa | Trocar o endereço para `#/?caso=bonus` **na mesma página**, já com um resultado do verificador, não reexecuta o caso. Ao abrir o link (colado ou clicado de outra rota), ele funciona | Só afeta quem edita o endereço manualmente com um resultado aberto | Reagir à mudança de endereço no verificador |
| I-01 | Informativo | Matriz da demo com D02 PARCIAL (§4) | Defasagem documental | Regenerar no próximo deploy |

**Coerência dos demais textos conferidos:**
- "Modelo semântico do ERC-20 — não constitui execução EVM" está correto.
- "Evidência registrada: não é execução ao vivo nem estado de blockchain pública" está correto.
- "Versão corrente observada… não é frescor absoluto" está correto.
- Sepolia como "rede de teste, ativos fictícios" está correto.

## 6. Links públicos confirmados

- Demo: `https://aegis-hacklab-glina-2026.pages.dev`.
- Caso direto: `https://aegis-hacklab-glina-2026.pages.dev/#/?caso=bonus`.
- Repositório: `https://github.com/BhrunoLoth/aegis-hacklab-glina-2026`.

## 7. Entregáveis relacionados

- Checklist de submissão: `docs/SUBMISSION_CHECKLIST.md`.
- Roteiro do pitch (até 3 minutos): `docs/PITCH_DEMONSTRATION_GUIDE.md`.
- Textos da plataforma: `docs/SUBMISSION_PLATFORM_TEXTS.md`.
- Matriz: `docs/matriz-requisitos.md`.

A submissão oficial só é considerada concluída depois da confirmação do participante (selo "Projeto enviado").
