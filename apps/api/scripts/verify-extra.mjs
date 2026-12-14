import http from "node:http";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const base = "http://localhost:3101";
const api = `${base}/api`;
const secret = readFileSync(new URL("./.env", import.meta.url), "utf8").match(/JWT_SECRET=(.+)/)[1].trim();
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

const root = await fetch(`${base}/api`).then((r) => r.json());
console.log("API root:", root.service, "mcp:", root.endpoints.mcp);

// --- Webhook delivery with HMAC signature ---
const received = [];
const receiver = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    received.push({ event: req.headers["x-chatio-event"], signature: req.headers["x-chatio-signature"], body });
    res.writeHead(200); res.end("ok");
  });
});
await new Promise((resolve) => receiver.listen(3999, resolve));

const webhook = await call("/webhooks", {
  method: "POST",
  headers: auth,
  body: JSON.stringify({
    url: "http://localhost:3999/hook",
    events: ["conversation.created", "message.created"],
  }),
});
console.log("webhook created:", webhook.status, "secret:", webhook.body?.secret?.slice(0, 10));

const created = await call("/conversations", {
  method: "POST",
  headers: auth,
  body: JSON.stringify({
    subject: "Webhook verification ticket",
    body: "Please deliver this event.",
    contactName: "Hook Tester",
    contactEmail: "hook@acme.test",
  }),
});
await new Promise((r) => setTimeout(r, 12_000));
const valid = received.find((r) => r.event === "conversation.created");
const expected = valid ? `sha256=${createHmac("sha256", webhook.body.secret).update(valid.body).digest("hex")}` : "";
console.log("webhook delivered:", Boolean(valid), "signature valid:", valid?.signature === expected);
console.log("webhook events received:", received.map((r) => r.event).join(", "));
await call(`/webhooks/${webhook.body.id}`, { method: "DELETE", headers: auth });
receiver.close();

// --- Automatic assignment ---
await call("/tenant", {
  method: "PATCH",
  headers: auth,
  body: JSON.stringify({ settings: { assignment: { mode: "round_robin" } } }),
});
const assigned = await call("/conversations", {
  method: "POST",
  headers: auth,
  body: JSON.stringify({
    subject: "Auto assigned ticket", body: "Who owns this?", contactName: "Assign Tester",
  }),
});
console.log("auto assignment:", assigned.status, "assignee:", assigned.body?.assignee?.name ?? "none");

// --- Customer portal ---
const contact = (await call("/catalog/contacts?search=hook", { headers: auth })).body[0];
const tenantId = login.body.user.tenantId;
const payload = `${tenantId}:${contact.id}`;
const portalToken = `${Buffer.from(payload).toString("base64url")}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
const overview = await call(`/portal/${portalToken}`);
console.log("portal overview:", overview.status, "tickets:", overview.body?.conversations?.length);
if (overview.body?.conversations?.[0]) {
  const reply = await call(`/portal/${portalToken}/conversations/${overview.body.conversations[0].id}/messages`, {
    method: "POST",
    body: JSON.stringify({ body: "Portal reply works" }),
  });
  console.log("portal reply:", reply.status);
}

// --- MCP identity ---
const mcpKey = await call("/api-keys", {
  method: "POST",
  headers: auth,
  body: JSON.stringify({ name: "verify-extra", scopes: ["tickets:read"] }),
});
const mcp = await fetch(`${base}/mcp`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${mcpKey.body.key}` },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "verify", version: "1" } } }),
});
console.log("MCP server:", (await mcp.text()).includes('"name":"chatio"') ? "chatio" : "unexpected");
