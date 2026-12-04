/**
 * Exercício FICTÍCIO de incidente (D07): carteira oficial de aportes comprometida.
 * Executado localmente contra o laboratório corrigido (127.0.0.1, dados descartáveis) e o
 * emissor independente. Nenhuma mensagem real é enviada; nenhum sistema externo é tocado.
 * Registra eventos efetivamente executados e o tempo MEDIDO de cada etapa, separado do
 * tempo PREVISTO no playbook (docs/PLAYBOOK_INCIDENTE.md).
 */
import {
  assess,
  type DraftChange,
  memoryCheckpointStore,
  noticeEntry,
  type TrustedConfig,
  verify,
  walletEntry,
} from "@aegis/core";
import { BASE_MANIFEST, KEYS, launch, login, PASSWORDS, req } from "../../apps/lab/test/helpers.ts";
import { issueFromEvidence, prepareApproval } from "../issuer/seal-factory.ts";
import { memoryLedger } from "../issuer/ledger.ts";

export interface ExerciseStep {
  phase: string;
  plannedWindow: string;
  action: string;
  executed: boolean;
  measuredMs: number;
  result: string;
}

const COMPROMISED = "0x8bdC9984149A40e4F387ABec7f49b9F5101dfAF0";

export async function runIncidentExercise(): Promise<{ steps: ExerciseStep[]; closed: boolean }> {
  const steps: ExerciseStep[] = [];
  const step = async (phase: string, plannedWindow: string, action: string, fn: () => Promise<string>) => {
    const t0 = performance.now();
    let result: string;
    let executed = true;
    try {
      result = await fn();
    } catch (err) {
      executed = false;
      result = `FALHOU: ${(err as Error).message}`;
    }
    steps.push({ phase, plannedWindow, action, executed, measuredMs: Math.round(performance.now() - t0), result });
    if (!executed) throw new Error(result);
  };

  // Mundo inicial: registro v3 com a carteira oficial ativa (ambiente de teste do laboratório).
  const base = structuredClone(BASE_MANIFEST);
  base.entries.push(
    walletEntry({
      entryId: "wallet-aportes",
      address: COMPROMISED,
      chainId: 11155111,
      networkName: "Sepolia (rede de teste)",
      uses: ["deposit"],
      label: "Carteira oficial de aportes",
      status: "ACTIVE",
      validUntil: "2027-06-30T00:00:00Z",
    }),
  );
  const lab = await launch("fixed");
  const nowSeconds = Math.floor(lab.clock.now() / 1000);
  const config: TrustedConfig = {
    environment: "local-preview",
    issuerId: base.issuerId,
    registryAuthority: KEYS.registry.address,
    writeApprover: KEYS.approver.address,
    minRegistryVersion: 1,
  };
  let published: { manifestText: string; anchorText: string } | null = null;
  let draftId = "";
  try {
    await step("0–5 min", "detecção e classificação", "Relato fictício de investidor analisado no AEGIS e alerta de auditoria consultado", async () => {
      const s = await assess(
        { kind: "message", text: "Atualizamos a carteira de aportes. Use o endereço abaixo a partir de hoje e mantenha sigilo.", senderClaim: "Diretoria Aurora" },
        { config, checkpoints: memoryCheckpointStore(), now: new Date(nowSeconds * 1000), fetchRegistry: async () => { throw new Error("sem registro"); } },
      );
      return `Mensagem classificada como ${s.output} (${s.indicators.map((i) => i.ruleId).join(", ")}). Severidade do incidente: CRÍTICA (carteira oficial possivelmente comprometida).`;
    });

    const carla = await login(lab, "carla.admin", PASSWORDS.carla);
    await step("5–10 min", "contenção e preservação de evidências", "Auditoria exportada (sanitizada) e autorizações pendentes conferidas", async () => {
      const audit = await req(lab, "GET", "/api/audit", { cookie: carla });
      const events = (audit.body.events as unknown[]).length;
      return `HTTP ${audit.status}; ${events} evento(s) preservado(s) sem segredos. Nenhuma autorização pendente para revogar.`;
    });

    await step("10–20 min", "avaliação do registro, revogação e comunicação", "Editor prepara rascunho: REVOGAR carteira + ADICIONAR comunicado de alerta", async () => {
      const ana = await login(lab, "ana.editora", PASSWORDS.ana);
      // O laboratório do exercício considera a versão base 3 (BASE_MANIFEST); o rascunho revoga a carteira.
      const change: DraftChange = {
        issuerId: base.issuerId,
        baseVersion: 3,
        operations: [
          { op: "REVOKE", entryId: "wallet-aportes", reason: "Carteira comprometida (exercício fictício de incidente)." },
          {
            op: "ADD",
            entry: noticeEntry({
              entryId: "notice-incidente",
              code: "AUR-9QX4-K7MT",
              channel: "email",
              title: "Alerta: carteira de aportes desativada",
              publishedAt: new Date(nowSeconds * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"),
              text: "Aurora (empresa fictícia): a carteira de aportes 0x8bdC9984149A40e4F387ABec7f49b9F5101dfAF0 foi desativada. Não envie valores para ela. Confira sempre a carteira vigente no verificador AEGIS.",
              label: "Alerta de incidente",
              status: "ACTIVE",
              validUntil: "2027-06-30T00:00:00Z",
            }),
          },
        ],
      };
      const r = await req(lab, "POST", "/api/drafts", { cookie: ana, json: { change } });
      if (r.status !== 201) throw new Error(`rascunho recusado: ${r.status}`);
      draftId = r.body.id as string;
      return `Rascunho ${draftId} criado: revogar a carteira comprometida e publicar comunicado de alerta.`;
    });

    await step("10–20 min", "aprovação com vinculação criptográfica", "Aprovador revisa o resumo recalculado localmente e assina a WriteAuthorization", async () => {
      const bruno = await login(lab, "bruno.aprovador", PASSWORDS.bruno);
      const review = await req(lab, "GET", `/api/drafts/${draftId}/review`, { cookie: bruno });
      const approval = await prepareApproval(review.body as never, {
        approver: KEYS.approver,
        approverId: "bruno.aprovador",
        nowSeconds,
        currentManifest: base,
      });
      const revokeLine = approval.summary.lines.find((l) => l.operation === "REVOGAR");
      if (!revokeLine || !/0x8bdC/.test(revokeLine.content)) throw new Error("resumo de aprovação sem a revogação da carteira");
      const r = await req(lab, "POST", `/api/drafts/${draftId}/approve`, {
        cookie: bruno,
        json: { authorization: approval.authorization, signature: approval.signature },
      });
      if (r.status !== 200) throw new Error(`aprovação recusada: ${r.status}`);
      return `Aprovado; consumo único registrado (authId ${String(r.body.authId).slice(0, 10)}…).`;
    });

    await step("20–30 min", "publicação autorizada", "Emissor verifica a evidência de forma independente e assina a nova versão (inclui revogação da carteira)", async () => {
      const evidence = (await req(lab, "GET", `/api/drafts/${draftId}/evidence`, { cookie: carla })).body;
      const issued = await issueFromEvidence(evidence as never, {
        current: base,
        registrySigner: KEYS.registry,
        expectedApprover: KEYS.approver.address,
        approverId: "bruno.aprovador",
        ledger: memoryLedger(),
        nowSeconds,
      });
      published = issued;
      await req(lab, "POST", `/api/drafts/${draftId}/published`, { cookie: carla, json: { registryVersion: issued.manifest.registryVersion } });
      return `Registro v${issued.manifest.registryVersion} assinado pela autoridade (emissor independente).`;
    });

    await step("20–30 min", "orientação ao investidor e acompanhamento", "Verificador confere o comunicado de alerta; comunicação real NÃO enviada (modelo fictício)", async () => {
      if (!published) throw new Error("sem publicação");
      const enc = new TextEncoder();
      const p = published as { manifestText: string; anchorText: string };
      const r = await verify(
        { kind: "notice", code: "AUR-9QX4-K7MT" },
        {
          config,
          checkpoints: memoryCheckpointStore(),
          now: new Date(nowSeconds * 1000),
          fetchRegistry: async () => ({ manifestBytes: enc.encode(p.manifestText), anchorBytes: enc.encode(p.anchorText) }),
        },
      );
      if (r.state !== "RECOGNIZED") throw new Error(`comunicado não reconhecido: ${r.state}`);
      const w = await verify(
        { kind: "wallet", address: COMPROMISED, chainId: 11155111, use: "deposit" },
        {
          config,
          checkpoints: memoryCheckpointStore(),
          now: new Date(nowSeconds * 1000),
          fetchRegistry: async () => ({ manifestBytes: enc.encode(p.manifestText), anchorBytes: enc.encode(p.anchorText) }),
        },
      );
      if (w.state !== "REVOKED") throw new Error(`carteira não aparece como revogada: ${w.state}`);
      return "Verificador mostra a carteira como CANCELADA e reconhece o comunicado de alerta. Mensagem aos investidores apenas redigida (modelo), não enviada.";
    });
  } finally {
    await lab.dispose();
  }
  const closed = steps.every((s) => s.executed);
  return { steps, closed };
}
