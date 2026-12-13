import { APIRequestContext, expect } from "@playwright/test"

export const API = "http://localhost:3101/api"

export async function register(request: APIRequestContext, suffix: string) {
  const response = await request.post(`${API}/auth/register`, {
    data: {
      name: "QA Owner",
      email: `owner.${suffix}@example.test`,
      password: "password123",
      tenantName: "QA Workspace",
      slug: `qa-${suffix}`,
    },
  })
  expect(response.ok()).toBeTruthy()
  return response.json()
}

export async function login(request: APIRequestContext, email: string, password = "password123") {
  const response = await request.post(`${API}/auth/login`, { data: { email, password } })
  expect(response.ok()).toBeTruthy()
  return response.json()
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` }
}

export async function createConversation(
  request: APIRequestContext,
  token: string,
  subject: string,
  extra: Record<string, unknown> = {}
) {
  const response = await request.post(`${API}/conversations`, {
    headers: authHeaders(token),
    data: { subject, body: "Seeded test request", contactName: "QA Customer", contactEmail: "qa.customer@example.test", ...extra },
  })
  expect(response.status()).toBe(201)
  return response.json()
}
