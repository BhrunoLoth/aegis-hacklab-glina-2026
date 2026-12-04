/**
 * Utilidades do laboratório EVM LOCAL (Hardhat 3 / EDR em processo). Nenhuma rede pública, nenhuma chave
 * lida ou gravada: as contas são as contas de teste padrão do simulador (públicas e conhecidas; NUNCA usar
 * fora do simulador). Liberado pela ADR-0003.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

process.env.HARDHAT_DISABLE_TELEMETRY = "true";

export const contractsDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const repoRoot = resolve(contractsDir, "..");

/** Guarda de rede: qualquer fetch fora de loopback é bloqueado e registrado (não prova isolamento total). */
export const externalAttempts: string[] = [];
/** Hosts externos liberados EXPLICITAMENTE por um script (só os provedores RPC passados em --rpc). */
const allowedHosts = new Set<string>();
export function allowExternalHosts(urls: string[]) {
  for (const u of urls) allowedHosts.add(new URL(u).host);
}
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) && !allowedHosts.has(url.host)) {
    externalAttempts.push(url.host);
    throw new Error(`requisição externa bloqueada no laboratório EVM: ${url.host}`);
  }
  return realFetch(input, init);
}) as typeof fetch;

export const sha256 = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex");

export interface ArtifactInfo {
  contractName: string;
  sourceName: string;
  abi: unknown[];
  bytecode: `0x${string}`;
  deployedBytecode: `0x${string}`;
  immutableReferences: Record<string, Array<{ start: number; length: number }>>;
  sourceSha256: string;
  compiler: { version: string; longVersion: string; settings: unknown; binary: string; binarySha256: string | null; officialListSha256: string | null };
}

export function loadArtifact(name: "AegisReferenceToken" | "AegisTrustRegistry"): ArtifactInfo {
  const a = JSON.parse(readFileSync(join(contractsDir, "artifacts", "src", `${name}.sol`, `${name}.json`), "utf8"));
  const bi = JSON.parse(readFileSync(join(contractsDir, "artifacts", "build-info", `${a.buildInfoId}.json`), "utf8"));
  const settings = { ...bi.input.settings };
  delete settings.outputSelection;
  return {
    contractName: a.contractName,
    sourceName: a.sourceName,
    abi: a.abi,
    bytecode: a.bytecode,
    deployedBytecode: a.deployedBytecode,
    immutableReferences: a.immutableReferences ?? {},
    sourceSha256: sha256(readFileSync(join(contractsDir, "src", `${name}.sol`))),
    compiler: { version: bi.solcVersion, longVersion: bi.solcLongVersion, settings, ...solcBinary(bi.solcLongVersion) },
  };
}

/**
 * Hash do binário do solc baixado pelo Hardhat e o hash publicado na lista oficial (binaries.soliditylang.org),
 * guardada no mesmo cache. Só os hashes vão para a evidência (nunca o caminho local).
 */
function solcBinary(longVersion: string) {
  const base = process.platform === "win32" ? join(process.env.LOCALAPPDATA ?? "", "hardhat-nodejs", "Cache", "compilers-v3", "windows-amd64") : "";
  const file = `solc-windows-amd64-v${longVersion}.exe`;
  try {
    const list = JSON.parse(readFileSync(join(base, "list.json"), "utf8")) as { builds: Array<{ path: string; sha256: string }> };
    const official = list.builds.find((b) => b.path === file)?.sha256?.replace(/^0x/, "") ?? null;
    return { binary: file, binarySha256: sha256(readFileSync(join(base, file))), officialListSha256: official };
  } catch {
    return { binary: file, binarySha256: null, officialListSha256: null };
  }
}

export function lockVersions() {
  const lock = JSON.parse(readFileSync(join(contractsDir, "package-lock.json"), "utf8"));
  return {
    hardhat: lock.packages["node_modules/hardhat"].version as string,
    edr: lock.packages["node_modules/@nomicfoundation/edr"].version as string,
    viem: lock.packages["node_modules/viem"].version as string,
  };
}

export function gitCommit(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: repoRoot, stdio: "pipe" }).toString().trim();
  } catch {
    return "sem-commit";
  }
}

export const json = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x), 2);

/** Código implantado com as posições de immutables zeradas, para comparar com o artefato compilado. */
export function maskImmutables(runtime: `0x${string}`, refs: ArtifactInfo["immutableReferences"]): `0x${string}` {
  const hex = runtime.slice(2).split("");
  for (const list of Object.values(refs)) for (const { start, length } of list) for (let i = start * 2; i < (start + length) * 2; i++) hex[i] = "0";
  return `0x${hex.join("")}`;
}
