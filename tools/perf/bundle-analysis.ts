/**
 * Análise do bundle web: tamanho por pacote (bytes no arquivo final, minificado) a partir do metafile do
 * esbuild, tamanho comprimido (gzip e brotli, nível padrão do Node) de cada arquivo JS gerado e o maior
 * pacote. Uso: node tools/perf/bundle-analysis.ts  (depois de `npm run build`; não altera o build).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { build } from "esbuild";
import { zodLocalesEnOnly } from "../../apps/web/build.ts";
import { REPO_ROOT } from "../lib/repo.ts";

export interface BundleReport {
  files: Array<{ file: string; bytes: number; gzip: number; brotli: number }>;
  totalBytes: number;
  totalGzip: number;
  totalBrotli: number;
  byPackage: Array<{ pkg: string; bytes: number }>;
}

export function measureDist(dist = join(REPO_ROOT, "apps", "web", "dist")): BundleReport["files"] {
  const out: BundleReport["files"] = [];
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (n.endsWith(".js")) {
        const b = readFileSync(p);
        out.push({ file: p.slice(dist.length + 1).replaceAll("\\", "/"), bytes: b.length, gzip: gzipSync(b).length, brotli: brotliCompressSync(b).length });
      }
    }
  };
  walk(dist);
  return out.sort((a, b) => b.bytes - a.bytes);
}

export async function byPackage(): Promise<BundleReport["byPackage"]> {
  const r = await build({
    entryPoints: [join(REPO_ROOT, "apps", "web", "src", "main.tsx")],
    bundle: true,
    write: false,
    outdir: join(REPO_ROOT, "test-results", "bundle-probe"),
    format: "esm",
    splitting: true,
    plugins: [zodLocalesEnOnly],
    platform: "browser",
    target: ["es2022"],
    minify: true,
    metafile: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  const acc = new Map<string, number>();
  for (const o of Object.values(r.metafile.outputs)) {
    for (const [input, v] of Object.entries(o.inputs)) {
      const m = /node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(input);
      const pkg = m ? (m[1] as string).replace("\\", "/") : input.startsWith("packages/core") ? "@aegis/core (próprio)" : input.startsWith("apps/web") ? "apps/web (próprio)" : input;
      acc.set(pkg, (acc.get(pkg) ?? 0) + v.bytesInOutput);
    }
  }
  return [...acc.entries()].map(([pkg, bytes]) => ({ pkg, bytes })).sort((a, b) => b.bytes - a.bytes);
}

if (process.argv[1]?.endsWith("bundle-analysis.ts")) {
  const files = measureDist();
  const pk = await byPackage();
  const sum = (k: "bytes" | "gzip" | "brotli") => files.reduce((s, f) => s + f[k], 0);
  console.log(JSON.stringify({ files, totalBytes: sum("bytes"), totalGzip: sum("gzip"), totalBrotli: sum("brotli"), byPackage: pk.slice(0, 15) }, null, 2));
}
