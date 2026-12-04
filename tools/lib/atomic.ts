/**
 * Escrita atômica de evidências (R33): grava em arquivo temporário com sufixo `.tmp-<pid>` no mesmo
 * diretório e renomeia. Assim, nenhum leitor (inclusive o teste de sanitização, que só valida `.json`)
 * enxerga um arquivo parcial ou fora do schema durante a geração.
 */
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export function writeFileAtomic(path: string, data: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, data);
  renameSync(tmp, path);
}
