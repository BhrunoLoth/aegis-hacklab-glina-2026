/**
 * Teste de mutação dos controles do verificador (spec §9: "mutação de controles").
 * Desliga um controle por vez em packages/core/src/trust/verify.ts, roda a suíte do
 * verificador e exige que ao menos um teste falhe. O arquivo original é sempre restaurado.
 * Grava evidence/ep01/mutation.json.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EVIDENCE_SCHEMA_VERSION, type Evidence, validateEvidence } from "../lib/evidence.ts";
import { REPO_ROOT } from "../lib/repo.ts";

const target = join(REPO_ROOT, "packages", "core", "src", "trust", "verify.ts");
const original = readFileSync(target, "utf8");
const authzTarget = join(REPO_ROOT, "packages", "core", "src", "authz", "write-authorization.ts");
const authzOriginal = readFileSync(authzTarget, "utf8");
/** Alvos adicionais da EP-03 (Transaction Guard, Human Shield, síntese). */
const EXTRA: Record<string, { file: string; tests: string[] }> = {
  tx: {
    file: join(REPO_ROOT, "packages", "core", "src", "tx", "erc20.ts"),
    tests: ["packages/core/test/tx.test.ts", "packages/core/test/shield.test.ts", "packages/core/test/hardening-v11.test.ts"],
  },
  shield: {
    file: join(REPO_ROOT, "packages", "core", "src", "heuristics", "human-shield.ts"),
    tests: ["packages/core/test/shield.test.ts", "tools/test/dataset-dev.test.ts", "packages/core/test/hardening-v11.test.ts", "packages/core/test/consistency-v12.test.ts", "packages/core/test/consistency-v13.test.ts"],
  },
  synthesis: {
    file: join(REPO_ROOT, "packages", "core", "src", "heuristics", "synthesis.ts"),
    tests: ["packages/core/test/shield.test.ts", "tools/test/dataset-dev.test.ts", "packages/core/test/hardening-v11.test.ts", "packages/core/test/consistency-v12.test.ts", "packages/core/test/consistency-v13.test.ts"],
  },
  /** EP-04A: modelo semântico do ERC-20 (fora das regras congeladas). */
  effects: {
    file: join(REPO_ROOT, "packages", "core", "src", "tx", "effects-model.ts"),
    tests: ["packages/core/test/effects-model.test.ts"],
  },
  /** EP-04B: verificador de ancoragem e delegação (transportes simulados). */
  anchor: {
    file: join(REPO_ROOT, "packages", "core", "src", "anchor", "verify-anchor.ts"),
    tests: ["tools/test/anchoring.test.ts"],
  },
  anchorc: {
    file: join(REPO_ROOT, "packages", "core", "src", "anchor", "commitment.ts"),
    tests: ["tools/test/anchoring.test.ts"],
  },
  /** rules-v1.1 (EP-03.1): normalização delimitada do comunicado (C1). */
  verify11: {
    file: join(REPO_ROOT, "packages", "core", "src", "trust", "verify.ts"),
    tests: ["packages/core/test/trust/subjects.test.ts", "packages/core/test/hardening-v11.test.ts"],
  },
};
const extraOriginal: Record<string, string> = Object.fromEntries(
  Object.entries(EXTRA).map(([k, v]) => [k, readFileSync(v.file, "utf8")]),
);

