import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

// Smoke do SQLite nativo (spec §4): valida as primitivas que o EP-02 usará
// (transação, restrição UNIQUE e rollback sem escrita parcial). Não é funcionalidade do produto.

test("node:sqlite: versão, transação e UNIQUE com rollback atômico", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const { v } = db.prepare("select sqlite_version() as v").get() as { v: string };
    assert.match(v, /^3\.\d+\.\d+$/);

    db.exec("create table consumed (auth_id text primary key, at integer not null)");
    db.exec("create table effects (id integer primary key, auth_id text not null)");
    const consume = db.prepare("insert into consumed (auth_id, at) values (?, ?)");
    const effect = db.prepare("insert into effects (auth_id) values (?)");

    const apply = (authId: string): boolean => {
      db.exec("begin immediate");
      try {
        effect.run(authId);
        consume.run(authId, 1);
        db.exec("commit");
        return true;
      } catch {
        db.exec("rollback");
        return false;
      }
    };

    assert.equal(apply("a1"), true);
    assert.equal(apply("a1"), false, "reuso do mesmo identificador deve falhar");
    const { n } = db.prepare("select count(*) as n from effects").get() as { n: number };
    assert.equal(n, 1, "falha não pode deixar escrita parcial");
  } finally {
    db.close();
  }
});

test("node:crypto scrypt com sal aleatório e comparação em tempo constante", async () => {
  const { scrypt, randomBytes, timingSafeEqual } = await import("node:crypto");
  const derive = (pw: string, salt: Buffer) =>
    new Promise<Buffer>((res, rej) =>
      scrypt(pw, salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))),
    );
  const salt = randomBytes(16);
  const a = await derive("senha-ficticia", salt);
  const b = await derive("senha-ficticia", salt);
  const c = await derive("senha-ficticia", randomBytes(16));
  assert.equal(timingSafeEqual(a, b), true);
  assert.equal(timingSafeEqual(a, c), false, "sal diferente deve gerar chave diferente");
});
