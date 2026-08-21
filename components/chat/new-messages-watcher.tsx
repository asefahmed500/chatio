"use client"

import * as React from "react"
import { useQueryClient, type QueryCacheNotifyEvent } from "@tanstack/react-query"

import { useMessageScrollerScrollable } from "@/components/ui/message-scroller"

import { messagesKey } from "@/lib/chat-cache"
import type { ChatMessage } from "@/lib/types"
import { useChat } from "@/stores/chat"

/**
 * Tracks "N new messages" for the floating pill: when the thread cache grows
 * with someone else's message while the viewport is NOT at the bottom edge,
 * increment; once the user returns to the bottom, reset.
 * Must render inside MessageScrollerProvider (uses the scroller hooks).
 */
export function NewMessagesWatcher({
  conversationId,
  selfId,
}: {
  conversationId: string
  selfId: string
}) {
  const queryClient = useQueryClient()
  const { end } = useMessageScrollerScrollable()
  const endRef = React.useRef(end)

  React.useEffect(() => {
    endRef.current = end
  }, [end])

  const bumpNewBelow = useChat((s) => s.bumpNewBelow)
  const clearNewBelow = useChat((s) => s.clearNewBelow)

  React.useEffect(() => {
    const seenCount = { current: null as number | null }

    const check = (messages: ChatMessage[] | undefined) => {
      if (!messages) return
      if (seenCount.current === null) {
        seenCount.current = messages.length
        return
      }
      if (messages.length > seenCount.current) {
        const fresh = messages.slice(0, messages.length - seenCount.current)
        const fromOthers = fresh.filter((m) => m.sender !== selfId).length
        if (fromOthers > 0 && !endRef.current) bumpNewBelow(conversationId, fromOthers)
      }
      seenCount.current = messages.length
    }

    check(
      queryClient.getQueryData<{ messages: ChatMessage[] }>(messagesKey(conversationId))
        ?.messages
    )

    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      const notify = event as QueryCacheNotifyEvent
      if (notify.type !== "updated") return
      const key = notify.query.queryKey
      if (key[0] === "messages" && key[1] === conversationId) {
        const data = notify.query.state.data as
          | { messages: ChatMessage[] }
          | undefined
        check(data?.messages)
      }
    })

    return unsubscribe
  }, [conversationId, selfId, queryClient, bumpNewBelow])

  React.useEffect(() => {
    if (end) clearNewBelow(conversationId)
  }, [end, conversationId, clearNewBelow])

  return null
}
