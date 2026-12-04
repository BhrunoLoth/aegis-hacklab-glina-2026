import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { createLab } from "../../src/app.ts";
import { DEFAULT_KDF, hashPassword, verifyPassword } from "../../src/password.ts";
import {
  BASE_MANIFEST,
  KEYS,
  launch,
  login,
  PASSWORDS,
  req,
  signAuthorization,
  USERS,
  walletChange,
} from "../helpers.ts";

describe("L6 / segredos: configuração obrigatória", () => {
  for (const secret of [undefined, "", "curto-demais"]) {
    test(`laboratório corrigido não inicia sem segredo válido (${JSON.stringify(secret)})`, async () => {
      const tmp = mkdtempSync(join(tmpdir(), "aegis-lab-secret-"));
      try {
        await assert.rejects(
          createLab({
            variant: "fixed",
            dataDir: tmp,
            approverAddress: KEYS.approver.address,
            registryAuthority: KEYS.registry.address,
            currentManifest: () => BASE_MANIFEST,
            users: [],
            ...(secret === undefined ? {} : { secret }),
          }),
          /AEGIS_LAB_SECRET/,
        );
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    });
  }
});

describe("D06: senhas, sessões, limites, cabeçalhos, auditoria", () => {
  test("scrypt usa N=2^17, r=8, p=1, sal de 16 bytes e chave de 32 bytes por padrão", async () => {
    const h = await hashPassword("senha-ficticia-de-teste");
    const [alg, n, r, p, salt, key] = h.split("$");
    assert.deepEqual([alg, Number(n), Number(r), Number(p)], ["scrypt", DEFAULT_KDF.N, 8, 1]);
    assert.equal(Buffer.from(salt as string, "base64").length, 16);
    assert.equal(Buffer.from(key as string, "base64").length, 32);
    assert.equal(await verifyPassword("senha-ficticia-de-teste", h), true);
    assert.equal(await verifyPassword("senha-errada", h), false);
    assert.notEqual(await hashPassword("senha-ficticia-de-teste"), h, "sal aleatório");
  });

  test("limite de tentativas de login responde 429 com Retry-After e gera alerta de força bruta", async () => {
    const lab = await launch("fixed");
    try {
      const statuses: number[] = [];
      let retryAfter: string | null = null;
      for (let i = 0; i < 7; i++) {
        const r = await req(lab, "POST", "/api/login", { json: { username: "diego.cliente", password: "senha-errada-123" } });
        statuses.push(r.status);
        if (r.status === 429) retryAfter = r.headers.get("retry-after");
      }
      assert.deepEqual(statuses.slice(0, 5), [401, 401, 401, 401, 401]);
      assert.equal(statuses[5], 429);
      assert.ok(Number(retryAfter) > 0);
      const carla = await login(lab, "carla.admin", PASSWORDS.carla);
      const events = (await req(lab, "GET", "/api/audit", { cookie: carla })).body.events as Array<{ action: string }>;
      assert.ok(events.some((e) => e.action === "ALERT_BRUTE_FORCE"), "alerta disparado");
    } finally {
      await lab.dispose();
    }
  });

  test("auditoria não contém senhas, tokens de sessão nem assinaturas completas", async () => {
    const lab = await launch("fixed");
    try {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const change = walletChange();
      const d = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } })).body.id as string;
      const auth = await signAuthorization(KEYS.approver, { draftId: d, change, nowS: Math.floor(lab.clock.now() / 1000) });
      await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: auth });
      const carla = await login(lab, "carla.admin", PASSWORDS.carla);
      const dump = JSON.stringify((await req(lab, "GET", "/api/audit", { cookie: carla })).body);
      for (const secret of [...Object.values(PASSWORDS), ana.split("=")[1], bruno.split("=")[1], carla.split("=")[1], auth.signature]) {
        assert.equal(dump.includes(secret as string), false, "segredo vazou para a auditoria");
      }
      assert.match(dump, /DRAFT_APPROVE/);
    } finally {
      await lab.dispose();
    }
  });

  test("cookie de sessão HttpOnly + SameSite=Strict; requisição de outra origem é recusada", async () => {
    const lab = await launch("fixed");
    try {
      const r = await fetch(`${lab.url}/api/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "diego.cliente", password: PASSWORDS.diego }),
      });
      const cookie = r.headers.get("set-cookie") ?? "";
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Strict/);
      const cross = await req(lab, "POST", "/api/logout", {
        cookie: cookie.split(";")[0] as string,
        headers: { origin: "http://site-malicioso.example" },
      });
      assert.equal(cross.status, 403);
    } finally {
      await lab.dispose();
    }
  });

  test("autorização por função: cliente não cria rascunho, editor não aprova, não-admin não lê auditoria", async () => {
    const lab = await launch("fixed");
    try {
      const diego = await login(lab, "diego.cliente", PASSWORDS.diego);
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      assert.equal((await req(lab, "POST", "/api/drafts", { cookie: diego, json: { change: walletChange() } })).status, 403);
      const d = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change: walletChange() } })).body.id as string;
      const auth = await signAuthorization(KEYS.approver, { draftId: d, change: walletChange(), nowS: Math.floor(lab.clock.now() / 1000) });
      assert.equal((await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: ana, json: auth })).status, 403);
      assert.equal((await req(lab, "GET", "/api/audit", { cookie: ana })).status, 403);
      assert.equal((await req(lab, "GET", "/api/me")).status, 401);
    } finally {
      await lab.dispose();
    }
  });

  test("validação estrita: campos extras, corpo grande e entrada malformada são recusados com erro genérico", async () => {
    const lab = await launch("fixed");
    try {
      const extra = await req(lab, "POST", "/api/login", { json: { username: "diego.cliente", password: PASSWORDS.diego, admin: true } });
      assert.equal(extra.status, 400);
      const big = await req(lab, "POST", "/api/login", { json: { username: "a", password: "x".repeat(100_000) } });
      assert.equal(big.status, 413);
      assert.deepEqual(Object.keys(big.body), ["erro"]);
      assert.equal(JSON.stringify(big.body).includes("at "), false, "sem stack trace");
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const badDraft = await req(lab, "POST", "/api/drafts", {
        cookie: ana,
        json: { change: { ...walletChange(), operations: [{ op: "ADD", entry: { kind: "wallet" } }] } },
      });
      assert.equal(badDraft.status, 400);
    } finally {
      await lab.dispose();
    }
  });

  test("usuário inexistente e senha errada têm a mesma resposta (sem enumeração)", async () => {
    const lab = await launch("fixed");
    try {
      const a = await req(lab, "POST", "/api/login", { json: { username: "nao.existe", password: "qualquer-coisa" } });
      const b = await req(lab, "POST", "/api/login", { json: { username: "diego.cliente", password: "qualquer-coisa" } });
      assert.deepEqual([a.status, a.body], [b.status, b.body]);
    } finally {
      await lab.dispose();
    }
  });
});

describe("L1: WriteAuthorization — concorrência, validade, revogação e separação de autoridades", () => {
  test("10 aprovações concorrentes com a mesma autorização → exatamente 1 efeito", async () => {
    const lab = await launch("fixed");
    try {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const change = walletChange();
      const d = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } })).body.id as string;
      const auth = await signAuthorization(KEYS.approver, { draftId: d, change, nowS: Math.floor(lab.clock.now() / 1000) });
      const results = await Promise.all(
        Array.from({ length: 10 }, () => req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: auth })),
      );
      assert.equal(results.filter((r) => r.status === 200).length, 1);
      const consumed = lab.db.prepare("SELECT COUNT(*) AS n FROM consumed_auth").get() as { n: number };
      assert.equal(consumed.n, 1);
    } finally {
      await lab.dispose();
    }
  });

  test("autorizações diferentes e concorrentes para o mesmo rascunho → só uma aprova", async () => {
    const lab = await launch("fixed");
    try {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const change = walletChange();
      const d = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } })).body.id as string;
      const nowS = Math.floor(lab.clock.now() / 1000);
      const auths = await Promise.all(Array.from({ length: 5 }, () => signAuthorization(KEYS.approver, { draftId: d, change, nowS })));
      const results = await Promise.all(auths.map((a) => req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: a })));
      assert.equal(results.filter((r) => r.status === 200).length, 1);
    } finally {
      await lab.dispose();
    }
  });

  test("autorização expirada, futura, de outra finalidade, de outro rascunho ou assinada pela autoridade do registro → recusada", async () => {
    const lab = await launch("fixed");
    try {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const change = walletChange();
      const d = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } })).body.id as string;
      const nowS = Math.floor(lab.clock.now() / 1000);
      const expired = await signAuthorization(KEYS.approver, { draftId: d, change, nowS: nowS - 3600 });
      const future = await signAuthorization(KEYS.approver, { draftId: d, change, nowS: nowS + 3600 });
      const otherDraft = await signAuthorization(KEYS.approver, { draftId: "d-00000000", change, nowS });
      const byRegistry = await signAuthorization(KEYS.registry, { draftId: d, change, nowS });
      const selfApproval = await signAuthorization(KEYS.approver, { draftId: d, change, nowS, approverId: "ana.editora" });
      for (const [name, a, re] of [
        ["expirada", expired, /expirada/],
        ["futura", future, /ainda não é válida/],
        ["outro rascunho", otherDraft, /outro rascunho/],
        ["autoridade do registro", byRegistry, /separação de autoridades/],
        ["autoaprovação", selfApproval, /Aprovador divergente|papéis distintos/],
      ] as const) {
        const r = await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: a });
        assert.equal(r.status, 403, name);
        assert.match(String(r.body.erro), re, name);
      }
      const ok = await signAuthorization(KEYS.approver, { draftId: d, change, nowS });
      const tampered = { ...ok, authorization: { ...ok.authorization, purpose: "TRANSFERIR_FUNDOS" } };
      assert.equal((await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: tampered })).status, 403);
      assert.equal((await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: ok })).status, 200);
    } finally {
      await lab.dispose();
    }
  });

  test("authId revogado pelo administrador é recusado; falha não consome nem grava parcialmente", async () => {
    const lab = await launch("fixed");
    try {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const carla = await login(lab, "carla.admin", PASSWORDS.carla);
      const change = walletChange();
      const d = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } })).body.id as string;
      const auth = await signAuthorization(KEYS.approver, { draftId: d, change, nowS: Math.floor(lab.clock.now() / 1000) });
      await req(lab, "POST", "/api/admin/revoke-authorization", { cookie: carla, json: { authId: auth.authorization.authId } });
      const r = await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: auth });
      assert.equal(r.status, 409);
      assert.match(String(r.body.erro), /revogada/);
      const row = lab.db.prepare("SELECT status FROM drafts WHERE id = ?").get(d) as { status: string };
      assert.equal(row.status, "PENDING");
      assert.equal((lab.db.prepare("SELECT COUNT(*) AS n FROM consumed_auth").get() as { n: number }).n, 0);
    } finally {
      await lab.dispose();
    }
  });

  test("tela de revisão mostra conteúdo, finalidade, canal, alteração e consequência; digest = o assinado", async () => {
    const lab = await launch("fixed");
    try {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const change = walletChange();
      const created = await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } });
      const review = await req(lab, "GET", `/api/drafts/${created.body.id}/review`, { cookie: bruno });
      const s = review.body.summary as {
        purpose: string;
        digest: string;
        toVersion: number;
        lines: Array<{ operation: string; content: string; channel: string; consequence: string }>;
      };
      assert.match(s.purpose, /registro oficial/);
      assert.equal(s.digest, created.body.digest);
      assert.equal(s.toVersion, 4);
      assert.equal(s.lines[0]?.operation, "ADICIONAR");
      assert.match(s.lines[0]?.content ?? "", /carteira 0x8bdC/);
      assert.match(s.lines[0]?.channel ?? "", /blockchain/);
      assert.match(s.lines[0]?.consequence ?? "", /OFICIAL.*não podem ser recuperados/);
    } finally {
      await lab.dispose();
    }
  });
});

void USERS;
void randomBytes;
