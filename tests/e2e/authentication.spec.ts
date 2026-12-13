import { test, expect } from "../helpers/base"
import { API } from "../helpers/api"
import { tenantCount, recordCount } from "../helpers/db"

test.describe("Authentication & authorization", () => {
  test("landing page renders product, pill nav and demo", async ({ page, consoleErrors }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { name: /support that feels human/i })).toBeVisible()
    await expect(page.getByRole("link", { name: "Demo" }).first()).toBeVisible()
    await expect(page.getByRole("link", { name: "Features" }).first()).toBeVisible()
    await expect(page.getByRole("link", { name: "Integrations" }).first()).toBeVisible()
    await expect(page.getByRole("button", { name: /see the demo/i })).toBeVisible()
    await expect(page.getByText(/case stud|techventure|growthgoods/i)).toHaveCount(0)
    expect(consoleErrors.filter((e) => !e.includes("favicon"))).toEqual([])
  })

  test("registration creates tenant in database and enters inbox", async ({ page, request }) => {
    const suffix = `reg${Date.now().toString().slice(-7)}`
    await page.goto("/register")
    await page.getByLabel("Your name").fill("QA Owner")
    await page.getByLabel("Work email").fill(`qa.${suffix}@example.test`)
    await page.getByLabel("Company name").fill("QA Workspace")
    await page.getByLabel("Workspace URL").fill(suffix)
    await page.getByLabel("Password", { exact: true }).fill("password123")
    await page.getByRole("button", { name: "Create workspace" }).click()
    await expect(page).toHaveURL(/\/app\/inbox/, { timeout: 15_000 })
    expect(tenantCount(suffix)).toBe(1)
    expect(recordCount("User", `"email" = 'qa.${suffix}@example.test'`)).toBe(1)
  })

  test("invalid credentials are rejected and empty fields validated", async ({ page }) => {
    await page.goto("/login")
    await page.getByLabel("Work email").fill("agent@acme.demo")
    await page.getByLabel("Password", { exact: true }).fill("wrong-password")
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page.getByText(/invalid email or password/i)).toBeVisible()

    await page.goto("/login")
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page.locator("input:invalid").first()).toBeVisible()
  })

  test("demo credential dropdown fills and logs in", async ({ page }) => {
    await page.goto("/login")
    const dropdown = page.getByLabel(/demo accounts/i)
    await expect(dropdown).toBeVisible()
    await dropdown.selectOption("agent@acme.demo")
    await expect(page.getByLabel("Work email")).toHaveValue("agent@acme.demo")
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("Agent@12345")
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page).toHaveURL(/\/app\/inbox/)
  })

  test("session persists after reload and logout clears it", async ({ authedPage }) => {
    await authedPage.reload()
    await expect(authedPage).toHaveURL(/\/app\/inbox/)
    await authedPage.locator("aside").getByRole("button", { name: "Sign out" }).click()
    await expect(authedPage).toHaveURL(/\/login/)
  })

  test("protected route redirects without a token", async ({ page }) => {
    await page.goto("/app/inbox")
    await expect(page).toHaveURL(/\/login/)
  })

  test("agent role cannot invite members (API enforcement)", async ({ request, session }) => {
    const response = await request.post(`${API}/tenant/invitations`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { email: "nobody@example.test", role: "OWNER" },
    })
    expect(response.status()).toBe(403)
  })

  test("unauthenticated API access is rejected", async ({ request }) => {
    const response = await request.get(`${API}/conversations`)
    expect(response.status()).toBe(401)
  })
})
