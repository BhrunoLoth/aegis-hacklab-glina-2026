/**
 * Smoke de ambiente da EP-00: Node, node:sqlite e crypto.scrypt.
 * Gera evidence/ep00/env-smoke.json (sanitizado: sem caminhos, hostname ou usuário).
 */
import { execFileSync } from "node:child_process";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const results: Evidence["results"] = [];
const check = (name: string, fn: () => string | undefined) => {
  try {
    const detail = fn();
    results.push(
      detail ? { check: name, status: "PASS", detail } : { check: name, status: "PASS" },
    );
  } catch (err) {
    results.push({ check: name, status: "FAIL", detail: (err as Error).message });
  }
};

check("node>=24.16 <25", () => {
  const [maj, min] = process.versions.node.split(".").map(Number) as [number, number];
  if (maj !== 24 || min < 16) throw new Error(`Node ${process.versions.node} fora da faixa`);
  return process.versions.node;
});

let sqliteVersion = "desconhecida";
check("node:sqlite em memória", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("create table t (k text primary key)");
  db.prepare("insert into t values (?)").run("x");
  sqliteVersion = (db.prepare("select sqlite_version() as v").get() as { v: string }).v;
  db.close();
  return `SQLite ${sqliteVersion}`;
});

check("crypto.scrypt N=16384 r=8 p=1", () => {
  const salt = randomBytes(16);
  const a = scryptSync("senha-ficticia", salt, 32, { N: 16384, r: 8, p: 1 });
  const b = scryptSync("senha-ficticia", salt, 32, { N: 16384, r: 8, p: 1 });
  if (!timingSafeEqual(a, b)) throw new Error("derivação não determinística");
  return "parâmetros provisórios; definitivos no EP-02";
});

let commit = "sem-commit";
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" })
    .toString()
    .trim();
} catch {
  // repositório ainda sem commits
}

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep00-env-smoke",
  stage: "EP-00",
  scenario: "Smoke de ambiente local (Windows nativo)",
  commit,
  timestamp: new Date().toISOString(),
  tools: {
    node: process.versions.node,
    sqlite: sqliteVersion,
    openssl: process.versions.openssl,
    platform: `${process.platform}-${process.arch}`,
  },
  results,
  limitations: [
    "Smoke de primitivas do ambiente; não testa funcionalidades do produto.",
    "Parâmetros de scrypt provisórios.",
  ],
};

const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(`evidência inválida: ${problems.join("; ")}`);

const dir = join(REPO_ROOT, "evidence", "ep00");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "env-smoke.json"), `${JSON.stringify(evidence, null, 2)}\n`);
for (const r of results) console.log(`${r.status}  ${r.check}${r.detail ? ` — ${r.detail}` : ""}`);
if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
