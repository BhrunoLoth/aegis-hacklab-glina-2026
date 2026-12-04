// Painel do laboratório: todo conteúdo dinâmico entra via textContent (nunca como HTML).
const $ = (id) => document.getElementById(id);

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function li(text, onClick) {
  const el = document.createElement("li");
  if (onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "link";
    b.textContent = text;
    b.addEventListener("click", onClick);
    el.append(b);
  } else {
    el.textContent = text;
  }
  return el;
}

async function showReview(id) {
  const { status, data } = await api("GET", `/api/drafts/${encodeURIComponent(id)}/review`);
  if (status !== 200) return;
  const s = data.summary;
  $("r-purpose").textContent = s.purpose;
  $("r-version").textContent = `${s.issuerId}: versão ${s.fromVersion} → ${s.toVersion}`;
  $("r-digest").textContent = s.digest;
  const body = $("r-lines");
  body.replaceChildren(
    ...s.lines.map((l) => {
      const tr = document.createElement("tr");
      for (const v of [l.operation, l.content, l.channel, l.consequence]) {
        const td = document.createElement("td");
        td.textContent = v;
        tr.append(td);
      }
      return tr;
    }),
  );
  $("review").hidden = false;
}

async function refresh() {
  const me = await api("GET", "/api/me");
  if (me.status !== 200) {
    $("app-section").hidden = true;
    $("login-section").hidden = false;
    return;
  }
  $("who").textContent = `${me.data.username} (${me.data.role})`;
  $("login-section").hidden = true;
  $("app-section").hidden = false;
  const drafts = await api("GET", "/api/drafts");
  $("drafts").replaceChildren(
    ...(drafts.status === 200
      ? drafts.data.drafts.map((d) => li(`${d.id} — ${d.status} — editor: ${d.editor_id}`, () => showReview(d.id)))
      : [li("Sem acesso aos rascunhos neste papel.")]),
  );
  const docs = await api("GET", "/api/documents");
  $("docs").replaceChildren(
    ...(docs.status === 200 ? docs.data.documents.map((d) => li(`#${d.id} ${d.title}`)) : [li("—")]),
  );
}

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const r = await api("POST", "/api/login", { username: $("username").value, password: $("password").value });
  $("password").value = "";
  $("login-status").textContent = r.status === 200 ? "" : (r.data.erro ?? "Falha no login.");
  await refresh();
});
$("logout").addEventListener("click", async () => {
  await api("POST", "/api/logout");
  await refresh();
});
refresh();
