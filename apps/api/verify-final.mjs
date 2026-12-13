const base = "http://localhost:3101";
const api = `${base}/api`;
const call = async (path, options = {}) => {
  const res = await fetch(`${api}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

const login = await call("/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "asef@example.com", password: "password123" }),
});
const token = login.body.token;
const auth = { Authorization: `Bearer ${token}` };
console.log("login:", login.status, "(JSON body parsing still works)");

const billing = await call("/billing/subscription", { headers: auth });
console.log("billing:", billing.status, "plan:", billing.body?.plan, "configured:", billing.body?.configured);

const checkout = await call("/billing/checkout", { method: "POST", headers: auth });
console.log("checkout without keys:", checkout.status, checkout.body?.error?.message);

const emailBefore = await call("/tenant/email", { headers: auth });
console.log("email settings GET:", emailBefore.status);

const configured = await call("/tenant/email", {
  method: "PATCH",
  headers: auth,
  body: JSON.stringify({
    address: "support@acme.test",
    smtp: { host: "smtp.acme.test", port: 587, user: "support@acme.test", pass: "secret123" },
    imap: { host: "imap.acme.test", port: 993, user: "support@acme.test", pass: "secret456" },
    csatDelayHours: 1,
  }),
});
console.log("email config PATCH:", configured.status, "masked:", configured.body?.smtp?.pass, configured.body?.imap?.pass);

const preserved = await call("/tenant/email", {
  method: "PATCH",
  headers: auth,
  body: JSON.stringify({ smtp: { pass: "••••••••" }, imap: { pass: "current" } }),
});
const after = await call("/tenant/email", { headers: auth });
console.log("secret preserved:", preserved.status, after.body?.smtp?.pass, after.body?.imap?.pass, "delay:", after.body?.csatDelayHours);

const conversations = await call("/conversations", { headers: auth });
console.log("inbox:", conversations.status, conversations.body?.items?.length, "tickets");

const key = await call("/api-keys", {
  method: "POST",
  headers: auth,
  body: JSON.stringify({ name: "final check", scopes: ["tickets:read", "analytics:read"] }),
});
const mcp = await fetch(`${base}/mcp`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    Authorization: `Bearer ${key.body.key}`,
  },
  body: JSON.stringify({
    jsonrpc: "2.0", id: 1, method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "final", version: "1" } },
  }),
});
const mcpText = await mcp.text();
console.log("MCP:", mcp.status, mcpText.includes("supportinbox") ? "ok" : "unexpected");

const tools = await fetch(`${base}/mcp`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    Authorization: `Bearer ${key.body.key}`,
  },
  body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
});
const toolsText = await tools.text();
console.log("MCP scope filter: read-only key sees create_conversation?", toolsText.includes("create_conversation"));
