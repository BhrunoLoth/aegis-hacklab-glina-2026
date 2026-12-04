/**
 * Gera SBOM CycloneDX 1.5 (JSON) a partir do package-lock.json.
 * Motivo: `npm sbom` 11.13 recusa árvores com `overrides` (ESBOMPROBLEMS: ws 8.23.1 vs 8.21.0).
 * Uso: node tools/sbom/generate-sbom.ts [diretório-do-lockfile] [arquivo-de-saída]
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { readLockedPackages } from "../lib/lockfile.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const lockDir = resolve(REPO_ROOT, process.argv[2] ?? ".");
const outFile = resolve(REPO_ROOT, process.argv[3] ?? "docs/sbom/sbom-workspace.cdx.json");

const purl = (name: string, version: string) =>
  `pkg:npm/${name.startsWith("@") ? `%40${name.slice(1)}` : name}@${version}`;

const components = readLockedPackages(lockDir).map((p) => {
  const hashes = p.integrity?.startsWith("sha512-")
    ? [{ alg: "SHA-512", content: Buffer.from(p.integrity.slice(7), "base64").toString("hex") }]
    : [];
  return {
    type: "library",
    "bom-ref": p.path,
    name: p.name,
    version: p.version,
    purl: purl(p.name, p.version),
    scope: p.optional ? "optional" : "required",
    licenses: [{ expression: p.license }],
    hashes,
    properties: [
      { name: "aegis:dev", value: String(p.dev) },
      { name: "aegis:lockPath", value: p.path },
    ],
  };
});

const bom = {
  bomFormat: "CycloneDX",
  specVersion: "1.5",
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: { components: [{ type: "application", name: "aegis-generate-sbom", version: "0.1.0" }] },
    component: { type: "application", name: "aegis-d10", version: "0.0.0" },
  },
  components,
};

writeFileSync(outFile, `${JSON.stringify(bom, null, 2)}\n`);
console.log(`SBOM: ${components.length} componentes -> ${outFile.slice(REPO_ROOT.length + 1)}`);
