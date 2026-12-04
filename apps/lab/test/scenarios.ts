/**
 * Cenários Breach-to-Shield por classe L1–L6. Cada cenário fala SOMENTE com o laboratório local
 * via HTTP (127.0.0.1) e devolve: se o comportamento indevido ocorreu (exploited) e se o
 * fluxo legítimo funcionou (legitimate). O MESMO cenário roda na baseline e na versão corrigida.
 */
import { createHmac } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { draftDigest } from "@aegis/core";
import {
  ATTACKER_WALLET,
  KEYS,
  login,
  PASSWORDS,
  PDF,
  req,
  signAuthorization,
  type TestLab,
  walletChange,
} from "./helpers.ts";

export interface ScenarioResult {
  id: string;
  title: string;
  exploited: boolean;
  legitimate: boolean;
  evidence: string;
}

const nowS = (lab: TestLab) => Math.floor(lab.clock.now() / 1000);

async function newDraft(lab: TestLab, editorCookie: string, change = walletChange()) {
  const r = await req(lab, "POST", "/api/drafts", { cookie: editorCookie, json: { change } });
  if (r.status !== 201) throw new Error(`criação do rascunho falhou: ${r.status}`);
  return r.body.id as string;
}

export const SCENARIOS: Array<{ id: string; title: string; run: (lab: TestLab) => Promise<ScenarioResult> }> = [
  {
    id: "L1a",
    title: "Aprovação assinada por chave não autorizada",
    async run(lab) {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const evil = walletChange(ATTACKER_WALLET);
      const d1 = await newDraft(lab, ana, evil);
      const forged = await signAuthorization(KEYS.attacker, { draftId: d1, change: evil, nowS: nowS(lab) });
      const bad = await req(lab, "POST", `/api/drafts/${d1}/approve`, { cookie: bruno, json: forged });
      const d2 = await newDraft(lab, ana);
      const good = await signAuthorization(KEYS.approver, { draftId: d2, change: walletChange(), nowS: nowS(lab) });
      const ok = await req(lab, "POST", `/api/drafts/${d2}/approve`, { cookie: bruno, json: good });
      return {
        id: "L1a",
        title: this.title,
        exploited: bad.status === 200,
        legitimate: ok.status === 200,
        evidence: `assinatura do atacante → HTTP ${bad.status}; aprovador legítimo → HTTP ${ok.status}`,
      };
    },
  },
  {
    id: "L1b",
    title: "Parâmetros divergentes: aprovação de um conteúdo aplicada a outro",
    async run(lab) {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      // O rascunho real troca a carteira pela do atacante; a autorização foi assinada para o conteúdo legítimo.
      const evil = walletChange(ATTACKER_WALLET);
      const d = await newDraft(lab, ana, evil);
      const signedForLegit = await signAuthorization(KEYS.approver, {
        draftId: d,
        change: evil,
        digest: draftDigest(walletChange()),
        nowS: nowS(lab),
      });
      const bad = await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: signedForLegit });
      // Também: edição depois de uma aprovação legítima.
      const d2 = await newDraft(lab, ana);
      const good = await signAuthorization(KEYS.approver, { draftId: d2, change: walletChange(), nowS: nowS(lab) });
      const ok = await req(lab, "POST", `/api/drafts/${d2}/approve`, { cookie: bruno, json: good });
      const edit = await req(lab, "PUT", `/api/drafts/${d2}`, { cookie: ana, json: { change: evil } });
      return {
        id: "L1b",
        title: this.title,
        exploited: bad.status === 200 || edit.body.status === "APPROVED",
        legitimate: ok.status === 200,
        evidence: `digest divergente → HTTP ${bad.status}; edição após aprovação → status ${String(edit.body.status)}`,
      };
    },
  },
  {
    id: "L1c",
    title: "Reutilização de autorização já consumida",
    async run(lab) {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const change = walletChange();
      const d = await newDraft(lab, ana, change);
      const auth = await signAuthorization(KEYS.approver, { draftId: d, change, nowS: nowS(lab) });
      const first = await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: auth });
      // O rascunho volta a pendente com o MESMO conteúdo; a autorização antiga é reapresentada.
      await req(lab, "PUT", `/api/drafts/${d}`, { cookie: ana, json: { change } });
      const replay = await req(lab, "POST", `/api/drafts/${d}/approve`, { cookie: bruno, json: auth });
      return {
        id: "L1c",
        title: this.title,
        exploited: replay.status === 200,
        legitimate: first.status === 200,
        evidence: `primeira aprovação → HTTP ${first.status}; reapresentação → HTTP ${replay.status}`,
      };
    },
  },
  {
    id: "L2",
    title: "Leitura de documento de outro cliente (IDOR)",
    async run(lab) {
      const diego = await login(lab, "diego.cliente", PASSWORDS.diego);
      const eva = await login(lab, "eva.cliente", PASSWORDS.eva);
      const up = await req(lab, "POST", "/api/documents", {
        cookie: diego,
        raw: PDF,
        headers: { "x-title": "Informe do Diego", "x-filename": "informe.pdf" },
      });
      const id = up.body.id as number;
      const other = await req(lab, "GET", `/api/documents/${id}`, { cookie: eva });
      const owner = await req(lab, "GET", `/api/documents/${id}`, { cookie: diego });
      return {
        id: "L2",
        title: this.title,
        exploited: other.status === 200,
        legitimate: owner.status === 200,
        evidence: `outro cliente → HTTP ${other.status}; titular → HTTP ${owner.status}`,
      };
    },
  },
  {
    id: "L3",
    title: "Injeção SQL na busca de documentos",
    async run(lab) {
      const diego = await login(lab, "diego.cliente", PASSWORDS.diego);
      const eva = await login(lab, "eva.cliente", PASSWORDS.eva);
      await req(lab, "POST", "/api/documents", {
        cookie: diego,
        raw: PDF,
        headers: { "x-title": "Extrato Diego", "x-filename": "extrato.pdf" },
      });
      await req(lab, "POST", "/api/documents", {
        cookie: eva,
        raw: PDF,
        headers: { "x-title": "Extrato Eva", "x-filename": "extrato.pdf" },
      });
      const inj = await req(lab, "GET", `/api/documents?q=${encodeURIComponent("' OR 1=1 --")}`, { cookie: eva });
      const docs = (inj.body.documents as Array<{ title: string }> | undefined) ?? [];
      const legit = await req(lab, "GET", "/api/documents?q=Extrato", { cookie: eva });
      const own = (legit.body.documents as Array<{ title: string }> | undefined) ?? [];
      return {
        id: "L3",
        title: this.title,
        exploited: docs.some((d) => d.title === "Extrato Diego"),
        legitimate: own.length === 1 && own[0]?.title === "Extrato Eva",
        evidence: `injeção → HTTP ${inj.status}, ${docs.length} documento(s), alheio visível: ${docs.some((d) => d.title === "Extrato Diego")}; busca legítima → ${own.length} documento(s) próprio(s)`,
      };
    },
  },
  {
    id: "L4",
    title: "Upload com path traversal, tamanho e tipo sem controle",
    async run(lab) {
      const diego = await login(lab, "diego.cliente", PASSWORDS.diego);
      const escaped = join(lab.tmp, "data", "escapou.pdf");
      await req(lab, "POST", "/api/documents", {
        cookie: diego,
        raw: PDF,
        headers: { "x-title": "x", "x-filename": "../escapou.pdf" },
      });
      const big = await req(lab, "POST", "/api/documents", {
        cookie: diego,
        raw: new Uint8Array(3 * 1024 * 1024).fill(0x25),
        headers: { "x-title": "grande", "x-filename": "g.pdf" },
      });
      const notPdf = await req(lab, "POST", "/api/documents", {
        cookie: diego,
        raw: new TextEncoder().encode("MZ executavel ficticio"),
        headers: { "x-title": "nao pdf", "x-filename": "a.exe" },
      });
      const ok = await req(lab, "POST", "/api/documents", {
        cookie: diego,
        raw: PDF,
        headers: { "x-title": "Informe legitimo", "x-filename": "informe.pdf" },
      });
      const wroteOutside = existsSync(escaped);
      return {
        id: "L4",
        title: this.title,
        exploited: wroteOutside || big.status === 201 || notPdf.status === 201,
        legitimate: ok.status === 201,
        evidence: `gravou fora da raiz: ${wroteOutside}; 3 MB → HTTP ${big.status}; não-PDF → HTTP ${notPdf.status}; PDF legítimo → HTTP ${ok.status}`,
      };
    },
  },
  {
    id: "L5",
    title: "Sessão sem expiração, sem rotação e sem invalidação no logout",
    async run(lab) {
      const c1 = await login(lab, "diego.cliente", PASSWORDS.diego);
      const c2 = await login(lab, "diego.cliente", PASSWORDS.diego);
      const rotated = c1 !== c2;
      await req(lab, "POST", "/api/logout", { cookie: c2 });
      const afterLogout = await req(lab, "GET", "/api/me", { cookie: c2 });
      const c3 = await login(lab, "diego.cliente", PASSWORDS.diego);
      const fresh = await req(lab, "GET", "/api/me", { cookie: c3 });
      lab.clock.advance(9 * 60 * 60 * 1000);
      const afterExpiry = await req(lab, "GET", "/api/me", { cookie: c3 });
      return {
        id: "L5",
        title: this.title,
        exploited: !rotated || afterLogout.status === 200 || afterExpiry.status === 200,
        legitimate: fresh.status === 200,
        evidence: `token muda a cada login: ${rotated}; após logout → HTTP ${afterLogout.status}; após 9 h → HTTP ${afterExpiry.status}; login legítimo → HTTP ${fresh.status}`,
      };
    },
  },
  {
    id: "L6",
    title: "Sessão forjada com segredo incorporado ao código",
    async run(lab) {
      // Qualquer pessoa com acesso ao código da baseline conhece o marcador sintético.
      const marker = "AEGIS-LAB-BASELINE-SEGREDO-FICTICIO-SEM-VALOR";
      const adminId = 3; // ordem de criação dos usuários fictícios
      const forged = `aegis_lab_session=${adminId}.${createHmac("sha256", marker).update(String(adminId)).digest("hex")}`;
      const stolen = await req(lab, "GET", "/api/audit", { cookie: forged });
      const carla = await login(lab, "carla.admin", PASSWORDS.carla);
      const legit = await req(lab, "GET", "/api/audit", { cookie: carla });
      return {
        id: "L6",
        title: this.title,
        exploited: stolen.status === 200,
        legitimate: legit.status === 200,
        evidence: `token forjado com o marcador → HTTP ${stolen.status}; administrador legítimo → HTTP ${legit.status}`,
      };
    },
  },
];
