import { test, expect } from "../helpers/base"
import { API, register, authHeaders } from "../helpers/api"
import { recordCount } from "../helpers/db"

test("cross-tenant IDOR is blocked by RLS", async ({ request, session }) => {
  const other = await register(request, `idor${Date.now().toString().slice(-6)}`)
  const created = await request.post(`${API}/conversations`, {
    headers: authHeaders(other.token),
    data: { subject: "Tenant B secret ticket", body: "Private", contactName: "Tenant B" },
  })
  const conversation = await created.json()

  const stolen = await request.get(`${API}/conversations/${conversation.id}`, {
    headers: authHeaders(session.token),
  })
  expect(stolen.status()).toBe(404)
  expect(recordCount("Conversation", `"id" = '${conversation.id}'`)).toBe(1)
})

test("role escalation via API is rejected", async ({ request, session }) => {
  const response = await request.patch(`${API}/tenant/members/${session.user.id}`, {
    headers: authHeaders(session.token),
    data: { role: "OWNER" },
  })
  expect(response.status()).toBe(403)
})

test("malicious input is stored literally, not executed", async ({ authedPage, request, session }) => {
  const payload = "<script>window.__xss=1</script>"
  const created = await request.post(`${API}/conversations`, {
    headers: authHeaders(session.token),
    data: { subject: "XSS check", body: payload, contactName: "Security Tester" },
  })
  const conversation = await created.json()
  await authedPage.goto(`/app/inbox?c=${conversation.id}`)
  await expect(authedPage.getByText(payload)).toBeVisible()
  expect(await authedPage.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
})

test("SQL-injection-like search input is handled safely", async ({ request, session }) => {
  const response = await request.get(`${API}/conversations?search=${encodeURIComponent("' OR 1=1 --")}`, {
    headers: authHeaders(session.token),
  })
  expect(response.status()).toBe(200)
  expect(Array.isArray((await response.json()).items)).toBe(true)
})

test("invalid payloads return 400", async ({ request, session }) => {
  const response = await request.post(`${API}/conversations`, {
    headers: authHeaders(session.token),
    data: { subject: "", body: "", contactName: "" },
  })
  expect(response.status()).toBe(400)
})
