import assert from "node:assert/strict";
import { test } from "node:test";
import { CORE_MODULES, NotImplementedError, VERIFICATION_STATES } from "../src/index.ts";

test("estados de verificação correspondem exatamente à §6 da spec v3.2", () => {
  assert.deepEqual(
    [...VERIFICATION_STATES],
    ["RECOGNIZED", "UNRECOGNIZED", "REVOKED", "INVALID", "STALE", "INCONCLUSIVE"],
  );
});

test("estado declarado dos módulos corresponde ao implementado (EP-01)", () => {
  assert.deepEqual(CORE_MODULES, {
    trust: "URL_WALLET_NOTICE_DOCUMENT",
    tx: "ERC20_DECODER",
    heuristics: "HUMAN_SHIELD_RULES",
    authz: "WRITE_AUTHORIZATION",
  });
});

test("NotImplementedError identifica a funcionalidade", () => {
  const err = new NotImplementedError("trust.verify");
  assert.match(err.message, /trust\.verify: não implementado/);
});

test("dependências aprovadas carregam no núcleo (viem e zod)", async () => {
  const { keccak256, toBytes, getAddress } = await import("viem");
  const { z } = await import("zod");
  // Vetor público conhecido: keccak256("") (Ethereum Yellow Paper / EIP-1052).
  assert.equal(
    keccak256(toBytes("")),
    "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470",
  );
  assert.throws(() => getAddress("0x123"));
  assert.equal(z.string().safeParse(1).success, false);
});
