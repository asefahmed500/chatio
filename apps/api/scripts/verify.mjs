const base = "http://localhost:3101";
const api = `${base}/api`;
const json = async (res) => ({ status: res.status, body: await res.json().catch(() => null) });
const post = (path, body, token) =>
  fetch(`${api}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  }).then(json);
const get = (path, token) =>
  fetch(`${api}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).then(json);

const login = await post("/auth/login", { email: "asef@example.com", password: "password123" });
console.log("login:", login.status);
const token = login.body.token;

const list = await get("/conversations", token);
const conversation = list.body.items[0];
console.log("conversations:", list.status, list.body.items.length, conversation?.reference);

const stale = await post(`/conversations/${conversation.id}/messages`, {
  body: "This must be rejected", internal: false, expectedVersion: 0,
}, token);
console.log("collision guard:", stale.status, stale.body?.error?.message?.slice(0, 60));

const csat = await post("/csat/request", { conversationId: conversation.id }, token);
const survey = await get(`/csat/${csat.body.token}`);
const submitted = await post(`/csat/${csat.body.token}`, { rating: 5, comment: "Great help" });
console.log("csat:", csat.status, survey.status, submitted.status, submitted.body);

const key = await post("/api-keys", {
  name: "verification", scopes: ["tickets:read", "tickets:write", "messages:write", "analytics:read"],
}, token);
const apiKey = key.body.key;

const inbound = await post("/public/v1/webhooks/inbound", {
  subject: "Re: Urgent: cannot login",
  body: "Still broken after the restart.",
  contactName: "Jane Doe",
  contactEmail: "jane@acme.test",
  messageId: "<msg-2@acme.test>",
  inReplyTo: "<msg-1@acme.test>",
}, apiKey);
console.log("inbound webhook:", inbound.status, "threaded:", inbound.body?.threaded, "reference:", inbound.body?.conversation?.reference);

const threaded = await post("/public/v1/webhooks/inbound", {
  subject: "Re: Urgent: cannot login",
  body: "Following up on the same thread.",
  contactName: "Jane Doe",
  contactEmail: "jane@acme.test",
  messageId: "<msg-3@acme.test>",
  inReplyTo: "<msg-2@acme.test>",
  references: ["<msg-2@acme.test>"],
}, apiKey);
console.log("email-style threading:", threaded.status, "threaded:", threaded.body?.threaded, "reference:", threaded.body?.conversation?.reference);

const mcpInit = await fetch(`${base}/mcp`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    Authorization: `Bearer ${apiKey}`,
  },
  body: JSON.stringify({
    jsonrpc: "2.0", id: 1, method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "verify", version: "1" } },
  }),
});
const mcpText = await mcpInit.text();
console.log("mcp initialize:", mcpInit.status, mcpText.includes("supportinbox") ? "ok" : "unexpected");

const analytics = await get("/analytics/overview", token);
console.log("analytics:", analytics.status, "open:", analytics.body?.totals?.open, "csat responses:", analytics.body?.csat?.responses);
