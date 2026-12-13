import { test, expect } from "@playwright/test"
import os from "node:os"
import path from "node:path"
import { login } from "../helpers/api"

const SHOTS = path.join(os.tmpdir(), "chatio-e2e", "screenshots")

const viewports = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "laptop", width: 1366, height: 768 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
]

for (const viewport of viewports) {
  test(`${viewport.name} landing page has no horizontal overflow`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } })
    const page = await context.newPage()
    await page.goto("/")
    await expect(page.getByRole("heading", { name: /support that feels human/i })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
    expect(overflow).toBe(false)
    await page.screenshot({ path: path.join(SHOTS, `landing-${viewport.name}.png`), fullPage: false })
    await context.close()
  })

  test(`${viewport.name} inbox has no horizontal overflow`, async ({ browser, request }) => {
    const session = await login(request, "agent@acme.demo", "Agent@12345")
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } })
    const page = await context.newPage()
    await page.addInitScript((value) => {
      localStorage.setItem("chatio-session", JSON.stringify({ state: { token: value.token, refreshToken: value.refreshToken, user: value.user }, version: 0 }))
    }, session)
    await page.goto("/app/inbox")
    await expect(page.getByPlaceholder("Search conversations…")).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
    expect(overflow).toBe(false)
    await page.screenshot({ path: path.join(SHOTS, `inbox-${viewport.name}.png`), fullPage: false })
    await context.close()
  })
}
