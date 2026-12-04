import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface LockedPackage {
  path: string;
  name: string;
  version: string;
  license: string;
  integrity?: string;
  resolved?: string;
  dev: boolean;
  optional: boolean;
}

/** Licenças permissivas aceitas sem exceção (edital 9.4–9.5/13.5: vedação de copyleft). */
export const LICENSE_ALLOWLIST = new Set([
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "MIT OR Apache-2.0",
  "(MIT OR Apache-2.0)",
  "CC0-1.0",
  "BlueOak-1.0.0",
]);

/** Lê um package-lock v3 e devolve os pacotes de terceiros (exclui workspaces locais). */
export function readLockedPackages(lockDir: string): LockedPackage[] {
  const lock = JSON.parse(readFileSync(join(lockDir, "package-lock.json"), "utf8")) as {
    lockfileVersion: number;
    packages: Record<string, Record<string, unknown>>;
  };
  if (lock.lockfileVersion !== 3) throw new Error(`lockfileVersion ${lock.lockfileVersion}`);
  const out: LockedPackage[] = [];
  for (const [path, meta] of Object.entries(lock.packages)) {
    if (!path.includes("node_modules/") || meta.link === true) continue;
    const name =
      (meta.name as string | undefined) ?? path.slice(path.lastIndexOf("node_modules/") + 13);
    const pkg: LockedPackage = {
      path,
      name,
      version: String(meta.version),
      license: typeof meta.license === "string" ? meta.license : "(não declarada)",
      dev: meta.dev === true,
      optional: meta.optional === true,
    };
    if (typeof meta.integrity === "string") pkg.integrity = meta.integrity;
    if (typeof meta.resolved === "string") pkg.resolved = meta.resolved;
    out.push(pkg);
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}
