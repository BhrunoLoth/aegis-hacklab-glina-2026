# Desempenho do AEGIS web

- **Data:** 03/12/2026, noite (BRT).
- **Commit:** `9427c75`.
- **Evidência:** `evidence/perf/performance.json` (gerada por `tools/evidence/collect-perf.ts`, a partir de `tools/perf/bundle-analysis.ts` e `apps/web/e2e/perf.spec.ts`).

## 1. Diagnóstico do bundle de cerca de 927 KB

O valor medido antes desta etapa era 942 KB, 919,5 KiB em um só arquivo, com gzip de 241,5 KiB. Por pacote, depois da minificação:

| Pacote | Antes | Depois |
|---|---|---|
| zod | 443 KiB | **188 KiB** |
| react-dom | 204 KiB | 204 KiB |
| apps/web (próprio) | 101 KiB | 101 KiB |
| viem | 90 KiB | 90 KiB |
| @aegis/core (próprio) | 75 KiB | 75 KiB |
| @noble/curves | 32 KiB | 32 KiB |

**Causa principal:** o zod 4 reexporta todas as traduções de mensagens (`z.locales`, cerca de 40 idiomas). Por isso o esbuild não consegue eliminar o código não usado. O AEGIS não usa `z.locales`.

## 2. Mudanças, sem perder segurança nem funcionalidade

1. **Só a tradução padrão do zod.** Um plugin de build substitui apenas o índice de traduções por um módulo que exporta `en`, a tradução que o próprio zod configura por padrão.
   - Nenhum arquivo do zod nem das regras congeladas foi alterado.
   - Um teste (`web-build-guard`) confere duas coisas: que a mensagem de validação real continua sendo emitida pelo bundle e que traduções não usadas ficam fora.
2. **Divisão por rota.** Anatomia e Trust Explorer são carregados sob demanda (`React.lazy`, esbuild com `splitting`). Os blocos ficam na mesma origem; a CSP não mudou.

**Resultado:** JS total de **721 KiB (gzip 225 KiB, brotli 195 KiB)** em 12 arquivos, contra 919,5 KiB e gzip 241,5 KiB antes.
- **Página inicial:** carrega 675 KiB de JS decodificado.
- **Anatomia:** acrescenta cerca de 35 KiB, carregados só quando aberta.

**Por que não mais:** react-dom e o núcleo de verificação (zod, viem e as curvas) são necessários já na primeira verificação. Reduzir mais exigiria trocar a biblioteca de validação das regras congeladas, o que não está autorizado.

## 3. Medições em navegador real

| Medição | Local, sem restrição | Perfil modesto emulado |
|---|---|---|
| Página inicial visível | 281 ms | 4.386 ms |
| Anatomia visível (navegação interna) | 411 ms | 568 ms |
| Trust Explorer visível (navegação interna) | 19 ms | 30 ms |
| Caso do bônus: clique até o resultado (mediana de 5) | 170 ms | 648 ms |
| Verificação de link: clique até o resultado (mediana de 5) | 188 ms | 1.329 ms |

**Condições:**
- Chromium headless do Playwright, viewport de 1280×720.
- Servidor local em 127.0.0.1, **sem compressão HTTP**.
- **Perfil modesto:** CPU 4× mais lenta e rede emulada (150 ms de latência, 1,6 Mbit/s de descida, 750 kbit/s de subida), com cache desativado, via CDP.
- Uma única máquina.

**Referência anterior à divisão**, medida pela suíte de homologação na mesma máquina e sem restrição: página inicial visível em 331 ms e caso do bônus em 362 ms. São medições isoladas; a diferença não foi testada estatisticamente.

## 4. Leitura honesta

- No perfil modesto, a página inicial leva cerca de 4,4 s, principalmente para transferir cerca de 675 KiB sem compressão a 1,6 Mbit/s. Uma hospedagem com gzip ou brotli transfere cerca de um terço disso. Isso é uma **estimativa**, não uma medição.
- A meta de **dez segundos** para uma decisão informada **não** foi validada com pessoas. Só existem medições computacionais: a verificação técnica leva menos de 1,5 s, mesmo no perfil modesto.

## 5. Próximos passos possíveis

- Medir na hospedagem real, com compressão, depois da publicação autorizada.
- Pré-carregar o bloco de verificação durante a leitura da página inicial.
