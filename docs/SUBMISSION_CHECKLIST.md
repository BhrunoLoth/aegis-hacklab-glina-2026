# Checklist de submissão: HackLab Glina 2026 · D10 (AEGIS)

**Base:** Edital nº 01/2026, versão 2.

**Prazos:**
- submissão até **sexta-feira, 04/12/2026, às 23h59 BRT** (item 9.3);
- links públicos mantidos até o resultado, em **07/12/2026**.

**Atualizado em:** 04/12/2026 (Gold Master).

**Legenda:** ✅ pronto · 🟡 depende de ação do participante · ⏳ pendente.

**A submissão oficial só é considerada concluída quando o participante confirmar o selo "Projeto enviado".**

## Página do projeto (item 9.2)

| Campo | Situação | Fonte ou ação |
|---|---|---|
| (i) Nome | ✅ | "AEGIS: Human-Centered Financial Cybersecurity" |
| (ii) Resumo | ✅ | `docs/SUBMISSION_PLATFORM_TEXTS.md` |
| (iii) Vídeo ≤ 3 min ou slides (link público) | 🟡 | Roteiro em `docs/PITCH_DEMONSTRATION_GUIDE.md`. Gravar e publicar como "não listado", nunca privado. Testar o link em aba anônima |
| (iv) Repositório público | ✅ publicado (ver `docs/FINAL_RELEASE_REPORT.md`) | Repositório novo, sanitizado, sem histórico privado |
| (v) Demo sem login | 🟡 | Upload manual de `.tools/release/site` no Cloudflare Pages (`aegis-hacklab-glina-2026.pages.dev`), seguido da homologação externa |
| (vi) Detalhes técnicos | ✅ | `docs/SUBMISSION_PLATFORM_TEXTS.md`, README, `LICENSE.md` |
| (vii) Declaração de IA | ✅ | `docs/AI_DISCLOSURE.md`. Termos lidos pelo participante em 04/12/2026 |

## Checklist obrigatório (item 9.2-A)

| Item | Situação |
|---|---|
| (a) Repositório público e demo testável sem configurar, registrar ou logar | ✅ repositório · 🟡 demo (upload manual) |
| (b) Vídeo ou slides com link público | 🟡 |
| (c) Links públicos sem permissão até 07/12 | 🟡 conferir em aba anônima e registrar |
| (d) Sem baixar nem instalar nada, sem conta obrigatória | ✅ a demo roda no navegador; PDFs de exemplo opcionais |
| (e) Conduta: sem linguagem imprópria | ✅ revisão dos textos da demo e dos documentos |
| (f) Todos os campos preenchidos e selo "Projeto enviado" | 🟡 participante |

## Conformidade

| Item | Situação |
|---|---|
| 9.4 Originalidade, licenças de terceiros, termos de IA | ✅ SBOM, `docs/licencas-categorias.md` e `LICENSE.md`. Termos lidos pelo participante (não é parecer jurídico) |
| 9.5 / 13.5 Componentes de terceiros permissivos | ✅ bundle só com licenças MIT/ISC/BSD/Apache. Ferramentas copyleft não são distribuídas |
| Licença do código próprio | ✅ UNLICENSED, documentada conforme orientação da organização (ADR-0004) |
| 13.x PI e direitos da GLINA | ✅ preservados |
| 18.1(ix) Testes só no laboratório próprio | ✅ |

## Depois de publicar

- [ ] Homologação externa (`docs/RELEASE_GATE_REPORT.md` §7).
- [ ] Links registrados com data e hora.
- [ ] Captura do selo "Projeto enviado".
