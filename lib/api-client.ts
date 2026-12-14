"use client"

import type {
  AnalyticsOverview,
  ApiKey,
  Contact,
  Conversation,
  ConversationPage,
  Message,
  MessagePage,
  SessionUser,
} from "@/lib/types"
import { useSession } from "@/stores/session"

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:3101/api"

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = "ApiError"
  }
}

async function request<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const token = useSession.getState().token
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch {
    throw new ApiError(0, "Can't reach the API. Check that the backend is running.")
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { error?: { message?: string } }
      if (body?.error?.message) message = body.error.message
    } catch {
      // keep generic
    }
    throw new ApiError(response.status, message)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export interface AuthResponse {
  token: string
  refreshToken: string
  user: SessionUser
}

export const api = {
  register: (body: { name: string; email: string; password: string; tenantName: string; slug: string }) =>
    request<AuthResponse>("/auth/register", { method: "POST", body }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", { method: "POST", body: { email, password } }),
  me: () => request<SessionUser>("/auth/me"),
  acceptInvite: (token: string, body: { name: string; password: string }) =>
    request<AuthResponse>(`/invitations/${token}/accept`, { method: "POST", body }),

  conversations: (params?: URLSearchParams) =>
    request<ConversationPage>(`/conversations${params ? `?${params}` : ""}`),
  conversation: (id: string) => request<Conversation>(`/conversations/${id}`),
  createConversation: (body: Record<string, unknown>) =>
    request<Conversation>("/conversations", { method: "POST", body }),
  updateConversation: (id: string, body: Record<string, unknown>) =>
    request<Conversation>(`/conversations/${id}`, { method: "PATCH", body }),
  /** Applies one change set to many conversations. Returns how many were updated. */
  bulkConversations: (ids: string[], changes: Record<string, unknown>) =>
    request<number>("/conversations/bulk", { method: "POST", body: { ids, changes } }),
  assignToMe: (id: string) => request<Conversation>(`/conversations/${id}/assign-me`, { method: "POST" }),
  resolve: (id: string) => request<Conversation>(`/conversations/${id}/resolve`, { method: "POST" }),
  messages: (id: string) => request<MessagePage>(`/conversations/${id}/messages`),
  sendMessage: (id: string, body: string, internal: boolean, expectedVersion?: number) =>
    request<Message>(`/conversations/${id}/messages`, {
      method: "POST",
      body: { body, internal, ...(expectedVersion !== undefined ? { expectedVersion } : {}) },
    }),
  draft: (id: string) => request<{ body: string } | null>(`/conversations/${id}/draft`),
  saveDraft: (id: string, body: string) =>
    request<unknown>(`/conversations/${id}/draft`, { method: "PUT", body: { body } }),

  catalog: (kind: string, search?: string) =>
    request<Array<Record<string, unknown>>>(`/catalog/${kind}${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  createCatalog: (kind: string, body: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/catalog/${kind}`, { method: "POST", body }),
  updateCatalog: (kind: string, id: string, body: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/catalog/${kind}/${id}`, { method: "PATCH", body }),

  tenant: () => request<Record<string, unknown>>("/tenant"),
  updateTenant: (body: Record<string, unknown>) => request<Record<string, unknown>>("/tenant", { method: "PATCH", body }),
  members: () => request<Array<Record<string, unknown>>>("/tenant/members"),
  invite: (email: string, role: string) =>
    request<Record<string, unknown>>("/tenant/invitations", { method: "POST", body: { email, role } }),
  teams: () => request<Array<Record<string, unknown>>>("/tenant/teams"),
  notifications: () => request<Array<Record<string, unknown>>>("/tenant/notifications"),
  markNotificationRead: (id: string) =>
    request<unknown>(`/tenant/notifications/${id}/read`, { method: "POST" }),
  audit: () => request<Array<Record<string, unknown>>>("/tenant/audit"),

  tenantEmail: () => request<Record<string, unknown>>("/tenant/email"),
  configureEmail: (body: Record<string, unknown>) =>
    request<Record<string, unknown>>("/tenant/email", { method: "PATCH", body }),
  billing: () => request<{ plan: string; stripeCustomerId: string | null; configured: boolean }>("/billing/subscription"),
  checkout: () => request<{ url: string | null }>("/billing/checkout", { method: "POST" }),
  billingPortal: () => request<{ url: string | null }>("/billing/portal", { method: "POST" }),

  webhooks: () => request<Array<Record<string, unknown>>>("/webhooks"),
  createWebhook: (body: { url: string; events: string[] }) =>
    request<{ secret: string }>("/webhooks", { method: "POST", body }),
  deleteWebhook: (id: string) => request<unknown>(`/webhooks/${id}`, { method: "DELETE" }),
  portalLink: (email: string) =>
    request<{ sent: boolean; matches: number }>("/portal/link", { method: "POST", body: { email } }),
  portalOverview: (token: string) => request<{
    contact: { name: string; email: string | null }
    conversations: Array<{ id: string; reference: string; subject: string; status: string; priority: string; createdAt: string; resolvedAt: string | null }>
  }>(`/portal/${token}`),
  portalConversation: (token: string, id: string) => request<{
    id: string; reference: string; subject: string; status: string
    messages: Array<{ id: string; body: string; authorType: string; createdAt: string }>
  }>(`/portal/${token}/conversations/${id}`),
  portalReply: (token: string, id: string, body: string) =>
    request<unknown>(`/portal/${token}/conversations/${id}/messages`, { method: "POST", body: { body } }),
  portalCreate: (token: string, subject: string, body: string) =>
    request<unknown>(`/portal/${token}/conversations`, { method: "POST", body: { subject, body } }),

  apiKeys: () => request<ApiKey[]>("/api-keys"),
  createApiKey: (name: string, scopes: string[]) =>
    request<{ key: string }>("/api-keys", { method: "POST", body: { name, scopes } }),
  revokeApiKey: (id: string) => request<unknown>(`/api-keys/${id}`, { method: "DELETE" }),

  analytics: (days = 30) => request<AnalyticsOverview>(`/analytics/overview?days=${days}`),
}

export { BASE as API_BASE }
