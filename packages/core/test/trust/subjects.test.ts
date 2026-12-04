import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import {
  diffText,
  normalizeCode,
  normalizeText,
  normalizeWallet,
  noticeEntry,
  verify,
  walletEntry,
} from "../../src/index.ts";
import {
  baseManifest,
  buildRegistry,
  deps,
  NOTICES,
  NOW,
  PDF_ALTERADO,
  PDF_OFICIAL,
  WALLET,
} from "./fixtures.ts";

let realFetch: typeof fetch;
beforeEach(() => {
  realFetch = globalThis.fetch;
  globalThis.fetch = (() => {
    throw new Error("fetch proibido no núcleo");
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("carteira (endereço + rede)", () => {
  test("carteira registrada na rede correta → RECOGNIZED", async () => {
    const r = await verify(
      { kind: "wallet", address: WALLET.address, chainId: WALLET.chainId, use: "deposit" },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "RECOGNIZED");
    assert.equal(r.subject, "wallet");
    assert.equal(r.canonical, `eip155:${WALLET.chainId}:${WALLET.address}`);
    assert.match(r.entry?.detail ?? "", /Sepolia/);
    assert.match(r.guidance, /não podem ser desfeitas/);
  });

  test("mesma carteira em minúsculas → RECOGNIZED (checksum não exigido sem caixa mista)", async () => {
    const r = await verify(
      { kind: "wallet", address: WALLET.address.toLowerCase(), chainId: WALLET.chainId, use: "deposit" },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "RECOGNIZED");
  });

  test("mesmo endereço em outra rede → UNRECOGNIZED", async () => {
    for (const chainId of [1, 137, 31337]) {
      const r = await verify(
        { kind: "wallet", address: WALLET.address, chainId, use: "deposit" },
        deps(await buildRegistry()),
      );
      assert.equal(r.state, "UNRECOGNIZED", String(chainId));
    }
  });

  test("um caractere diferente → UNRECOGNIZED (ou checksum inválido)", async () => {
    const lower = WALLET.address.toLowerCase();
    const last = lower.at(-1) === "0" ? "1" : "0";
    const r = await verify(
      { kind: "wallet", address: lower.slice(0, -1) + last, chainId: WALLET.chainId, use: "deposit" },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "UNRECOGNIZED");
  });

  test("caixa mista com checksum EIP-55 inválido → INCONCLUSIVE, sem consultar o registro", async () => {
    // Inverte a caixa de uma letra do endereço com checksum correto.
    const a = WALLET.address;
    const idx = [...a].findIndex((c, i) => i > 1 && /[a-fA-F]/.test(c));
    const ch = a[idx] as string;
    const flipped =
      a.slice(0, idx) +
      (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()) +
      a.slice(idx + 1);
    const d = deps(await buildRegistry());
    const r = await verify({ kind: "wallet", address: flipped, chainId: WALLET.chainId, use: "deposit" }, d);
    assert.equal(r.state, "INCONCLUSIVE");
    assert.ok(r.reasons.some((x) => /checksum/.test(x)));
    assert.equal(d.calls, 0);
  });

  test("mesma carteira e rede, mas finalidade não registrada → UNRECOGNIZED", async () => {
    for (const use of ["payout", "approval"] as const) {
      const r = await verify(
        { kind: "wallet", address: WALLET.address, chainId: WALLET.chainId, use },
        deps(await buildRegistry()),
      );
      assert.equal(r.state, "UNRECOGNIZED", use);
      assert.ok(r.reasons.some((x) => /para outra finalidade/.test(x)));
    }
  });

  test("finalidade não informada → INCONCLUSIVE (endereço, rede e contexto juntos)", async () => {
    const d = deps(await buildRegistry());
    const r = await verify({ kind: "wallet", address: WALLET.address, chainId: WALLET.chainId }, d);
    assert.equal(r.state, "INCONCLUSIVE");
    assert.equal(d.calls, 0);
  });

  test("reconhecimento da carteira avisa que não garante transferência segura", async () => {
    const r = await verify(
      { kind: "wallet", address: WALLET.address, chainId: WALLET.chainId, use: "deposit" },
      deps(await buildRegistry()),
    );
    assert.ok(r.reasons.some((x) => /não garante que a transferência seja segura/.test(x)));
  });

  test("sem rede selecionada, formato inválido → INCONCLUSIVE", async () => {
    const d = deps(await buildRegistry());
    for (const s of [
      { kind: "wallet" as const, address: WALLET.address },
      { kind: "wallet" as const, address: "0x1234", chainId: 1 },
      { kind: "wallet" as const, address: `${WALLET.address}00`, chainId: 1 },
      { kind: "wallet" as const, address: WALLET.address, chainId: 0 },
    ]) {
      assert.equal((await verify(s, d)).state, "INCONCLUSIVE", JSON.stringify(s));
    }
    assert.equal(d.calls, 0);
  });

  test("normalizeWallet exige rede e devolve CAIP-10", () => {
    const w = normalizeWallet(WALLET.address.toLowerCase(), 11155111);
    assert.ok(w.ok && w.caip10 === `eip155:11155111:${WALLET.address}`);
    assert.deepEqual(normalizeWallet(WALLET.address, undefined), { ok: false, reason: "REDE" });
  });

  test("carteira registrada com endereço sem checksum canônico (assinado) → INVALID", async () => {
    const m = baseManifest();
    const idx = m.entries.findIndex((e) => e.kind === "wallet");
    const w = m.entries[idx];
    assert.ok(w && w.kind === "wallet");
    m.entries[idx] = { ...w, address: w.address.toLowerCase() };
    const r = await verify(
      { kind: "wallet", address: WALLET.address, chainId: WALLET.chainId, use: "deposit" },
      deps(await buildRegistry({ manifest: m })),
    );
    assert.equal(r.state, "INVALID");
  });
});

describe("código e mensagem de comunicado", () => {
  test("código sozinho → RECOGNIZED, mas avisa que não autentica a mensagem e mostra o original", async () => {
    const r = await verify(
      { kind: "notice", code: NOTICES.assembleia.code },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "RECOGNIZED");
    assert.ok(r.reasons.some((x) => /não prova que a mensagem que você recebeu é esta/.test(x)));
    assert.equal(r.notice?.text, normalizeText(NOTICES.assembleia.text));
    assert.equal(r.notice?.messageMatch, "NOT_PROVIDED");
    assert.equal(r.diff, undefined);
  });

  test("código digitado em minúsculas e com O no lugar de 0 → mesmo comunicado", async () => {
    const r = await verify({ kind: "notice", code: "aur-7k2m-q9px" }, deps(await buildRegistry()));
    assert.equal(r.state, "RECOGNIZED");
    assert.deepEqual(normalizeCode("AUR-7K2M-Q9PO"), { ok: true, code: "AUR-7K2M-Q9P0" });
  });

  test("código + texto idêntico → RECOGNIZED (texto confere)", async () => {
    const r = await verify(
      { kind: "notice", code: NOTICES.assembleia.code, text: NOTICES.assembleia.text },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "RECOGNIZED");
    assert.equal(r.diff?.equal, true);
    assert.equal(r.notice?.messageMatch, "EQUAL");
    assert.ok(r.reasons.some((x) => /idêntico ao comunicado oficial/.test(x)));
  });

  test("texto com CRLF e espaços nas extremidades → normalizado, confere", async () => {
    const r = await verify(
      {
        kind: "notice",
        code: NOTICES.assembleia.code,
        text: `  ${NOTICES.assembleia.text.replace("\n", "\r\n")}  `,
      },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "RECOGNIZED");
  });

  test("código verdadeiro + texto adulterado → UNRECOGNIZED com divergência destacada", async () => {
    const forged = NOTICES.assembleia.text.replace(
      "exclusivamente pelo aplicativo oficial",
      "pelo link https://aurora-assembleia.example/votar",
    );
    const r = await verify(
      { kind: "notice", code: NOTICES.assembleia.code, text: forged },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "UNRECOGNIZED");
    assert.equal(r.diff?.equal, false);
    // Existência do comunicado oficial ≠ correspondência da mensagem recebida.
    assert.equal(r.notice?.code, NOTICES.assembleia.code);
    assert.equal(r.notice?.messageMatch, "DIFFERENT");
    assert.notEqual(r.state, "RECOGNIZED");
    assert.match(r.diff?.receivedSegment ?? "", /aurora-assembleia\.example/);
    assert.match(r.diff?.officialSegment ?? "", /aplicativo oficial/);
    assert.ok(r.reasons.some((x) => /texto recebido é DIFERENTE/.test(x)));
  });

  test("diferença só de caixa ou de acentuação é divergência (sem equivalência semântica)", async () => {
    const r = await verify(
      { kind: "notice", code: NOTICES.prazo.code, text: NOTICES.prazo.text.toUpperCase() },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "UNRECOGNIZED");
  });

  test("mensagem colada contendo o código → código extraído automaticamente", async () => {
    const msg = `Prezado cliente,\n${NOTICES.prazo.text}\nCódigo do comunicado: ${NOTICES.prazo.code}`;
    const r = await verify({ kind: "notice", text: msg }, deps(await buildRegistry()));
    // O texto colado inclui saudação e código, portanto difere do oficial: alerta explícito.
    assert.equal(r.state, "UNRECOGNIZED");
    assert.ok(r.reasons.some((x) => /encontrado dentro da mensagem/.test(x)));
    assert.equal(r.notice?.code, NOTICES.prazo.code);
  });

  test("mensagem idêntica sem código → RECOGNIZED pela busca do texto exato", async () => {
    const r = await verify(
      { kind: "notice", text: NOTICES.prazo.text },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "RECOGNIZED");
    assert.equal(r.notice?.code, NOTICES.prazo.code);
  });

  test("comunicado legítimo com urgência continua reconhecido (urgência ≠ fraude)", async () => {
    const r = await verify(
      { kind: "notice", code: NOTICES.prazo.code, text: NOTICES.prazo.text },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "RECOGNIZED");
  });

  test("mensagem fraudulenta sem código e sem sinais óbvios → UNRECOGNIZED (texto não registrado)", async () => {
    const r = await verify(
      {
        kind: "notice",
        text: "Seu resgate foi processado. Confirme os dados bancários respondendo esta mensagem.",
      },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "UNRECOGNIZED");
    assert.ok(r.reasons.some((x) => /texto exato/.test(x)));
  });

  test("código inexistente com formato válido → UNRECOGNIZED", async () => {
    const r = await verify({ kind: "notice", code: "AUR-0000-0000" }, deps(await buildRegistry()));
    assert.equal(r.state, "UNRECOGNIZED");
  });

  test("comunicado revogado → REVOKED com motivo", async () => {
    const r = await verify(
      { kind: "notice", code: NOTICES.substituido.code },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "REVOKED");
    assert.ok(r.reasons.some((x) => /Substituído/.test(x)));
  });

  test("código malformado, vazio ou texto acima do limite → INCONCLUSIVE sem consultar o registro", async () => {
    const d = deps(await buildRegistry());
    for (const s of [
      { kind: "notice" as const, code: "AUR-7K2M" },
      { kind: "notice" as const, code: "AURX-7K2M-Q9PX" },
      { kind: "notice" as const, code: "AUR-7K2M-Q9P!" },
      { kind: "notice" as const },
      { kind: "notice" as const, text: "   " },
      { kind: "notice" as const, text: "x".repeat(5000) },
    ]) {
      assert.equal((await verify(s, d)).state, "INCONCLUSIVE", JSON.stringify(s).slice(0, 60));
    }
    assert.equal(d.calls, 0);
  });

  test("texto oficial alterado no manifesto sem nova assinatura → INVALID", async () => {
    const r = await verify(
      { kind: "notice", code: NOTICES.assembleia.code },
      deps(await buildRegistry({ tamperManifest: (t) => t.replace("15/12/2026", "16/12/2026") })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("comunicado com textHash incoerente (assinado) → INVALID", async () => {
    const m = baseManifest();
    const idx = m.entries.findIndex((e) => e.kind === "notice");
    const n = m.entries[idx];
    assert.ok(n && n.kind === "notice");
    m.entries[idx] = { ...n, text: `${n.text} (editado)` };
    const r = await verify(
      { kind: "notice", code: n.code },
      deps(await buildRegistry({ manifest: m })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("dois comunicados com o mesmo texto (assinado) → INVALID (busca por texto ambígua)", async () => {
    const m = baseManifest();
    m.entries.push(
      noticeEntry({
        entryId: "notice-dup",
        label: "dup",
        code: "AUR-9999-9999",
        channel: "site",
        title: "dup",
        publishedAt: "2026-12-01T00:00:00Z",
        text: NOTICES.prazo.text,
        status: "ACTIVE",
        validUntil: "2027-06-30T00:00:00Z",
      }),
    );
    const r = await verify(
      { kind: "notice", text: NOTICES.prazo.text },
      deps(await buildRegistry({ manifest: m })),
    );
    assert.equal(r.state, "INVALID");
  });

  test("diffText destaca apenas o trecho alterado", () => {
    assert.deepEqual(diffText("pague no app oficial hoje", "pague no link abc hoje"), {
      equal: false,
      firstDifference: 9,
      officialSegment: "app oficial",
      receivedSegment: "link abc",
    });
  });
});

describe("documento PDF (SHA-256 local)", () => {
  test("PDF oficial → RECOGNIZED, informando que nada foi enviado", async () => {
    const r = await verify({ kind: "document", bytes: PDF_OFICIAL }, deps(await buildRegistry()));
    assert.equal(r.state, "RECOGNIZED");
    assert.match(r.canonical ?? "", /^sha256:[0-9a-f]{64}$/);
    assert.ok(r.reasons.some((x) => /nada foi enviado/.test(x)));
    assert.match(r.guidance, /não comprova que o arquivo seja seguro/);
  });

  test("PDF com um único byte alterado → UNRECOGNIZED", async () => {
    const r = await verify({ kind: "document", bytes: PDF_ALTERADO }, deps(await buildRegistry()));
    assert.equal(r.state, "UNRECOGNIZED");
    assert.match(r.guidance, /regravada/);
  });

  test("arquivo vazio, não PDF ou acima de 20 MB → INCONCLUSIVE sem consultar o registro", async () => {
    const d = deps(await buildRegistry());
    for (const bytes of [
      new Uint8Array(),
      new TextEncoder().encode("PK\u0003\u0004 zip disfarçado"),
      (() => {
        const big = new Uint8Array(20 * 1024 * 1024 + 1);
        big.set(new TextEncoder().encode("%PDF-"));
        return big;
      })(),
    ]) {
      assert.equal((await verify({ kind: "document", bytes }, d)).state, "INCONCLUSIVE");
    }
    assert.equal(d.calls, 0);
  });

  test("documento expirado no registro → STALE", async () => {
    const r = await verify(
      { kind: "document", bytes: PDF_OFICIAL },
      deps(await buildRegistry(), { now: new Date("2027-02-01T00:00:00Z") }),
    );
    assert.equal(r.state, "STALE");
  });
});

describe("separação entre tipos", () => {
  test("hash de um tipo nunca corresponde a entrada de outro tipo", async () => {
    // Um código igual ao texto de uma URL não deve casar; preimagens têm prefixos distintos.
    const r = await verify(
      { kind: "notice", text: "https://portal.aurora-invest.example/investidor" },
      deps(await buildRegistry()),
    );
    assert.equal(r.state, "UNRECOGNIZED");
  });

  test("walletEntry normaliza para checksum e NOW é fixo", () => {
    const e = walletEntry({
      entryId: "w",
      label: "w",
      address: WALLET.address.toLowerCase(),
      chainId: 1,
      networkName: "Ethereum",
      uses: ["payout"],
      status: "ACTIVE",
      validUntil: "2027-01-01T00:00:00Z",
    });
    assert.ok(e.kind === "wallet" && e.address === WALLET.address);
    assert.equal(NOW.toISOString(), "2026-12-03T12:00:00.000Z");
  });
});
