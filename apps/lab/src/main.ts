/**
 * Execução manual do laboratório (somente 127.0.0.1, dados temporários e fictícios).
 *   Corrigido: AEGIS_LAB_SECRET=<32+ bytes> npm run lab
 *   Baseline (vulnerável, só local): AEGIS_LAB_VARIANT=baseline AEGIS_LAB_ALLOW_BASELINE=sim npm run lab
 * As senhas fictícias dos usuários de demonstração são geradas a cada execução e exibidas
 * apenas neste terminal (nunca gravadas em disco ou em logs do laboratório).
 */
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Manifest, ManifestSchema } from "@aegis/core";
import type { Address } from "viem";
import { startLab } from "./server.ts";

const root = join(import.meta.dirname, "..", "..", "..");
const variant = process.env.AEGIS_LAB_VARIANT === "baseline" ? "baseline" : "fixed";
if (variant === "baseline" && process.env.AEGIS_LAB_ALLOW_BASELINE !== "sim") {
  console.error("Baseline vulnerável: defina AEGIS_LAB_ALLOW_BASELINE=sim para confirmar uso estritamente local.");
  process.exit(2);
}
const trustRoot = JSON.parse(readFileSync(join(root, "apps/web/src/trust-root.json"), "utf8")) as {
  registryAuthority: Address;
  writeApprover: Address;
};
const manifest: Manifest = ManifestSchema.parse(
  JSON.parse(readFileSync(join(root, "apps/web/public/registry/manifest.json"), "utf8")),
);
const pw = () => randomBytes(9).toString("base64url");
const users = [
  { username: "ana.editora", role: "editor" as const, password: pw() },
  { username: "bruno.aprovador", role: "approver" as const, password: pw() },
  { username: "carla.admin", role: "admin" as const, password: pw() },
  { username: "diego.cliente", role: "client" as const, password: pw() },
];
const port = Number.parseInt(process.env.AEGIS_LAB_PORT ?? "4310", 10);
const lab = await startLab(
  {
    variant,
    dataDir: mkdtempSync(join(tmpdir(), `aegis-lab-run-${variant}-`)),
    approverAddress: trustRoot.writeApprover,
    registryAuthority: trustRoot.registryAuthority,
    currentManifest: () => manifest,
    users,
    ...(process.env.AEGIS_LAB_SECRET ? { secret: process.env.AEGIS_LAB_SECRET } : {}),
  },
  { host: "127.0.0.1", port },
);
console.log(`AEGIS lab (${variant}, somente loopback): ${lab.url}`);
if (variant === "baseline") console.log("⚠ VARIANTE VULNERÁVEL — não expor, não publicar.");
console.log("Usuários fictícios desta execução:");
for (const u of users) console.log(`  ${u.role.padEnd(9)} ${u.username}  senha: ${u.password}`);
