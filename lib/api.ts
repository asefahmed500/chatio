import type {
  Conversation,
  DirectConversationCreated,
  GroupConversation,
  LoginResponse,
  MessagesPage,
  Message,
  User,
} from "@/lib/types"

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "https://frontend-task-chatapp.onrender.com/api"

export const SOCKET_ORIGIN =
  process.env.NEXT_PUBLIC_SOCKET_ORIGIN ?? "https://frontend-task-chatapp.onrender.com"

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = "ApiError"
  }
}

let authToken: string | null = null

export function setAuthToken(token: string | null) {
  authToken = token
}

async function request<T>(
  path: string,
  options: {
    method?: string
    body?: unknown
    signal?: AbortSignal
  } = {}
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.")
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { error?: { message?: string } }
      if (body?.error?.message) message = body.error.message
    } catch {
      // non-JSON error body — keep the generic message
    }
    throw new ApiError(response.status, message)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const api = {
  login: (phone: string, name: string) =>
    request<LoginResponse>("/auth/login", { method: "POST", body: { phone, name } }),

  me: (signal?: AbortSignal) => request<User>("/auth/me", { signal }),

  searchUsers: (q: string, signal?: AbortSignal) =>
    request<User[]>(`/users/search?q=${encodeURIComponent(q)}`, { signal }),

  conversations: (signal?: AbortSignal) =>
    request<{ data: Conversation[] }>("/conversations", { signal }).then((r) => r.data),

  startDirect: (userId: string) =>
    request<DirectConversationCreated>("/conversations", { method: "POST", body: { userId } }),

  messages: (conversationId: string, signal?: AbortSignal) =>
    request<MessagesPage>(`/conversations/${conversationId}/messages`, {
      signal,
    }),

  createGroup: (name: string, participantIds: string[]) =>
    request<GroupConversation>("/conversations/group", {
      method: "POST",
      body: { name, participantIds },
    }),

  sendMessage: (conversationId: string, text: string) =>
    request<Message>("/messages", { method: "POST", body: { conversationId, text } }),

  addParticipants: (conversationId: string, userIds: string[]) =>
    request<unknown>(`/conversations/${conversationId}/participants`, {
      method: "POST",
      body: { userIds },
    }),

  removeParticipant: (conversationId: string, userId: string) =>
    request<unknown>(`/conversations/${conversationId}/participants/${userId}`, {
      method: "DELETE",
    }),

  promoteAdmin: (conversationId: string, userId: string) =>
    request<unknown>(`/conversations/${conversationId}/admins`, {
      method: "POST",
      body: { userId },
    }),

  renameGroup: (conversationId: string, name: string) =>
    request<unknown>(`/conversations/${conversationId}`, {
      method: "PATCH",
      body: { name },
    }),
}
