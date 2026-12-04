# Runbook de publicação: GitHub e Cloudflare Pages

**Data:** 04/12/2026.

**Infraestrutura aprovada pelo participante:** GitHub (repositório público **novo** `aegis-hacklab-glina-2026`) e Cloudflare Pages (hospedagem estática).

**Estado:** comandos preparados. **Não executados.** O push público e o deploy exigem autorização expressa do participante no momento da execução.

## 0. Pré-condições (conferir antes de qualquer comando)

1. Na raiz do repositório privado, regenere a versão candidata do commit final e confira **11/11 PASS**:

   ```powershell
   node tools/release/prepare-release.ts
   ```

2. Confira `evidence/release/candidate.json`. O commit privado de origem e o commit único do repositório público precisam ser os registrados.
3. Use **somente** estas origens:
   - código: `.tools/release/repo` (repositório novo, 1 commit, sem remoto, sem baseline, sem histórico privado);
   - demo: `.tools/release/site` (estático, com `_headers`).
4. **Nunca** faça push do repositório privado nem adicione nele o remoto do repositório público.

## 1. Repositório público (GitHub)

Pré-requisito: `gh auth status` autenticado na conta do participante.

```powershell
cd .tools\release\repo
```

```powershell
git log --oneline
```

O `git log` deve mostrar exatamente 1 commit.

```powershell
git remote -v
```

O `git remote -v` não deve mostrar nenhum remoto.

```powershell
gh repo create aegis-hacklab-glina-2026 --public --description "AEGIS: Human-Centered Financial Cybersecurity (HackLab Glina 2026, D10). Dados fictícios." --source . --remote origin --push
```

Depois do push:
- Abra o repositório numa **aba anônima**: precisa estar acessível sem login.
- Confira que **não** existem `apps/lab/src/baseline/`, `docs/internal/`, `docs/v13/`, `.env`, `.key` nem `node_modules`.
- **Licença:** não adicione arquivo `LICENSE` enquanto a consulta à organização estiver pendente (ADR-0004).

## 2. Demo (Cloudflare Pages)

### Opção A (recomendada, sem instalar nada): envio direto pelo painel

1. Abra Cloudflare → Workers & Pages → Create → Pages → **Upload assets**.
2. Nome do projeto: `aegis-hacklab-glina-2026`.
3. Envie o **conteúdo** da pasta `.tools\release\site`. O `index.html` precisa ficar na raiz.
4. Publique. O endereço será `https://aegis-hacklab-glina-2026.pages.dev`.

### Opção B: linha de comando

Usa a ferramenta oficial `wrangler`, executada sob demanda. Ela não entra no projeto.

```powershell
npx wrangler@latest pages deploy .tools\release\site --project-name aegis-hacklab-glina-2026 --branch main
```

O `wrangler` pede login no navegador. As credenciais são do participante e nunca ficam no repositório.

### Conferências da demo publicada

| Conferência | Como |
|---|---|
| Cabeçalhos aplicados (`_headers`) | DevTools → Network → documento → Response Headers: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, COOP/CORP, HSTS |
| CSP igual à do build | `connect-src 'self' https://ethereum-sepolia-rpc.publicnode.com` e `frame-ancestors 'none'` |
| Sem login, sem instalação | Aba anônima: Verificar, caso do bônus (`#/?caso=bonus`), Anatomia e Trust Explorer |
| Consulta opcional | "Consultar atualidade na rede" → "Versão corrente observada" (rede de teste Sepolia) |
| Nenhuma requisição externa antes do clique | DevTools → Network vazio de terceiros até a consulta |

## 3. Reversão

- **Demo:** Cloudflare Pages → Deployments → *Rollback* para a versão anterior, ou exclusão do projeto.
- **Repositório:** tornar privado ou excluir pelo GitHub. Isso vale também para o pedido da GLINA previsto no item 13.8.

## 4. Depois de publicar

Registre os links e a data e hora em que foram conferidos em aba anônima. Faça isso em `docs/SUBMISSION_CHECKLIST.md`, sem expor credenciais.
