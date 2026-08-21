import type { QueryClient } from "@tanstack/react-query"

import {
  conversationsKey,
  dropOptimistic,
  markOptimistic,
  messagesKey,
  upsertOptimistic,
} from "@/lib/chat-cache"
import { makeOptimistic } from "@/lib/normalize"
import { sendMessage } from "@/lib/socket"

let queryClient: QueryClient | null = null

/** Called once by <Providers> so the send helpers can reach the cache. */
export function initSend(client: QueryClient) {
  queryClient = client
}

/**
 * Optimistic send: insert a temp bubble, emit over the socket (REST fallback
 * inside), then refetch the first page so the persisted message replaces the
 * temp. On failure the bubble flips to a retryable "failed" state.
 */
export function sendChatMessage(conversationId: string, selfId: string, text: string) {
  if (!queryClient) return
  const optimistic = makeOptimistic(conversationId, selfId, text)
  upsertOptimistic(queryClient, optimistic)
  void confirm(conversationId, text, optimistic._id)
}

export function retryFailedMessages(conversationId: string) {
  if (!queryClient) return
  const cache = queryClient.getQueryData<{
    messages: Array<{ _id: string; text: string; pending?: string }>
  }>(messagesKey(conversationId))
  for (const message of cache?.messages.filter((m) => m.pending === "failed") ?? []) {
    dropOptimistic(queryClient, conversationId, message._id)
    void confirm(conversationId, message.text, message._id)
  }
}

async function confirm(conversationId: string, text: string, tempId: string) {
  if (!queryClient) return
  try {
    await sendMessage(conversationId, text)
    markOptimistic(queryClient, conversationId, tempId, "sent")
    // The socket never echoes your own message back, so refresh both the
    // thread (persisted copy replaces the temp) and the sidebar preview.
    await Promise.all([
      queryClient.refetchQueries({ queryKey: messagesKey(conversationId) }),
      queryClient.refetchQueries({ queryKey: conversationsKey }),
    ])
  } catch {
    markOptimistic(queryClient, conversationId, tempId, "failed")
  }
}
