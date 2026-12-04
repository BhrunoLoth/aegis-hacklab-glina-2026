import { readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "coverage",
  "cache",
  "artifacts",
  "test-results",
  "playwright-report",
]);

/** Lista arquivos do repositório (caminhos relativos com "/"), ignorando dependências e saídas. */
export function listRepoFiles(subdir = "."): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(full);
      } else {
        out.push(relative(REPO_ROOT, full).split(sep).join("/"));
      }
    }
  };
  walk(resolve(REPO_ROOT, subdir));
  return out.sort();
}
