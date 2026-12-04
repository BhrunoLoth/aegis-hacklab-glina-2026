import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryCheckpointStore, type TrustedConfig, verify } from "@aegis/core";
import { issueFromEvidence, memoryLedger, prepareApproval } from "../../../../tools/issuer/seal-factory.ts";
import { BASE_MANIFEST, KEYS, launch, login, PASSWORDS, req, walletChange } from "../helpers.ts";

const TRUST: TrustedConfig = {
  environment: "local-preview",
  issuerId: "aurora-ficticia",
  registryAuthority: KEYS.registry.address,
  writeApprover: KEYS.approver.address,
  minRegistryVersion: 1,
};

async function approvedDraft() {
  const lab = await launch("fixed");
  const ana = await login(lab, "ana.editora", PASSWORDS.ana);
  const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
  const carla = await login(lab, "carla.admin", PASSWORDS.carla);
  const id = (await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change: walletChange() } })).body.id as string;
  const review = await req(lab, "GET", `/api/drafts/${id}/review`, { cookie: bruno });
  const nowSeconds = Math.floor(lab.clock.now() / 1000);
  const approval = await prepareApproval(review.body as never, {
    approver: KEYS.approver,
    approverId: "bruno.aprovador",
    nowSeconds,
    currentManifest: BASE_MANIFEST,
  });
  const r = await req(lab, "POST", `/api/drafts/${id}/approve`, {
    cookie: bruno,
    json: { authorization: approval.authorization, signature: approval.signature },
  });
  assert.equal(r.status, 200);
  const evidence = (await req(lab, "GET", `/api/drafts/${id}/evidence`, { cookie: carla })).body;
  return { lab, id, carla, evidence: evidence as never, nowSeconds, approval };
}

test("fluxo completo: editor → aprovador (fora do lab) → emissor independente → verificador reconhece", async () => {
  const { lab, id, carla, evidence, nowSeconds, approval } = await approvedDraft();
  try {
    assert.match(approval.summary.lines[0]?.consequence ?? "", /OFICIAL/);
    const issued = await issueFromEvidence(evidence, {
      current: BASE_MANIFEST,
      registrySigner: KEYS.registry,
      expectedApprover: KEYS.approver.address,
      approverId: "bruno.aprovador",
      ledger: memoryLedger(),
      nowSeconds,
    });
    assert.equal(issued.manifest.registryVersion, 4);
    const pub = await req(lab, "POST", `/api/drafts/${id}/published`, { cookie: carla, json: { registryVersion: 4 } });
    assert.equal(pub.status, 200);
    const enc = new TextEncoder();
    const r = await verify(
      { kind: "wallet", address: "0x8bdC9984149A40e4F387ABec7f49b9F5101dfAF0", chainId: 11155111, use: "deposit" },
      {
        config: TRUST,
        checkpoints: memoryCheckpointStore(),
        now: new Date(nowSeconds * 1000),
        fetchRegistry: async () => ({
          manifestBytes: enc.encode(issued.manifestText),
          anchorBytes: enc.encode(issued.anchorText),
        }),
      },
    );
    assert.equal(r.state, "RECOGNIZED");
    assert.equal(r.registry?.registryVersion, 4);
  } finally {
    await lab.dispose();
  }
});

test("emissor recusa evidência adulterada no banco do lab depois da aprovação (digest recalculado)", async () => {
  const { lab, id, evidence, nowSeconds } = await approvedDraft();
  try {
    // Simula quem controla o banco do laboratório trocando a carteira depois da aprovação.
    const tampered = structuredClone(evidence) as { draft: { change: { operations: Array<{ entry: { address: string } }> } } };
    const evil = walletChange("0x000000000000000000000000000000000000dEaD");
    (tampered.draft as { change: unknown }).change = evil;
    await assert.rejects(
      issueFromEvidence(tampered as never, {
        current: BASE_MANIFEST,
        registrySigner: KEYS.registry,
        expectedApprover: KEYS.approver.address,
        approverId: "bruno.aprovador",
        ledger: memoryLedger(),
        nowSeconds,
      }),
      /conteúdo do rascunho difere/,
    );
    void id;
  } finally {
    await lab.dispose();
  }
});

test("emissor recusa reemissão da mesma autorização (ledger próprio) e autorização expirada", async () => {
  const { lab, evidence, nowSeconds } = await approvedDraft();
  try {
    const ledger = memoryLedger();
    const base = {
      current: BASE_MANIFEST,
      registrySigner: KEYS.registry,
      expectedApprover: KEYS.approver.address,
      approverId: "bruno.aprovador",
      ledger,
    };
    await issueFromEvidence(evidence, { ...base, nowSeconds });
    await assert.rejects(issueFromEvidence(evidence, { ...base, nowSeconds }), /ledger do emissor/);
    await assert.rejects(issueFromEvidence(evidence, { ...base, ledger: memoryLedger(), nowSeconds: nowSeconds + 3600 }), /expirada/);
  } finally {
    await lab.dispose();
  }
});

test("aprovador recusa quando o digest exibido pelo laboratório não corresponde ao conteúdo", async () => {
  await assert.rejects(
    prepareApproval(
      { draft: { id: "d-12345678", editorId: "ana.editora", status: "PENDING", change: walletChange() }, summary: { digest: `0x${"00".repeat(32)}` } },
      { approver: KEYS.approver, approverId: "bruno.aprovador", nowSeconds: 1, currentManifest: BASE_MANIFEST },
    ),
    /digest exibido/,
  );
});

test("ledger persistente do emissor recusa reemissão após reinício do processo", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { sqliteLedger } = await import("../../../../tools/issuer/ledger.ts");
  const dir = mkdtempSync(join(tmpdir(), "aegis-ledger-"));
  const { lab, evidence, nowSeconds } = await approvedDraft();
  try {
    const base = { current: BASE_MANIFEST, registrySigner: KEYS.registry, expectedApprover: KEYS.approver.address, approverId: "bruno.aprovador", nowSeconds };
    const l1 = sqliteLedger(join(dir, "ledger.sqlite"));
    await issueFromEvidence(evidence, { ...base, ledger: l1 });
    l1.close?.();
    const l2 = sqliteLedger(join(dir, "ledger.sqlite")); // "reinício"
    await assert.rejects(issueFromEvidence(evidence, { ...base, ledger: l2 }), /ledger do emissor/);
    l2.close?.();
  } finally {
    await lab.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});
