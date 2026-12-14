import http from "node:http";
import { createHmac } from "node:crypto";

const base = "http://localhost:3101";
const api = `${base}/api`;
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};
const call = async (path, options = {}) => {
  const res = await fetch(`${api}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body, res };
};

const suffix = Date.now().toString().slice(-7);
const slug = `qa-${suffix}`;
const email = `owner@${slug}.test`;

// ---------- AUTH ----------
const reg = await call("/auth/register", {
  method: "POST",
  body: JSON.stringify({ name: "QA Owner", email, password: "password123", tenantName: "QA Corp", slug }),
});
check("register", reg.status === 201, `status ${reg.status}`);
const token = reg.body?.token;
const auth = { Authorization: `Bearer ${token}` };
const me = await call("/auth/me", { headers: auth });
check("auth/me", me.status === 200 && me.body?.tenantSlug === slug);
const refreshed = await call("/auth/refresh", {
  method: "POST",
  body: JSON.stringify({ refreshToken: reg.body?.refreshToken }),
});
check("auth/refresh", refreshed.status === 201 && Boolean(refreshed.body?.token));
const demo = await call("/auth/demo-credentials");
check("demo credentials", demo.status === 200 && demo.body.credentials.some((c) => c.tenantSlug === slug));
const invite = await call("/tenant/invitations", {
  method: "POST",
  headers: auth,
  body: JSON.stringify({ email: `agent2@${slug}.test`, role: "AGENT" }),
});
const invited = await call(`/invitations/${invite.body?.inviteUrl?.split("/").pop()}/accept`, {
  method: "POST",
  body: JSON.stringify({ name: "Invited Agent", password: "password123" }),
});
check("invite + accept", invited.status === 201 && invited.body?.user?.role === "AGENT");

// ---------- TENANT ----------
const tenant = await call("/tenant", { headers: auth });
check("tenant get", tenant.status === 200);
const tenantPatch = await call("/tenant", {
  method: "PATCH",
  headers: auth,
  body: JSON.stringify({
    timezone: "UTC",
    businessHours: { days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00", holidays: ["2026-12-25"] },
    settings: { assignment: { mode: "round_robin" } },
  }),
});
check("tenant patch (settings merge)", tenantPatch.status === 200 && tenantPatch.body?.settings?.assignment?.mode === "round_robin");
const members = await call("/tenant/members", { headers: auth });
check("tenant members", members.status === 200 && members.body.length >= 4, `members: ${members.body?.length}`);
const team = await call("/tenant/teams", { method: "POST", headers: auth, body: JSON.stringify({ name: "Support" }) });
check("create team", team.status === 201);
const teams = await call("/tenant/teams", { headers: auth });
check("list teams", teams.status === 200 && teams.body.some((t) => t.name === "Support"));
const notifications = await call("/tenant/notifications", { headers: auth });
check("notifications", notifications.status === 200 && Array.isArray(notifications.body));
const audit = await call("/tenant/audit", { headers: auth });
check("audit log", audit.status === 200 && audit.body.some((a) => a.action === "tenant.created"));
const emailCfg = await call("/tenant/email", {
  method: "PATCH",
  headers: auth,
  body: JSON.stringify({
    address: `support@${slug}.test`,
    smtp: { host: "smtp.example.test", port: 587, user: "u", pass: "secret" },
    imap: { host: "imap.example.test", port: 993, user: "u", pass: "secret" },
    csatDelayHours: 0,
  }),
});
check("email config", emailCfg.status === 200 && emailCfg.body?.smtp?.pass === "••••••••");
const emailRead = await call("/tenant/email", { headers: auth });
check("email config masked", emailRead.body?.imap?.pass === "••••••••");

// ---------- CATALOG ----------
for (const kind of ["contacts", "tags", "macros", "articles"]) {
  const payload =
    kind === "contacts" ? { name: "QA Contact", email: "qa@acme.test" }
    : kind === "tags" ? { name: "qa-tag", color: "#123456" }
    : kind === "macros" ? { name: "QA greeting", body: "Hello {{customer.name}} from {{ticket.id}}" }
    : { title: "QA Article", slug: `qa-article-${suffix}`, body: "How to test", status: "DRAFT" };
  const created = await call(`/catalog/${kind}`, { method: "POST", headers: auth, body: JSON.stringify(payload) });
  const listed = await call(`/catalog/${kind}`, { headers: auth });
  const got = created.body?.id ? await call(`/catalog/${kind}/${created.body.id}`, { headers: auth }) : { status: 0 };
  const patched = created.body?.id ? await call(`/catalog/${kind}/${created.body.id}`, { method: "PATCH", headers: auth, body: JSON.stringify(kind === "articles" ? { status: "PUBLISHED" } : { name: "QA updated" }) }) : { status: 0 };
  check(`catalog ${kind} CRUD`, created.status === 201 && listed.status === 200 && got.status === 200 && patched.status === 200);
  if (created.body?.id) await call(`/catalog/${kind}/${created.body.id}`, { method: "DELETE", headers: auth });
}

// ---------- CONVERSATIONS ----------
const makeTicket = async (subject, extra = {}) =>
  call("/conversations", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({ subject, body: "Test request", contactName: "QA Customer", contactEmail: "qa-customer@acme.test", ...extra }),
  });
const t1 = await makeTicket("QA ticket one", { priority: "HIGH" });
const t2 = await makeTicket("QA ticket two");
check("create conversation + rules + auto-assign", t1.status === 201 && Boolean(t1.body?.reference) && Boolean(t1.body?.assigneeId), `ref ${t1.body?.reference}`);
check("create second conversation", t2.status === 201);
const listedConv = await call("/conversations?status=OPEN&limit=5", { headers: auth });
check("list conversations filters", listedConv.status === 200 && listedConv.body.items.length >= 2);
const searched = await call("/conversations?search=QA%20ticket%20one", { headers: auth });
check("conversation search", searched.status === 200 && searched.body.items.some((c) => c.id === t1.body.id));
const gotConv = await call(`/conversations/${t1.body.id}`, { headers: auth });
check("get conversation", gotConv.status === 200);
const version = gotConv.body.version;
const updated = await call(`/conversations/${t1.body.id}`, {
  method: "PATCH", headers: auth,
  body: JSON.stringify({ priority: "URGENT", status: "PENDING" }),
});
check("update conversation", updated.status === 200 && updated.body.priority === "URGENT");
const paused = await call(`/conversations/${t1.body.id}`, { headers: auth });
check("SLA pause metadata", Boolean(paused.body?.metadata?.slaPausedAt), JSON.stringify(paused.body?.metadata ?? {}));
await call(`/conversations/${t1.body.id}`, { method: "PATCH", headers: auth, body: JSON.stringify({ status: "OPEN" }) });
const resumed = await call(`/conversations/${t1.body.id}`, { headers: auth });
check("SLA pause settled", Number(resumed.body?.metadata?.slaPausedTotalMs ?? 0) >= 0 && !resumed.body?.metadata?.slaPausedAt);
const assignMe = await call(`/conversations/${t2.body.id}/assign-me`, { method: "POST", headers: auth });
check("assign to me", assignMe.status === 201 && Boolean(assignMe.body?.assigneeId));
const msg = await call(`/conversations/${t1.body.id}/messages`, {
  method: "POST", headers: auth, body: JSON.stringify({ body: "Agent reply", internal: false, expectedVersion: resumed.body.version }),
});
check("send reply", msg.status === 201 && msg.body?.authorType === "AGENT");
const note = await call(`/conversations/${t1.body.id}/messages`, {
  method: "POST", headers: auth, body: JSON.stringify({ body: "Internal only", internal: true }),
});
check("internal note", note.status === 201 && note.body?.isInternal === true);
const stale = await call(`/conversations/${t1.body.id}/messages`, {
  method: "POST", headers: auth, body: JSON.stringify({ body: "Stale", internal: false, expectedVersion: 0 }),
});
check("collision detection", stale.status === 409);
const msgs = await call(`/conversations/${t1.body.id}/messages`, { headers: auth });
check("list messages", msgs.status === 200 && msgs.body.items.length >= 3, `count ${msgs.body?.items?.length}`);
await call(`/conversations/${t1.body.id}/draft`, { method: "PUT", headers: auth, body: JSON.stringify({ body: "Draft content" }) });
const draft = await call(`/conversations/${t1.body.id}/draft`, { headers: auth });
check("draft save/load", draft.status === 200 && draft.body?.body === "Draft content");
const merged = await call("/conversations/merge", {
  method: "POST", headers: auth, body: JSON.stringify({ primaryId: t1.body.id, duplicateIds: [t2.body.id] }),
});
check("merge conversations", merged.status === 201 && merged.body?.id === t1.body.id);
const bulk = await call("/conversations/bulk", {
  method: "POST", headers: auth, body: JSON.stringify({ ids: [t1.body.id], changes: { priority: "LOW" } }),
});
check("bulk update", bulk.status === 201 && bulk.body === 1);
const resolved = await call(`/conversations/${t1.body.id}/resolve`, { method: "POST", headers: auth });
check("resolve", resolved.status === 201 && Boolean(resolved.body?.resolvedAt));

// ---------- ANALYTICS / CSAT ----------
const analytics = await call("/analytics/overview?days=7", { headers: auth });
check("analytics", analytics.status === 200 && typeof analytics.body?.frtMedianMinutes === "number");
const csat = await call("/csat/request", { method: "POST", headers: auth, body: JSON.stringify({ conversationId: t1.body.id }) });
const survey = await call(`/csat/${csat.body?.token}`);
const submitted = await call(`/csat/${csat.body?.token}`, { method: "POST", body: JSON.stringify({ rating: 5, comment: "Great" }) });
const duplicate = await call(`/csat/${csat.body?.token}`, { method: "POST", body: JSON.stringify({ rating: 4 }) });
check("CSAT flow", csat.status === 201 && survey.status === 200 && submitted.status === 201 && duplicate.status === 400);

// ---------- WEBHOOKS OUTBOUND ----------
const received = [];
const receiver = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => { received.push({ event: req.headers["x-chatio-event"], sig: req.headers["x-chatio-signature"], body }); res.writeHead(200); res.end("ok"); });
});
await new Promise((r) => receiver.listen(3998, r));
const hook = await call("/webhooks", {
  method: "POST", headers: auth,
  body: JSON.stringify({ url: "http://localhost:3998/hook", events: ["conversation.created", "csat.received"] }),
});
const hookTicket = await makeTicket("Webhook QA ticket");
await new Promise((r) => setTimeout(r, 12_000));
const delivered = received.find((r) => r.event === "conversation.created");
const expectedSig = delivered ? `sha256=${createHmac("sha256", hook.body.secret).update(delivered.body).digest("hex")}` : "";
check("outbound webhook + HMAC", hook.status === 201 && Boolean(delivered) && delivered.sig === expectedSig);
const hookList = await call("/webhooks", { headers: auth });
check("webhook list", hookList.status === 200 && hookList.body.some((h) => h.id === hook.body.id));
await call(`/webhooks/${hook.body.id}`, { method: "DELETE", headers: auth });
receiver.close();

// ---------- API KEYS / PUBLIC API / MCP ----------
const key = await call("/api-keys", {
  method: "POST", headers: auth,
  body: JSON.stringify({ name: "QA key", scopes: ["tickets:read", "tickets:write", "messages:write", "analytics:read"] }),
});
const keyHeaders = { Authorization: `Bearer ${key.body?.key}` };
check("api key create", key.status === 201 && key.body?.key?.startsWith("si_"));
const pub = await call("/public/v1/conversations", {
  method: "POST", headers: keyHeaders,
  body: JSON.stringify({ subject: "Public API ticket", body: "From external system", contactName: "API User", contactEmail: "api@acme.test", externalId: `qa-${suffix}` }),
});
check("public REST create", pub.status === 201 && Boolean(pub.body?.reference));
const pubGet = await call(`/public/v1/conversations/${pub.body?.id}`, { headers: keyHeaders });
const pubReply = await call(`/public/v1/conversations/${pub.body?.id}/messages`, {
  method: "POST", headers: keyHeaders, body: JSON.stringify({ body: "External reply" }),
});
check("public REST get + reply", pubGet.status === 200 && pubReply.status === 201);
const inbound = await call("/public/v1/webhooks/inbound", {
  method: "POST", headers: keyHeaders,
  body: JSON.stringify({ subject: `Re: #${pub.body?.reference} Public API ticket`, body: "Threaded reply", contactName: "API User", contactEmail: "api@acme.test", messageId: `<qa-${suffix}-1@test>`, inReplyTo: `<qa-${suffix}-0@test>` }),
});
const inboundDup = await call("/public/v1/webhooks/inbound", {
  method: "POST", headers: keyHeaders,
  body: JSON.stringify({ subject: `Re: #${pub.body?.reference} Public API ticket`, body: "Threaded reply", contactName: "API User", contactEmail: "api@acme.test", messageId: `<qa-${suffix}-1@test>` }),
});
check("inbound threading + dedupe", inbound.status === 201 && inbound.body?.threaded === true && inboundDup.body?.duplicate === true);

