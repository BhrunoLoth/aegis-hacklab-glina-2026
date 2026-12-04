import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { bundleWeb, findForbiddenInputs } from "../../apps/web/build.ts";
import { REPO_ROOT } from "../lib/repo.ts";

// Teste negativo REAL da fronteira do build web (pendência da EP-00): empacota entradas de
// sonda com o mesmo bundler/configuração do build e exige falha quando importam código proibido.

let probeDir: string;
let outDir: string;
before(() => {
  probeDir = mkdtempSync(join(REPO_ROOT, "apps", "web", ".guard-probe-"));
  outDir = mkdtempSync(join(tmpdir(), "aegis-guard-out-"));
});
after(() => {
  rmSync(probeDir, { recursive: true, force: true });
  rmSync(outDir, { recursive: true, force: true });
});

const probe = (name: string, source: string) => {
  const file = join(probeDir, name);
  writeFileSync(file, source);
  return file;
};

test("controle positivo: entrada que importa só @aegis/core é empacotada", async () => {
  const entry = probe(
    "ok.ts",
    'import { CORE_STAGE } from "@aegis/core";\nconsole.log(CORE_STAGE);\n',
  );
  const inputs = await bundleWeb(entry, join(outDir, "ok.js"));
  assert.ok(inputs.some((p) => p.includes("packages/core/src/index.ts")));
});

test("import de tools/ no bundle web é bloqueado pela proteção do build", async () => {
  const entry = probe(
    "tools.ts",
    'import { EVIDENCE_SCHEMA_VERSION } from "../../../tools/lib/evidence.ts";\nconsole.log(EVIDENCE_SCHEMA_VERSION);\n',
  );
  await assert.rejects(
    bundleWeb(entry, join(outDir, "tools.js")),
    /módulos proibidos: .*tools\/lib\/evidence\.ts/,
  );
});

test("import de node:* no bundle web falha", async () => {
  const entry = probe(
    "node.ts",
    'import { readFileSync } from "node:fs";\nconsole.log(readFileSync);\n',
  );
  await assert.rejects(bundleWeb(entry, join(outDir, "node.js")));
});

test("classificador da fronteira reconhece lab, tools, contracts e node:", () => {
  const cwd = join(REPO_ROOT, "apps", "web");
  assert.deepEqual(
    findForbiddenInputs(
      [
        "../lab/src/server.ts",
        "../../tools/x.ts",
        "../../contracts/a.ts",
        "node:fs",
        "src/main.tsx",
        "../../packages/core/src/index.ts",
      ],
      cwd,
    ),
    ["../lab/src/server.ts", "../../tools/x.ts", "../../contracts/a.ts", "node:fs"],
  );
});

test("desempenho: o build mantém só a tradução padrão do zod (en) e a validação continua funcionando", async () => {
  const entry = probe(
    "zod.ts",
    'import { ManifestSchema } from "@aegis/core";\nconst r = ManifestSchema.safeParse({});\nconsole.log(r.success ? "ok" : r.error.issues[0]?.message);\n',
  );
  await bundleWeb(entry, join(outDir, "zod.js"));
  const { readFileSync, readdirSync } = await import("node:fs");
  const js = [join(outDir, "zod.js"), ...readdirSync(join(outDir, "chunks")).map((f) => join(outDir, "chunks", f))].filter((f) => f.endsWith(".js")).map((f) => readFileSync(f, "utf8")).join("\n");
  assert.match(js, /Invalid input/, "tradução padrão (en) presente");
  assert.doesNotMatch(js, /Ungültige Eingabe/, "traduções não usadas (ex.: de) ficam fora do bundle");
  const { execFileSync } = await import("node:child_process");
  const out = execFileSync(process.execPath, [join(outDir, "zod.js")], { encoding: "utf8" });
  assert.match(out, /Invalid input/, "mensagem de validação real emitida pelo bundle");
});
