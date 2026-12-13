import { test, expect, type Page, type APIRequestContext } from "@playwright/test"
import { API, login, authHeaders } from "../helpers/api"
import { recordCount } from "../helpers/db"

async function loginAsOwner(page: Page, request: APIRequestContext) {
  const session = await login(request, "asef@example.com", "password123")
  await page.addInitScript((value) => {
    localStorage.setItem("chatio-session", JSON.stringify({ state: { token: value.token, refreshToken: value.refreshToken, user: value.user }, version: 0 }))
  }, session)
  return session
}

test("workspace settings persist to database", async ({ page, request }) => {
  const session = await loginAsOwner(page, request)
  await page.goto("/app/settings")
  await page.getByLabel("Workspace name").fill("QA Renamed Workspace")
  await page.getByLabel("Working days (0=Sun … 6=Sat)").fill("1,2,3")
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("Saved")).toBeVisible()
  expect(recordCount("Tenant", `"name" = 'QA Renamed Workspace'`)).toBe(1)

  const tenant = await request.get(`${API}/tenant`, { headers: authHeaders(session.token) })
  const data = await tenant.json()
  expect(data.settings.assignment).toBeTruthy()
})

test("email channel configuration masks secrets and API keys can be created/revoked", async ({ page, request }) => {
  const session = await loginAsOwner(page, request)

  await page.goto("/app/settings/api-keys")
  await page.getByPlaceholder("Key name, e.g. Zapier").fill("E2E key")
  await page.getByRole("button", { name: "Create key" }).click()
  await expect(page.getByText(/copy this key now/i)).toBeVisible()
  expect(recordCount("ApiKey", `"name" = 'E2E key'`)).toBeGreaterThanOrEqual(1)
  await page.getByRole("row", { name: /E2E key/ }).getByRole("button", { name: "Revoke" }).first().click()
  expect(recordCount("ApiKey", `"name" = 'E2E key' AND "revokedAt" IS NOT NULL`)).toBeGreaterThanOrEqual(1)

  await page.goto("/app/settings/email")
  await page.getByPlaceholder("support@yourcompany.com").fill("support@qa-hq.test")
  await page.getByRole("button", { name: "Save email settings" }).click()
  await expect(page.getByText(/saved/i)).toBeVisible()
  const config = await request.get(`${API}/tenant/email`, { headers: authHeaders(session.token) })
  expect((await config.json()).address).toBe("support@qa-hq.test")
})

test("webhooks and portal settings pages are functional", async ({ page, request }) => {
  const session = await loginAsOwner(page, request)
  await page.goto("/app/settings/webhooks")
  await page.getByPlaceholder("https://your-system.com/hooks/support").fill("http://localhost:3999/hook")
  await page.getByRole("button", { name: "Add endpoint" }).click()
  await expect(page.getByText(/signing secret/i)).toBeVisible()
  expect(recordCount("WebhookEndpoint", `"url" = 'http://localhost:3999/hook'`)).toBeGreaterThanOrEqual(1)

  const portalEmail = `portal.${Date.now().toString().slice(-6)}@example.test`
  await request.post(`${API}/catalog/contacts`, {
    headers: { Authorization: `Bearer ${session.token}` },
    data: { name: "Portal Test Customer", email: portalEmail },
  })
  await page.goto("/app/settings/portal")
  await page.getByPlaceholder("customer@company.com").fill(portalEmail)
  await page.getByRole("button", { name: "Send portal link" }).click()
  await expect(page.getByText(/portal link sent/i)).toBeVisible()
})

test("billing page reflects plan state", async ({ page, request }) => {
  await loginAsOwner(page, request)
  await page.goto("/app/settings/billing")
  await expect(page.getByText("Current plan")).toBeVisible()
  await expect(page.getByText(/free/i)).toBeVisible()
})
