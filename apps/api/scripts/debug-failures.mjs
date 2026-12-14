const base = "http://localhost:3101/api";
const demo = await fetch(`${base}/auth/demo-credentials`).then((r) => r.json());
const qa = demo.credentials.filter((c) => c.tenantSlug.startsWith("qa-")).at(-1);
const slug = qa.tenantSlug;
const email = `owner@${slug}.test`;
const call = async (path, options = {}) => {
  const res = await fetch(`${base}${path}`, { ...options, headers: { "Content-Type": "application/json", ...(options.headers ?? {}) } });
  console.log(path, res.status, (await res.text()).slice(0, 500));
};
const login = await fetch(`${base}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "password123" }) }).then((r) => r.json());
console.log("login:", login.user?.tenantSlug, login.user?.role);
const auth = { Authorization: `Bearer ${login.token}` };

await call("/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken: login.refreshToken }) });
await call("/tenant/email", { headers: auth });
const convs = await fetch(`${base}/conversations`, { headers: auth }).then((r) => r.json());
const t = convs.items[0];
console.log("conversation:", t?.reference, "version", t?.version, "status", t?.status, "assignee", t?.assignee?.name);
if (t) {
  await call(`/conversations/${t.id}/assign-me`, { method: "POST", headers: auth });
  await call(`/conversations/${t.id}/messages`, { method: "POST", headers: auth, body: JSON.stringify({ body: "Fresh reply", internal: false, expectedVersion: t.version }) });
  await call(`/conversations/${t.id}/messages`, { headers: auth });
  await call(`/conversations/${t.id}/resolve`, { method: "POST", headers: auth });
}
await call("/analytics/overview", { headers: auth });
const contacts = await fetch(`${base}/catalog/contacts?search=QA`, { headers: auth }).then((r) => r.json());
console.log("contacts:", contacts.map((c) => c.email));
await call("/portal/link", { method: "POST", body: JSON.stringify({ email: "qa-customer@acme.test" }) });
