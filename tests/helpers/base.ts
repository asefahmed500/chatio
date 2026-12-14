/* eslint-disable react-hooks/rules-of-hooks -- Playwright fixtures use `use`, which is not a React hook */
import { test as base, expect, type Page } from "@playwright/test"
import { login } from "./api"

export interface Session {
  token: string
  refreshToken: string
  user: {
    id: string
    name: string
    email: string
    tenantId: string
    tenantName: string
    tenantSlug: string
    role: string
    avatarUrl: string | null
  }
}

interface Fixtures {
  session: Session
  authedPage: Page
  consoleErrors: string[]
}

export const test = base.extend<Fixtures>({
  session: async ({ request }, use) => {
    const session = await login(request, "agent@acme.demo", "Agent@12345")
    await use(session as Session)
  },

  consoleErrors: async ({ page }, use) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`))
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console: ${message.text()}`)
    })
    await use(errors)
  },

  authedPage: async ({ page, session }, use) => {
    await page.addInitScript((value) => {
      localStorage.setItem(
        "chatio-session",
        JSON.stringify({ state: { token: value.token, refreshToken: value.refreshToken, user: value.user }, version: 0 })
      )
    }, session)
    await page.goto("/app/inbox")
    await expect(page.getByRole("heading", { name: /support|inbox/i }).first()).toBeVisible().catch(() => undefined)
    await use(page)
  },
})

export { expect }
