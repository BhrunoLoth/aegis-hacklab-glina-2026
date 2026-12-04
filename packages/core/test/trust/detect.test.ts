import assert from "node:assert/strict";
import { test } from "node:test";
import { detectInput } from "../../src/index.ts";

test("detecção determinística do tipo de entrada", () => {
  const cases: Array<[string, string]> = [
    ["", "empty"],
    ["   ", "empty"],
    ["0x52908400098527886E0F7030069857D2E4169EE7", "wallet"],
    ["AUR-7K2M-Q9PX", "code"],
    ["aur-7k2m-q9px", "code"],
    ["https://portal.aurora-invest.example/investidor", "url"],
    ["http://x.example", "url"],
    ["portal.aurora-invest.example/investidor", "url"],
    ["Olá, seu resgate foi aprovado. Acesse agora.", "message"],
    ["0x1234", "message"],
  ];
  for (const [input, kind] of cases) assert.equal(detectInput(input).kind, kind, input);
});

test("mensagem com link embutido expõe o link para verificação separada", () => {
  const d = detectInput(
    "Atualize seus dados em https://aurora-invest.example.golpe.example/login hoje!",
  );
  assert.equal(d.kind, "message");
  assert.equal(d.embeddedUrl, "https://aurora-invest.example.golpe.example/login");
});
