"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Marker, MarkerContent } from "@/components/ui/marker"
import { Message, MessageContent, MessageFooter } from "@/components/ui/message"
import {
  MessageScrollerItem,
} from "@/components/ui/message-scroller"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { MessageCircleIcon } from "lucide-react"

import { api } from "@/lib/api"
import { messagesKey } from "@/lib/chat-cache"
import { dayKey, dayLabel, initials, relativeTime } from "@/lib/conversation"
import { retryFailedMessages } from "@/lib/send"
import type { ChatMessage, Conversation, DirectConversation, GroupConversation } from "@/lib/types"
import { cn } from "@/lib/utils"

interface MessageThreadProps {
  conversationId: string
  selfId: string
  /** Participant names for group message attribution. */
  conversation?: Conversation
}

export function MessageThread({ conversationId, selfId, conversation }: MessageThreadProps) {
  const { data, isPending, isError, refetch, isRefetching } = useQuery({
    queryKey: messagesKey(conversationId),
    queryFn: ({ signal }) => api.messages(conversationId, signal),
  })

  if (isPending) {
    return <ThreadLoading />
  }

  if (isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm">Couldn&apos;t load messages.</p>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
          {isRefetching ? "Retrying…" : "Retry"}
        </Button>
      </div>
    )
  }

  const messages = [...data.messages].reverse() // cache is newest-first → render oldest-first

  if (messages.length === 0) {
    return (
      <Empty className="m-auto max-w-xs">
        <EmptyMedia variant="icon">
          <MessageCircleIcon />
        </EmptyMedia>
        <EmptyTitle>Say hi 👋</EmptyTitle>
        <EmptyDescription>
          This conversation is brand new — send the first message.
        </EmptyDescription>
      </Empty>
    )
  }

  return (
    <>
      {messages.map((message, index) => {
        const previous = messages[index - 1]
        const showDivider = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt)
        const mine = message.sender === selfId
        const failed = "pending" in message && message.pending === "failed"
        const senderName = senderLabel(conversation, message, selfId)
        const grouped =
          previous?.sender === message.sender && !showDivider &&
          Date.parse(message.createdAt) - Date.parse(previous.createdAt) < 5 * 60_000

        return (
          <React.Fragment key={message._id}>
            {showDivider && (
              <Marker variant="separator">
                <MarkerContent>{dayLabel(message.createdAt)}</MarkerContent>
              </Marker>
            )}
            <MessageScrollerItem messageId={message._id} scrollAnchor={mine}>
              <MessageRow
                message={message}
                mine={mine}
                senderName={senderName}
                showAvatar={!grouped}
                showName={!!senderName && !grouped}
                failed={failed}
                onRetry={failed ? () => retryFailedMessages(conversationId) : undefined}
              />
            </MessageScrollerItem>
          </React.Fragment>
        )
      })}
    </>
  )
}

function senderLabel(
  conversation: Conversation | undefined,
  message: ChatMessage,
  selfId: string
): string | null {
  if (!conversation || message.sender === selfId) return null
  if (conversation.type === "group") {
    return (
      (conversation as GroupConversation).participants.find((p) => p._id === message.sender)
        ?.name ?? null
    )
  }
  return (conversation as DirectConversation).participant?.name ?? null
}

function MessageRow({
  message,
  mine,
  senderName,
  showAvatar,
  showName,
  failed,
  onRetry,
}: {
  message: ChatMessage
  mine: boolean
  senderName: string | null
  showAvatar: boolean
  showName: boolean
  failed: boolean
  onRetry?: () => void
}) {
  const sending = "pending" in message && message.pending === "sending"

  const row = (
    <Message align={mine ? "end" : "start"} className={cn(showAvatar ? "mt-2" : "mt-0.5")}>
      {!mine &&
        (showAvatar ? (
          <MessageAvatarBlock name={senderName ?? "?"} />
        ) : (
          <span className="w-8 shrink-0" aria-hidden />
        ))}
      <MessageContent>
        {showName && senderName && (
          <p className="text-muted-foreground mb-1 text-xs font-medium">{senderName}</p>
        )}
        <Bubble
          variant={mine ? "default" : "secondary"}
          align={mine ? "end" : "start"}
          className={cn(failed && "opacity-60", sending && "opacity-80")}
        >
          <BubbleContent>{message.text}</BubbleContent>
        </Bubble>
        <MessageFooter className={cn(mine ? "text-right" : "text-left")}>
          <span
            title={new Date(message.createdAt).toLocaleString()}
            className={cn(
              "text-muted-foreground text-[11px] tabular-nums",
              failed && "text-destructive"
            )}
          >
            {failed ? "Failed — press to retry" : relativeTime(message.createdAt)}
          </span>
        </MessageFooter>
      </MessageContent>
    </Message>
  )

  if (failed && onRetry) {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="block w-full cursor-pointer text-left"
        aria-label="Retry failed message"
      >
        {row}
      </button>
    )
  }
  return row
}

function MessageAvatarBlock({ name }: { name: string }) {
  return (
    <Avatar className="size-8">
      <AvatarFallback className="bg-secondary text-[10px]">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

function ThreadLoading() {
  return (
    <div
      className="flex flex-1 flex-col justify-end gap-3 pb-2"
      role="status"
      aria-label="Loading messages"
    >
      <ThreadLoadingRow mine={false} width="w-2/5" />
      <ThreadLoadingRow mine width="w-1/3" />
      <ThreadLoadingRow mine={false} width="w-1/2" />
      <ThreadLoadingRow mine width="w-1/4" />
    </div>
  )
}

function ThreadLoadingRow({ mine, width }: { mine: boolean; width: string }) {
  return (
    <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start")}>
      {!mine && <div className="size-8 animate-pulse rounded-full bg-muted" />}
      <div
        className={cn(
          width,
          "h-10 animate-pulse rounded-2xl bg-muted",
          mine ? "rounded-br-md" : "rounded-bl-md"
        )}
      />
    </div>
  )
}
