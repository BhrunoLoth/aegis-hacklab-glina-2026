import assert from "node:assert/strict";
import { test } from "node:test";
import { CORE_STAGE } from "@aegis/core";
import { assertLoopbackHost, startLab } from "../src/server.ts";
import { BASE_MANIFEST, KEYS, launch } from "./helpers.ts";

test("I10: bind fora de loopback é recusado antes de qualquer inicialização", async () => {
  for (const host of ["0.0.0.0", "::", "192.168.0.10", "localhost.example"]) {
    assert.throws(() => assertLoopbackHost(host), /só escuta em loopback/);
    await assert.rejects(
      startLab(
        {
          variant: "fixed",
          dataDir: "nao-usado",
          approverAddress: KEYS.approver.address,
          registryAuthority: KEYS.registry.address,
          currentManifest: () => BASE_MANIFEST,
          users: [],
          secret: "x".repeat(32),
        },
        { host },
      ),
      /só escuta em loopback/,
    );
  }
});

test("lab corrigido sobe em 127.0.0.1, responde /health com cabeçalhos de segurança e encerra", async () => {
  const lab = await launch("fixed");
  try {
    assert.match(lab.url, /^http:\/\/127\.0\.0\.1:\d+$/);
    const res = await fetch(`${lab.url}/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.match(res.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
    assert.deepEqual(await res.json(), { status: "ok", stage: CORE_STAGE, variant: "fixed", lab: "aurora-ficticia" });
  } finally {
    await lab.dispose();
  }
});
