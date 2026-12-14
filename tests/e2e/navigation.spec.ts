import { test, expect } from "../helpers/base"

const ROUTES: Array<[path: string, heading: RegExp]> = [
  ["/app/inbox", /inbox/i],
  ["/app/contacts", /contacts/i],
  ["/app/knowledge", /knowledge/i],
  ["/app/analytics", /analytics/i],
  ["/app/team", /team/i],
  ["/app/getting-started", /getting started/i],
  ["/app/settings", /settings/i],
  ["/app/settings/api-keys", /api & mcp keys/i],
  ["/app/settings/webhooks", /webhooks/i],
  ["/app/settings/portal", /customer portal/i],
  ["/app/settings/billing", /billing/i],
  ["/app/settings/email", /email channel/i],
]

for (const [path] of ROUTES) {
  test(`route ${path} loads without errors or overflow`, async ({ authedPage, consoleErrors }) => {
    await authedPage.goto(path)
    await expect(authedPage.getByRole("heading").first()).toBeVisible()
    const overflow = await authedPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
    expect(overflow).toBe(false)
    const relevant = consoleErrors.filter((e) => !e.includes("favicon") && !e.includes("Download the React DevTools"))
    expect(relevant).toEqual([])
    expect(await authedPage.title()).toContain("ChatIO")
  })
}

test("sidebar navigation reaches every module", async ({ authedPage }) => {
  await authedPage.goto("/app/inbox")
  for (const [path, label] of [
    ["/app/contacts", "Contacts"],
    ["/app/knowledge", "Knowledge"],
    ["/app/analytics", "Analytics"],
    ["/app/team", "Team"],
    ["/app/settings", "Workspace"],
  ] as const) {
    await authedPage.getByRole("link", { name: label, exact: true }).first().click()
    await expect(authedPage).toHaveURL(new RegExp(path.replace("/", "\\/")))
  }
})

test("header search navigates to filtered inbox", async ({ authedPage }) => {
  await authedPage.goto("/app/contacts")
  await authedPage.getByPlaceholder("Search tickets…").fill("billing")
  await authedPage.getByPlaceholder("Search tickets…").press("Enter")
  await expect(authedPage).toHaveURL(/q=billing/)
})