const MUTATIONS: Array<[string, RegExp, string, string?]> = [
  [
    "ignorar autoridade fixada",
    /if \(!isAddressEqual\(signer, config\.registryAuthority\)\) \{/,
    "if (false) {",
  ],
  [
    "ignorar separação de chaves",
    /if \(isAddressEqual\(signer, config\.writeApprover\)\) \{/,
    "if (false) {",
  ],
  ["ignorar hash do manifesto", /if \(manifestHash !== anchor\.manifestHash\) \{/, "if (false) {"],
  [
    "ignorar rollback por checkpoint",
    /if \(cp && manifest\.registryVersion < cp\.version\) \{/,
    "if (false) {",
  ],
  [
    "ignorar conflito de mesma versão",
    /if \(cp && manifest\.registryVersion === cp\.version && manifestHash !== cp\.hash\) \{/,
    "if (false) {",
  ],
  [
    "ignorar expiração do registro",
    /if \(now\.getTime\(\) > Date\.parse\(manifest\.expiresAt\)\) \{/,
    "if (false) {",
  ],
  [
    "ignorar emissão no futuro",
    /if \(issued > now\.getTime\(\) \+ LIMITS\.clockSkewSeconds \* 1000\) \{/,
    "if (false) {",
  ],
  ["ignorar ids duplicados", /if \(ids\.has\(e\.entryId\)\)/, "if (false)"],
  [
    "ignorar limite de bytes",
    /if \(bytes\.manifestBytes\.byteLength > LIMITS\.manifestMaxBytes\) \{/,
    "if (false) {",
  ],
  [
    "correspondência frouxa no lugar de igualdade exata",
    /manifest\.entries\.find\(\(e\) => e\.valueHash === hash\)/,
    "manifest.entries.find((e) => e.kind === kind)",
  ],
  ["ignorar coerência das entradas", /if \(!entryIsCoherent\(e\)\) \{/, "if (false) {"],
  [
    "ignorar divergência de texto do comunicado",
    /if \(match\.kind === "notice" && extra\.notice\?\.messageMatch === "DIFFERENT"\) \{/,
    "if (false) {",
  ],
  [
    "ignorar finalidade da carteira",
    /if \(match\.kind === "wallet" && subject\.kind === "wallet" && subject\.use && !match\.uses\.includes\(subject\.use\)\) \{/,
    "if (false) {",
  ],
  [
    "WriteAuthorization: ignorar assinante",
    /\} else if \(!isAddressEqual\(signer, input\.expectedApprover\)\) \{/,
    "} else if (false) {",
    "authz",
  ],
  [
    "WriteAuthorization: ignorar digest recalculado",
    /if \(a\.draftDigest !== draftDigest\(input\.draft\.change\)\) \{/,
    "if (false) {",
    "authz",
  ],
  [
    "WriteAuthorization: ignorar expiração",
    /if \(input\.nowSeconds > a\.expiresAt\)/,
    "if (false)",
    "authz",
  ],
  ["revogação não prevalece", /if \(match\?\.status === "REVOKED"\) \{/, "if (false) {"],
  ["Tx: approve ilimitado sempre baixo", /risk = s && s\.status === "ACTIVE" \? "ATENCAO" : "PERIGO";/, 'risk = "BAIXO";', "tx"],
  ["Tx: ignorar teto do spender", /\} else if \(amountRaw > BigInt\(ceiling\)\) \{/, "} else if (false) {", "tx"],
  ["Tx: contrato desconhecido aceito", /if \(!token\) \{\n {4}return indeterminate\(/, "if (false) {\n    return indeterminate(", "tx"],
  ["Shield: ignorar negação em avisos de segurança", /if \(rule\.negatable && \(NEGATION\.test\(s\) \|\| THIRD_PARTY_SCAM\.test\(s\)\)\) continue;/, "if (rule.negatable && THIRD_PARTY_SCAM.test(s)) continue;", "shield"],
  // ---- rules-v1.1 (EP-03.1) ----
  ["v1.1 S1: envenenamento ignorado no Transaction Guard", /\]\.find\(\(r\) => isLookalikeAddress\(addr, r\.address\)\);/, "].find(() => false);", "tx"],
  ["v1.1 S2: terceiro → próprio remetente volta a PERIGO", /if \(!selfOwned && toSender\) \{/, "if (false) {", "tx"],
  ["v1.1 S3: carteira não registrada em mensagem sem alerta", /else if \(walletInd\.length > 0\) output = "ALERTA";/, "else if (false) output = \"ALERTA\";", "synthesis"],
  ["v1.1 S4: vocabulário de OTP/código por SMS removido", /\|otp\|2fa\|/, "|", "shield"],
  ["v1.1 S5: pedido de assinatura em operação indeterminada ignorado", /if \(tx\.risk === "INDETERMINADO" && input\.contextText && signingRequest\(input\.contextText\)\) \{/, "if (false) {", "synthesis"],
  ["v1.1 C1: equivalência de apresentação desligada", /: presentationEquivalent\(n\.text, prep\.receivedText\)/, ": false", "verify11"],
  // ---- rules-v1.2 (EP-03.2) ----
  ["v1.2 R31: piso de conteúdo autêntico desligado", /if \(cancelled\.some\(\(i\) => i\.severity === "alta"\)\) \{/, "if (false) {", "synthesis"],
  ["v1.2 R31: mensagem idêntica ao comunicado volta a tranquilizar", /output: maxOut\("OK", floor\.output\),\n {10}reasons: \["Texto idêntico/, 'output: "OK",\n          reasons: ["Texto idêntico', "synthesis"],
  ["v1.2: carteira reconhecida neutraliza pressão no contexto", /output = maxOut\("OK", input\.contextText \? shieldFloor\(textIndicators\(input\.contextText\)\) : "ABSTEM"\);/, 'output = "OK";', "synthesis"],
  ["v1.2: aviso educativo tratado como instrução", /const aviso = ROLE_AVISO\.test\(c\);/, "const aviso = false;", "shield"],
  ["v1.2: carteira cancelada sem contexto vira menção irrelevante", /if \(roles\.includes\("aviso"\)\) return "aviso";\n {2}return "mencao";/, 'if (roles.includes("aviso")) return "aviso";\n  return "aviso";', "shield"],
  // ---- rules-v1.3 (EP-03.3) ----
  ["v1.3 P1: negação de outra entidade volta a neutralizar (sem divisão por cláusula)", /\.flatMap\(\(x\) => x\.split\(CLAUSE_SPLIT\)\)/, ".flatMap((x) => [x])", "shield"],
  ["v1.3 P1: verbo negado conta como instrução", /const rest = c\.replace\(NEGATED_ACTION, " "\);/, "const rest = c;", "shield"],
  ["v1.3 P1: contradição tratada como aviso", /if \(aviso && \(auth \|\| instr\)\) return "contraditorio";/, 'if (aviso && (auth || instr)) return "aviso";', "shield"],
  ["v1.3 P2: segredo em comunicado autêntico ignorado", /if \(cred === "compartilhar"\) \{/, "if (false) {", "synthesis"],
  ["v1.3 P2: pressão para assinar em comunicado autêntico ignorada", /if \(signPressure\) \{/, "if (false) {", "synthesis"],
  ["v1.3 P2: login em canal oficial tratado como compartilhamento", /if \(OFFICIAL_LOGIN\.test\(x\)\) kind \?\?= "autenticar_canal_oficial";/, 'if (OFFICIAL_LOGIN.test(x)) return "compartilhar";', "shield"],
  ["v1.1 C3: descrição de golpe de terceiros não reconhecida", /\(NEGATION\.test\(s\) \|\| THIRD_PARTY_SCAM\.test\(s\)\)/, "NEGATION.test(s)", "shield"],
  ["Shield: ignorar exigência de verbo de pedido", /if \(rule\.needsRequestVerb && !REQUEST_VERB\.test\(s\)\) continue;/, "", "shield"],
  // ---- EP-04A (modelo semântico, não é execução EVM) ----
  ["EP-04A: approve soma em vez de substituir", /after\.allowances\[allowanceKey\(call\.sender, call\.spender\)\] = call\.amount;/, "after.allowances[allowanceKey(call.sender, call.spender)] = alw(before, call.sender, call.spender) + call.amount;", "effects"],
  ["EP-04A: permissão ilimitada diminui com o uso", /if \(allowance !== MAX_UINT256\) after\.allowances/, "if (true) after.allowances", "effects"],
  ["EP-04A: transfer com saldo insuficiente aceito", /if \(b < call\.amount\) \{/, "if (false) {", "effects"],
  ["EP-04A: transferFrom com permissão insuficiente aceito", /if \(allowance < call\.amount\) \{/, "if (false) {", "effects"],
  ["EP-04A: contrato fora do registro modelado como token de referência", /if \(!tx\.contract\.known\) return notModeled\(/, "if (false) return notModeled(", "effects"],
  // ---- EP-04B (ancoragem; transportes simulados) ----
  ["EP-04B: lacunas de nonce ignoradas", /if \(!byNonce\.has\(n\) && !anomalies\.has\(n\)\) missing\.push\(n\);/, "if (false) missing.push(n);", "anchor"],
  ["EP-04B: recuperação local do signatário ignorada", /if \(!sig\.ok \|\| getAddress\(sig\.signer\) !== anchorer \|\| getAddress\(tx\.from\) !== anchorer\) \{/, "if (getAddress(tx.from) !== anchorer) {", "anchor"],
  ["EP-04B: divergência entre provedores ignorada", /if \(results\.some\(\(r\) => stable\(r\) !== first\)\) throw/, "if (false) throw", "anchor"],
  ["EP-04B: versão posterior não supera a consultada", /if \(latest > BigInt\(query\.registryVersion\)\) \{/, "if (false) {", "anchor"],
  ["EP-04B: política de finalidade ignorada", /anchor = m\.blockNumber <= cut && m\.nonce < confirmedCount \?/, "anchor = true ?", "anchor"],
  ["EP-04B: digest divergente aceito", /\} else if \(mine\.some\(\(e\) => e\.commitment\.manifestHash\.toLowerCase\(\) !== query\.manifestHash\.toLowerCase\(\)\)\) \{/, "} else if (false) {", "anchor"],
  ["EP-04B: rede consultada não conferida", /if \(BigInt\(net\) !== policy\.chainId\) \{/, "if (false) {", "anchor"],
  ["EP-04B: vínculo do compromisso à delegação ignorado", /if \(c\.delegationHash\.toLowerCase\(\) !== dHash\.toLowerCase\(\)\) \{/, "if (false) {", "anchor"],
  ["EP-04B: elo do encadeamento ignorado", /\} else if \(cur\.commitment\.prevManifestHash\.toLowerCase\(\) !== prev\.commitment\.manifestHash\.toLowerCase\(\)\) \{/, "} else if (false) {", "anchor"],
  ["EP-04B: delegação aceita sem assinatura da raiz fixada", /if \(signer && getAddress\(signer\) !== getAddress\(expected\.registryAuthority\)\) reasons\.push/, "if (false) reasons.push", "anchorc"],
  [
    "Síntese: comunicado revogado vira OK",
    /else if \(v\.state === "REVOKED"\) output = high\(ind\)\.length > 0 \? "PERIGO" : "ALERTA";/,
    'else if (v.state === "REVOKED") output = "OK";',
    "synthesis",
  ],
  [
    "Síntese: indício alto em mensagem ignorado",
    /if \(high\(ind\)\.length > 0\) output = "PERIGO";\n {6}else if \(medium/,
    'if (false) output = "PERIGO";\n      else if (medium',
    "synthesis",
  ],
];

const results: Evidence["results"] = [];
try {
  for (const [name, pattern, replacement, scope] of MUTATIONS) {
    const extra = scope ? EXTRA[scope] : undefined;
    const file = extra ? extra.file : scope === "authz" ? authzTarget : target;
    const source = extra ? (extraOriginal[scope as string] as string) : scope === "authz" ? authzOriginal : original;
    const mutated = source.replace(pattern, replacement);
    if (mutated === source) {
      results.push({ check: name, status: "FAIL", detail: "padrão de mutação não encontrado" });
      continue;
    }
    writeFileSync(file, mutated);
    const tests = extra
      ? extra.tests
      : scope === "authz"
        ? ["apps/lab/test/fixed/breach-scenarios.test.ts", "apps/lab/test/fixed/controls.test.ts", "apps/lab/test/fixed/seal-factory.test.ts"]
        : ["packages/core/test/trust/verify.test.ts", "packages/core/test/trust/subjects.test.ts"];
    const run = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...tests], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    writeFileSync(file, source);
    const failed = Number(/# fail (\d+)/.exec(run.stdout)?.[1] ?? "0");
    results.push({
      check: `mutação detectada: ${name}`,
      status: failed > 0 ? "PASS" : "FAIL",
      detail: `${failed} teste(s) falharam com o controle desligado`,
    });
  }
} finally {
  writeFileSync(target, original);
  writeFileSync(authzTarget, authzOriginal);
  for (const [k, v] of Object.entries(EXTRA)) writeFileSync(v.file, extraOriginal[k] as string);
}

let commit = "sem-commit";
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, stdio: "pipe" })
    .toString()
    .trim();
} catch {
  // repositório sem commits: mantém "sem-commit"
}

const evidence: Evidence = {
  schema: EVIDENCE_SCHEMA_VERSION,
  id: "ep01-mutation",
  stage: "EP-01",
  scenario: "Mutação de controles: verificador, WriteAuthorization, Transaction Guard, Human Shield e síntese",
  commit,
  timestamp: new Date().toISOString(),
  tools: { node: process.versions.node, runner: "node:test" },
  results,
  limitations: [
    "Mutações escolhidas manualmente para controles críticos; não é cobertura exaustiva de mutação.",
  ],
};
const problems = validateEvidence(evidence);
if (problems.length > 0) throw new Error(problems.join("; "));
writeFileSync(
  join(REPO_ROOT, "evidence", "ep01", "mutation.json"),
  `${JSON.stringify(evidence, null, 2)}\n`,
);
for (const r of results) console.log(`${r.status}  ${r.check} — ${r.detail}`);
if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
