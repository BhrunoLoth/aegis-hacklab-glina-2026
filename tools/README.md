# tools/

- `smoke/` — smokes de ambiente (EP-00).
- `lib/` — utilitários de repositório e validação de evidências.
- `test/` — verificações de fronteira de módulos, segredos, evidências e matriz.
- `issuer/` (futuro, EP-01/EP-02) — emissão segregada do manifesto. As chaves de emissão ficam **fora** do repositório, do processo do lab e da hospedagem; o build web nunca importa `tools/`.
