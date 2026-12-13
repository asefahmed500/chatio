const base = "http://localhost:3101/api";
const post = (path, body, token) => fetch(`${base}${path}`, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body),
}).then((r) => r.json());

const suffix = Date.now().toString().slice(-6);
const other = await post("/auth/register", {
  name: "Other Owner", email: `other${suffix}@example.com`, password: "password123",
  tenantName: "Other Corp", slug: `other-${suffix}`,
});
const conversations = await fetch(`${base}/conversations`, {
  headers: { Authorization: `Bearer ${other.token}` },
}).then((r) => r.json());
const owner = await post("/auth/login", { email: "asef@example.com", password: "password123" });
const mine = await fetch(`${base}/conversations`, {
  headers: { Authorization: `Bearer ${owner.token}` },
}).then((r) => r.json());
const victimId = mine.items?.[0]?.id;
const stolen = victimId
  ? await fetch(`${base}/conversations/${victimId}`, {
      headers: { Authorization: `Bearer ${other.token}` },
    }).then((r) => r.status)
  : "no victim";
console.log("second tenant conversations:", conversations.items?.length);
console.log("cross-tenant read of another tenant's real ticket:", stolen);
