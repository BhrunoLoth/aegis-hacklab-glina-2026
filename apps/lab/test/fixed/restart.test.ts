import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { startLab } from "../../src/server.ts";
import { BASE_MANIFEST, clock, KEYS, login, PASSWORDS, req, signAuthorization, TEST_KDF_N, USERS, walletChange } from "../helpers.ts";

// Revisão residual da EP-02: o consumo de authId sobrevive à reinicialização do laboratório
// (persistido no SQLite), e sessões emitidas antes do reinício com outro segredo deixam de valer.
test("autorização consumida continua recusada após reiniciar o laboratório com o mesmo banco", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "aegis-lab-restart-"));
  const c = clock();
  const secret = randomBytes(32).toString("hex");
  const opts = {
    variant: "fixed" as const,
    dataDir: join(tmp, "data"),
    approverAddress: KEYS.approver.address,
    registryAuthority: KEYS.registry.address,
    currentManifest: () => BASE_MANIFEST,
    users: USERS,
    now: c.now,
    kdfN: TEST_KDF_N,
    secret,
  };
  try {
    const lab1 = await startLab(opts);
    const ana = await login(lab1, "ana.editora", PASSWORDS.ana);
    const bruno = await login(lab1, "bruno.aprovador", PASSWORDS.bruno);
    const change = walletChange();
    const id = (await req(lab1, "POST", "/api/drafts", { cookie: ana, json: { change } })).body.id as string;
    const auth = await signAuthorization(KEYS.approver, { draftId: id, change, nowS: Math.floor(c.now() / 1000) });
    assert.equal((await req(lab1, "POST", `/api/drafts/${id}/approve`, { cookie: bruno, json: auth })).status, 200);
    // O rascunho volta a pendente com o mesmo conteúdo (cenário de replay).
    await req(lab1, "PUT", `/api/drafts/${id}`, { cookie: ana, json: { change } });
    await lab1.close();

    const lab2 = await startLab(opts); // reinício com o mesmo banco
    try {
      const bruno2 = await login(lab2, "bruno.aprovador", PASSWORDS.bruno);
      const replay = await req(lab2, "POST", `/api/drafts/${id}/approve`, { cookie: bruno2, json: auth });
      assert.equal(replay.status, 409);
      assert.match(String(replay.body.erro), /já utilizada/);
    } finally {
      await lab2.close();
    }

    // Troca do segredo de configuração invalida todas as sessões anteriores (HMAC no banco).
    const lab3 = await startLab({ ...opts, secret: randomBytes(32).toString("hex") });
    try {
      assert.equal((await req(lab3, "GET", "/api/me", { cookie: bruno })).status, 401);
    } finally {
      await lab3.close();
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