const mcpCall = async (method, params = {}, headers = keyHeaders) => {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return { status: res.status, text: await res.text() };
};
const mcpInit = await mcpCall("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "qa", version: "1" } });
const mcpTools = await mcpCall("tools/list");
check("MCP init + tools", mcpInit.status === 200 && mcpTools.text.includes("create_conversation") && mcpTools.text.includes("get_analytics"));
const mcpCreate = await mcpCall("tools/call", { name: "create_conversation", arguments: { subject: "MCP ticket", body: "From agent", contactName: "MCP User" } });
check("MCP tool call", mcpCreate.status === 200 && mcpCreate.text.includes("MCP ticket"));
const readKey = await call("/api-keys", { method: "POST", headers: auth, body: JSON.stringify({ name: "QA read key", scopes: ["tickets:read"] }) });
const mcpDenied = await mcpCall("tools/list", {}, { Authorization: `Bearer ${readKey.body.key}` });
check("MCP scope filtering", !mcpDenied.text.includes("create_conversation"));
const mcpBadOrigin = await fetch(`${base}/mcp`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${key.body.key}`, Origin: "http://evil.test" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "qa", version: "1" } } }),
});
check("MCP origin guard", mcpBadOrigin.status === 403);
await call(`/api-keys/${key.body.id}`, { method: "DELETE", headers: auth });

// ---------- PORTAL ----------
const portalLink = await call("/portal/link", { method: "POST", body: JSON.stringify({ email: "qa-customer@acme.test" }) });
check("portal link request", portalLink.status === 201 && portalLink.body?.matches >= 1);
const contact = (await call("/catalog/contacts?search=QA%20Customer", { headers: auth })).body[0];
const payload = `${reg.body.user.tenantId}:${contact.id}`;
const sign = (p) => createHmac("sha256", "local-dev-access-secret-change-in-production-9f2a1c").update(p).digest("base64url");
const portalToken = `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
const portalOverview = await call(`/portal/${portalToken}`);
check("portal overview", portalOverview.status === 200 && portalOverview.body.conversations.length >= 1);
const pc = portalOverview.body.conversations[0];
const portalThread = await call(`/portal/${portalToken}/conversations/${pc.id}`);
const portalReply = await call(`/portal/${portalToken}/conversations/${pc.id}/messages`, { method: "POST", body: JSON.stringify({ body: "Portal reply" }) });
const portalCreate = await call(`/portal/${portalToken}/conversations`, { method: "POST", body: JSON.stringify({ subject: "Portal ticket", body: "Created by customer" }) });
check("portal thread/reply/create", portalThread.status === 200 && portalReply.status === 201 && portalCreate.status === 201);

// ---------- BILLING ----------
const billing = await call("/billing/subscription", { headers: auth });
check("billing subscription", billing.status === 200 && billing.body?.plan === "free");
const checkout = await call("/billing/checkout", { method: "POST", headers: auth });
check("billing checkout (no keys → 503)", checkout.status === 503);

// ---------- REALTIME ----------
const { io } = await import("socket.io-client");
const socket = io(base, { auth: { token }, transports: ["websocket"] });
const socketEvents = [];
await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error("socket timeout")), 8000);
  socket.on("connect", () => { clearTimeout(timeout); resolve(); });
  socket.on("connect_error", (e) => { clearTimeout(timeout); reject(e); });
});
socket.on("conversation:new", (c) => socketEvents.push(c.reference));
await makeTicket("Realtime QA ticket");
await new Promise((r) => setTimeout(r, 1500));
check("socket realtime conversation:new", socketEvents.length > 0, socketEvents.join(","));
socket.disconnect();

// ---------- PAGES ----------
for (const path of ["/login", "/register", "/app/inbox", "/app/settings/webhooks"]) {
  const res = await fetch(`http://localhost:3200${path}`);
  check(`page ${path}`, res.status === 200, `status ${res.status}`);
}

const failed = results.filter((r) => !r.ok);
console.log(`\nTOTAL: ${results.length}  PASSED: ${results.length - failed.length}  FAILED: ${failed.length}`);
if (failed.length) process.exit(1);
