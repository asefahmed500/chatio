import type { QueryClient } from "@tanstack/react-query"

import type { ChatMessage, Conversation, Message } from "@/lib/types"

export const messagesKey = (conversationId: string) => ["messages", conversationId] as const
export const conversationsKey = ["conversations"] as const
export const userSearchKey = (q: string) => ["user-search", q] as const

/**
 * Append an incoming (server) message to the messages cache (newest-first)
 * and bump the conversation's preview in the list cache.
 */
export function applyIncomingMessage(qc: QueryClient, message: Message) {
  qc.setQueryData<MessagesCacheShape>(messagesKey(message.conversation), (existing) => {
    if (!existing) return existing
    if (existing.messages.some((m) => m._id === message._id)) return existing
    return { ...existing, messages: [message, ...existing.messages] }
  })

  qc.setQueryData<Conversation[]>(conversationsKey, (conversations) => {
    if (!conversations) return conversations
    const updated = conversations.map((conversation) =>
      conversation._id === message.conversation
        ? {
            ...conversation,
            lastMessage: {
              text: message.text,
              sender: message.sender,
              createdAt: message.createdAt,
            },
            updatedAt: message.createdAt,
          }
        : conversation
    )
    updated.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return updated
  })
}

interface MessagesCacheShape {
  messages: ChatMessage[]
  hasMore: boolean
}

/** Insert/replace an optimistic message (composer send flow). */
export function upsertOptimistic(qc: QueryClient, message: ChatMessage) {
  qc.setQueryData<MessagesCacheShape>(messagesKey(message.conversation), (existing) => {
    if (!existing) return { messages: [message], hasMore: false }
    const withoutTemp = existing.messages.filter(
      (m) => !(m._id === message._id || (isTemp(m) && m.text === message.text && m.pending))
    )
    return { ...existing, messages: [message, ...withoutTemp] }
  })
}

export function markOptimistic(
  qc: QueryClient,
  conversationId: string,
  tempId: string,
  pending: "sending" | "sent" | "failed"
) {
  qc.setQueryData<MessagesCacheShape>(messagesKey(conversationId), (existing) => {
    if (!existing) return existing
    return {
      ...existing,
      messages: existing.messages.map((m) => (m._id === tempId ? { ...m, pending } : m)),
    }
  })
}

export function dropOptimistic(qc: QueryClient, conversationId: string, tempId: string) {
  qc.setQueryData<MessagesCacheShape>(messagesKey(conversationId), (existing) => {
    if (!existing) return existing
    return { ...existing, messages: existing.messages.filter((m) => m._id !== tempId) }
  })
}

function isTemp(message: ChatMessage): message is Extract<ChatMessage, { pending?: string }> {
  return message._id.startsWith("temp-")
}
