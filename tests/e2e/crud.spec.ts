import { test, expect } from "../helpers/base"
import { API } from "../helpers/api"
import { recordCount } from "../helpers/db"

const suffix = () => Date.now().toString().slice(-7)

test.describe("Catalog CRUD & persistence", () => {
  test("contacts: create in UI, verify DB, update and delete via API", async ({ authedPage, request, session }) => {
    const email = `crud.${suffix()}@example.test`
    await authedPage.goto("/app/contacts")
    await authedPage.getByRole("button", { name: "Add contact" }).click()
    await authedPage.getByPlaceholder("Name").fill("CRUD Contact")
    await authedPage.getByPlaceholder("Email").fill(email)
    await authedPage.getByPlaceholder("Company").fill("QA Ltd")
    await authedPage.getByRole("button", { name: "Save" }).click()
    await expect(authedPage.getByRole("cell", { name: "CRUD Contact", exact: true }).first()).toBeVisible()
    expect(recordCount("Contact", `"email" = '${email}'`)).toBeGreaterThanOrEqual(1)

    const contacts = await request.get(`${API}/catalog/contacts?search=CRUD`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
    const contact = (await contacts.json())[0]
    expect(contact).toBeTruthy()

    const updated = await request.patch(`${API}/catalog/contacts/${contact.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { name: "CRUD Contact Renamed" },
    })
    expect(updated.status()).toBe(200)
    expect(recordCount("Contact", `"name" = 'CRUD Contact Renamed'`)).toBeGreaterThanOrEqual(1)

    const owner = await request.post(`${API}/auth/login`, {
      data: { email: "asef@example.com", password: "password123" },
    })
    const ownerToken = (await owner.json()).token
    const forbidden = await request.delete(`${API}/catalog/contacts/${contact.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
    expect(forbidden.status()).toBe(403)
    const deleted = await request.delete(`${API}/catalog/contacts/${contact.id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    })
    expect(deleted.status()).toBe(200)
    expect(recordCount("Contact", `"id" = '${contact.id}'`)).toBe(0)
  })

  test("knowledge article: create/publish and delete", async ({ authedPage, request, session }) => {
    await authedPage.goto("/app/knowledge")
    await authedPage.getByRole("button", { name: "New article" }).click()
    await authedPage.getByPlaceholder("Article title").fill("E2E Help Article")
    await authedPage.getByPlaceholder("Write the article…").fill("Steps that help customers self-serve.")
    await authedPage.getByRole("button", { name: "Publish" }).click()
    await expect(authedPage.getByText("E2E Help Article")).toBeVisible()
    expect(recordCount("Article", `"title" = 'E2E Help Article'`)).toBe(1)

    const articles = await request.get(`${API}/catalog/articles`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
    const article = (await articles.json()).find((a: { title: string }) => a.title === "E2E Help Article")
    expect(article.status).toBe("PUBLISHED")
    const owner = await request.post(`${API}/auth/login`, {
      data: { email: "asef@example.com", password: "password123" },
    })
    const ownerToken = (await owner.json()).token
    const forbidden = await request.delete(`${API}/catalog/articles/${article.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
    expect(forbidden.status()).toBe(403)
    const deleted = await request.delete(`${API}/catalog/articles/${article.id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    })
    expect(deleted.status()).toBe(200)
  })

  test("tags and macros CRUD through API with DB verification", async ({ request, session }) => {
    const name = `qa-tag-${suffix()}`
    const created = await request.post(`${API}/catalog/tags`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { name, color: "#123456" },
    })
    expect(created.status()).toBe(201)
    const tag = await created.json()
    expect(recordCount("Tag", `"id" = '${tag.id}'`)).toBe(1)

    const patched = await request.patch(`${API}/catalog/tags/${tag.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { color: "#654321" },
    })
    expect(patched.status()).toBe(200)
    // Agents are read-only for destructive catalog actions — RBAC must hold.
    const forbidden = await request.delete(`${API}/catalog/tags/${tag.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
    expect(forbidden.status()).toBe(403)
    expect(recordCount("Tag", `"id" = '${tag.id}'`)).toBe(1)

    const owner = await request.post(`${API}/auth/login`, {
      data: { email: "asef@example.com", password: "password123" },
    })
    const ownerToken = (await owner.json()).token
    const removed = await request.delete(`${API}/catalog/tags/${tag.id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    })
    expect(removed.status()).toBe(200)
    expect(recordCount("Tag", `"id" = '${tag.id}'`)).toBe(0)
  })
})
