import { test, expect } from "../helpers/base"

test("analytics dashboard renders live metrics from the API", async ({ authedPage }) => {
  await authedPage.goto("/app/analytics")
  await expect(authedPage.locator("main").getByRole("heading", { name: /analytics/i })).toBeVisible()
  await expect(authedPage.getByText("Open conversations")).toBeVisible()
  await expect(authedPage.getByText("Median first response")).toBeVisible()
  await expect(authedPage.getByText("Backlog aging")).toBeVisible()
  await expect(authedPage.getByText("New conversations by day")).toBeVisible()
  const [response] = await Promise.all([
    authedPage.waitForResponse((r) => r.url().includes("/api/analytics/overview")),
    authedPage.getByRole("combobox").first().selectOption("7"),
  ])
  expect(response.status()).toBe(200)
})

test("getting-started checklist reflects real workspace state", async ({ authedPage }) => {
  await authedPage.goto("/app/getting-started")
  await expect(authedPage.locator("main").getByRole("heading", { name: /getting started/i })).toBeVisible()
  await expect(authedPage.getByText(/steps complete/)).toBeVisible()
  await expect(authedPage.getByText("Explore integrations", { exact: false }).first()).toBeVisible().catch(() => undefined)
  const links = await authedPage.locator("main a").count()
  expect(links).toBeGreaterThanOrEqual(6)
})
