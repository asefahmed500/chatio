export type Role = "OWNER" | "ADMIN" | "AGENT"
export type ConversationStatus = "OPEN" | "PENDING" | "RESOLVED" | "CLOSED"
export type Priority = "LOW" | "NORMAL" | "HIGH" | "URGENT"
export type Channel = "EMAIL" | "WIDGET" | "PORTAL" | "API" | "MCP" | "WEBHOOK"
export type AuthorType = "AGENT" | "CONTACT" | "SYSTEM"

export interface SessionUser {
  id: string
  name: string
  email: string
  tenantId: string
  tenantName: string
  tenantSlug: string
  role: Role
  avatarUrl: string | null
}

export interface Contact {
  id: string
  tenantId: string
  name: string
  email: string | null
  phone: string | null
  company: string | null
  externalId: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

export interface Tag {
  id: string
  name: string
  color: string
}

export interface Conversation {
  id: string
  number: number
  reference: string
  subject: string
  contactId: string
  assigneeId: string | null
  teamId: string | null
  status: ConversationStatus
  priority: Priority
  channel: Channel
  firstResponseAt: string | null
  resolvedAt: string | null
  lastMessageAt: string
  snoozeUntil: string | null
  version: number
  createdAt: string
  updatedAt: string
  contact: Contact
  assignee: { id: string; name: string; avatarUrl: string | null } | null
  team: { id: string; name: string } | null
  tags: Tag[]
  _count: { messages: number }
}

export interface Message {
  id: string
  conversationId: string
  authorType: AuthorType
  authorId: string | null
  contactId: string | null
  body: string
  isInternal: boolean
  attachments: Array<{ name: string; url: string; size: number; mimeType: string }>
  createdAt: string
  author: { id: string; name: string; avatarUrl: string | null } | null
  contact: { id: string; name: string; email: string | null } | null
}

export interface ConversationPage {
  items: Conversation[]
  nextCursor: string | null
}

export interface MessagePage {
  items: Message[]
  nextCursor: string | null
}

export interface ApiKey {
  id: string
  name: string
  prefix: string
  scopes: string[]
  lastUsedAt: string | null
  createdAt: string
}

export interface AnalyticsOverview {
  totals: { all: number; open: number; resolved: number }
  byStatus: Record<ConversationStatus, number>
  byChannel: Record<string, number>
  frtMedianMinutes: number | null
  frtP90Minutes: number | null
  resolutionMedianMinutes: number | null
  reopenRate: number
  csat: { score: number | null; responses: number }
  backlogAging: { d0_2: number; d3_7: number; d8_30: number; d30plus: number }
  volumeByDay: Record<string, number>
}
