import type { APIRequestContext } from "@playwright/test"
import { test, expect } from "../helpers/base"
import { API, authHeaders, createConversation, register } from "../helpers/api"
import { recordCount } from "../helpers/db"

const stamp = () => Date.now().toString().slice(-7)

async function seed(
  request: APIRequestContext,
  token: string,
  subject: string,
  changes?: Record<string, unknown>
) {
  const created = await request.post(`${API}/conversations`, {
    headers: authHeaders(token),
    data: { subject, body: "Seeded by the productivity suite.", contactName: "Productivity Tester" },
  })
  expect(created.status()).toBe(201)
  const conversation = (await created.json()) as { id: string; subject: string }
  if (changes) {
    const patched = await request.patch(`${API}/conversations/${conversation.id}`, {
      headers: authHeaders(token),
      data: changes,
    })
    expect(patched.status()).toBe(200)
  }
  return conversation
}

test.describe("Productivity: quick actions, saved views, bulk and keyboard", () => {
  test("command palette opens with Ctrl+K and navigates", async ({ authedPage, consoleErrors }) => {
    await authedPage.keyboard.press("Control+k")
    const dialog = authedPage.getByRole("dialog", { name: "Command palette" })
    const search = dialog.getByRole("combobox", { name: "Command palette search" })
    await expect(search).toBeFocused()

    await search.fill("contacts")
    await expect(dialog.getByRole("option", { name: "Go to Contacts" })).toBeVisible()
    await authedPage.keyboard.press("Enter")

    await expect(authedPage).toHaveURL(/\/app\/contacts/)
    await expect(dialog).toBeHidden()
    expect(consoleErrors.filter((e) => !e.includes("favicon"))).toEqual([])
  })

  test("command palette starts a new ticket from anywhere", async ({ authedPage }) => {
    await authedPage.goto("/app/analytics")
    await authedPage.keyboard.press("Control+k")
    const dialog = authedPage.getByRole("dialog", { name: "Command palette" })
    const search = dialog.getByRole("combobox", { name: "Command palette search" })
    await expect(search).toBeFocused()

    await search.fill("new conversation")
    await expect(dialog.getByRole("option", { name: /New conversation/ })).toBeVisible()
    await authedPage.keyboard.press("Enter")

    await expect(authedPage).toHaveURL(/\/app\/inbox\?new=1/)
    await expect(authedPage.getByPlaceholder("Subject")).toBeVisible()
    await expect(authedPage.getByPlaceholder("What happened?")).toBeVisible()
  })

  test("quick-actions button opens the palette and Escape closes it", async ({ authedPage }) => {
    await authedPage.getByRole("button", { name: "Quick actions" }).click()
    const dialog = authedPage.getByRole("dialog", { name: "Command palette" })
    await expect(dialog).toBeVisible()
    await authedPage.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(authedPage).toHaveURL(/\/app\/inbox/)
  })

  test("command palette falls back to ticket search when no page matches", async ({
    authedPage,
    request,
    session,
  }) => {
    const marker = `pal${stamp()}`
    await seed(request, session.token, `${marker} refund question`)

    await authedPage.keyboard.press("Control+k")
    const dialog = authedPage.getByRole("dialog", { name: "Command palette" })
    const search = dialog.getByRole("combobox", { name: "Command palette search" })
    await expect(search).toBeFocused()
    await search.fill(marker)
    await expect(dialog.getByRole("option", { name: `Search tickets for “${marker}”` })).toBeVisible()
    await authedPage.keyboard.press("Enter")

    await expect(authedPage).toHaveURL(new RegExp(`q=${marker}`))
    await expect(authedPage.getByText(`${marker} refund question`, { exact: true })).toBeVisible()
  })

  test("saved views filter the list through the real API", async ({ authedPage, request, session }) => {
    const marker = `view${stamp()}`
    await seed(request, session.token, `${marker} urgent ticket`, { priority: "URGENT" })
    await seed(request, session.token, `${marker} normal ticket`)

    await authedPage.goto("/app/inbox")
    await authedPage.getByPlaceholder("Search conversations…").fill(marker)
    await expect(authedPage.getByText(`${marker} normal ticket`, { exact: true })).toBeVisible()

    const [response] = await Promise.all([
      authedPage.waitForResponse(
        (r) => r.url().includes("/api/conversations?") && r.url().includes("priority=URGENT")
      ),
      authedPage.getByRole("button", { name: "Urgent", exact: true }).click(),
    ])
    expect(response.status()).toBe(200)
    expect((await response.json()).items.map((c: { subject: string }) => c.subject)).toEqual([
      `${marker} urgent ticket`,
    ])

    await expect(authedPage.getByText(`${marker} urgent ticket`, { exact: true })).toBeVisible()
    await expect(authedPage.getByText(`${marker} normal ticket`, { exact: true })).toHaveCount(0)
  })

  test("bulk actions resolve selected tickets and persist resolvedAt", async ({ authedPage, request, session }) => {
    const marker = `bulk${stamp()}`
    const a = await seed(request, session.token, `${marker} one`)
    const b = await seed(request, session.token, `${marker} two`)

    await authedPage.goto("/app/inbox")
    await authedPage.getByPlaceholder("Search conversations…").fill(marker)
    const boxes = authedPage.getByRole("checkbox", { name: /Select conversation with/ })
    await expect(boxes).toHaveCount(2)

    const toolbar = authedPage.getByRole("toolbar", { name: "Bulk actions" })
    await expect(toolbar).toHaveCount(0)

    // Clearing a selection must restore the normal list.
    await boxes.nth(0).check()
    await expect(toolbar.getByText("1 selected")).toBeVisible()
    await toolbar.getByRole("button", { name: "Clear selection" }).click()
    await expect(toolbar).toHaveCount(0)

    await boxes.nth(0).check()
    await boxes.nth(1).check()
    await expect(toolbar.getByText("2 selected")).toBeVisible()

    const [response] = await Promise.all([
      authedPage.waitForResponse(
        (r) => r.url().endsWith("/api/conversations/bulk") && r.request().method() === "POST"
      ),
      (async () => {
        await toolbar.getByRole("button", { name: "Resolve" }).click()
        const confirm = authedPage.getByRole("alertdialog")
        await expect(confirm).toContainText("Resolve 2 tickets")
        // Cancelling must send nothing and keep the selection.
        await confirm.getByRole("button", { name: "Cancel" }).click()
        await expect(confirm).toBeHidden()
        await expect(toolbar.getByText("2 selected")).toBeVisible()
        await toolbar.getByRole("button", { name: "Resolve" }).click()
        await authedPage
          .getByRole("alertdialog")
          .getByRole("button", { name: "Resolve 2 tickets" })
          .click()
      })(),
    ])
    expect(response.status()).toBe(201)

    const payload = response.request().postDataJSON() as { ids: string[]; changes: Record<string, unknown> }
    expect(payload.changes).toEqual({ status: "RESOLVED" })
    expect([...payload.ids].sort()).toEqual([a.id, b.id].sort())
    expect(await response.json()).toBe(2)

    // USER INTERACTION -> API -> DATABASE: both rows resolved with a timestamp and a ticket event.
    for (const id of [a.id, b.id]) {
      const res = await request.get(`${API}/conversations/${id}`, { headers: authHeaders(session.token) })
      const body = await res.json()
      expect(body.status).toBe("RESOLVED")
      expect(body.resolvedAt).toBeTruthy()
    }
    expect(
      recordCount("Conversation", `"id" IN ('${a.id}','${b.id}') AND status = 'RESOLVED' AND "resolvedAt" IS NOT NULL`)
    ).toBe(2)
    expect(recordCount("TicketEvent", `"conversationId" IN ('${a.id}','${b.id}') AND type = 'status.resolved'`)).toBe(2)

    // UI reflects the new state and drops the selection.
    await expect(toolbar).toHaveCount(0)
    await expect(boxes.nth(0)).not.toBeChecked()
    await expect(boxes.nth(1)).not.toBeChecked()
    for (const subject of [`${marker} one`, `${marker} two`]) {
      await expect(
        authedPage.getByText(subject, { exact: true }).locator("xpath=following-sibling::div[1]")
      ).toContainText(/resolved/i)
    }
  })

  test("bulk update rejects invalid input and cannot touch another tenant's tickets", async ({
    request,
    session,
  }) => {
    const other = await register(request, `blk${Date.now().toString().slice(-6)}`)
    const foreign = await createConversation(request, other.token, "Tenant B bulk secret")
    const mine = await seed(request, session.token, `bulkguard ${stamp()}`)

    const invalid = await request.post(`${API}/conversations/bulk`, {
      headers: authHeaders(session.token),
      data: { ids: [mine.id], changes: { status: "NOT_A_STATUS" } },
    })
    expect(invalid.status()).toBe(400)

    const empty = await request.post(`${API}/conversations/bulk`, {
      headers: authHeaders(session.token),
      data: { ids: [mine.id], changes: {} },
    })
    expect(empty.status()).toBe(400)

    // A foreign id is skipped, never updated, and does not fail the batch.
    const mixed = await request.post(`${API}/conversations/bulk`, {
      headers: authHeaders(session.token),
      data: { ids: [mine.id, foreign.id], changes: { priority: "HIGH" } },
    })
    expect(mixed.status()).toBe(201)
    expect(await mixed.json()).toBe(1)

    const untouched = await request.get(`${API}/conversations/${foreign.id}`, {
      headers: authHeaders(other.token),
    })
    expect((await untouched.json()).priority).toBe("NORMAL")
    expect(recordCount("Conversation", `"id" = '${foreign.id}' AND priority = 'NORMAL'`)).toBe(1)
  })

  test("keyboard shortcuts move between tickets, keep filters and resolve with E", async ({
    authedPage,
    request,
    session,
  }) => {
    const marker = `keys${stamp()}`
    const a = await seed(request, session.token, `${marker} alpha`)
    const b = await seed(request, session.token, `${marker} beta`)

    await authedPage.goto(`/app/inbox?q=${marker}`)
    await expect(authedPage.getByText(`${marker} alpha`, { exact: true })).toBeVisible()
    const currentId = () => new URL(authedPage.url()).searchParams.get("c")

    await authedPage.keyboard.press("j")
    await expect(authedPage.getByPlaceholder("Write a reply…")).toBeVisible()
    const first = currentId()
    expect(first).toBeTruthy()

    // The search filter survives moving between tickets.
    expect(new URL(authedPage.url()).searchParams.get("q")).toBe(marker)

    await authedPage.keyboard.press("j")
    await expect(authedPage).not.toHaveURL(new RegExp(`c=${first}`))
    const second = currentId()
    expect([a.id, b.id].sort()).toEqual([first, second].sort())

    await authedPage.keyboard.press("k")
    await expect(authedPage).toHaveURL(new RegExp(`c=${first}`))

    // R focuses the reply composer.
    await authedPage.keyboard.press("r")
    await expect(authedPage.getByPlaceholder("Write a reply…")).toBeFocused()

    // Leave the composer: while typing, single-key shortcuts are deliberately inactive.
    await authedPage.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

    // The help dialog must swallow action keys while it is open.
    await authedPage.keyboard.press("?")
    const help = authedPage.getByRole("dialog", { name: "Keyboard shortcuts" })
    await expect(help).toBeVisible()
    await authedPage.keyboard.press("e")
    await expect(help).toBeVisible()
    const before = await request.get(`${API}/conversations/${first}`, { headers: authHeaders(session.token) })
    expect((await before.json()).status).toBe("OPEN")

    await authedPage.keyboard.press("Escape")
    await expect(help).toBeHidden()

    const [resolved] = await Promise.all([
      authedPage.waitForResponse((r) => r.url().includes(`/conversations/${first}/resolve`)),
      authedPage.keyboard.press("e"),
    ])
    expect(resolved.status()).toBe(201)
    const after = await request.get(`${API}/conversations/${first}`, { headers: authHeaders(session.token) })
    expect((await after.json()).status).toBe("RESOLVED")
    expect(recordCount("Conversation", `"id" = '${first}' AND status = 'RESOLVED'`)).toBe(1)
  })
})
