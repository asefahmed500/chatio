const base = "http://localhost:3101";

const login = await fetch(`${base}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "asef@example.com", password: "password123" }),
}).then((r) => r.json());

const key = await fetch(`${base}/api/api-keys`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${login.token}` },
  body: JSON.stringify({
    name: "MCP smoke test",
    scopes: ["tickets:read", "tickets:write", "messages:write", "analytics:read"],
  }),
}).then((r) => r.json());

console.log("KEY PREFIX:", key.key?.slice(0, 16));

const headers = {
  Authorization: `Bearer ${key.key}`,
  "Content-Type": "application/json",
  Accept: "application/json, text/event-stream",
};

async function call(body) {
  const res = await fetch(`${base}/mcp`, { method: "POST", headers, body: JSON.stringify(body) });
  const text = await res.text();
  console.log(`-> ${res.status} ${res.headers.get("content-type")}`);
  console.log(text.slice(0, 1500));
}

await call({
  jsonrpc: "2.0", id: 1, method: "initialize",
  params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "smoke-test", version: "1.0.0" } },
});
await call({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
