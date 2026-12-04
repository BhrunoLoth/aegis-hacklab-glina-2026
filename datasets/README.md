# datasets/

Conjuntos sintéticos para validação (spec §9). Meta inicial: `dev/` 20 casos e `eval/` 40 casos distintos.

Regras:

- Rótulos: legítimo / malicioso / ambíguo. Saídas: OK / ALERTA / PERIGO / ABSTÉM.
- Congelar o hash SHA-256 do conjunto `eval/` **antes** de escrever as regras; revisão posterior gera nova versão e reporta a anterior.
- Todo conteúdo é fictício (domínios `.example`, contas e empresas inventadas). Nenhum dado pessoal, nenhuma marca real em artefato de golpe.
- Casos gerados com auxílio de IA devem declarar origem e viés.

Estado EP-00: vazio.
