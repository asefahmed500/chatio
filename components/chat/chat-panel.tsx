"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { ChatComposer } from "@/components/chat/composer"
import { GroupSettings } from "@/components/chat/group-settings"
import { MessageThread } from "@/components/chat/message-thread"
import { NewMessagesWatcher } from "@/components/chat/new-messages-watcher"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ArrowLeftIcon, SettingsIcon } from "lucide-react"

import { api } from "@/lib/api"
import { conversationsKey } from "@/lib/chat-cache"
import { displayName, initials, isGroup, memberCount } from "@/lib/conversation"
import type { Conversation } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useChat } from "@/stores/chat"
import { useSession } from "@/stores/session"

export function ChatPanel({ conversationId }: { conversationId: string }) {
  const selfId = useSession((s) => s.user?._id)
  const setActiveConversation = useChat((s) => s.setActiveConversation)
  const connection = useChat((s) => s.connection)
  const router = useRouter()
  const queryClient = useQueryClient()

  const { data: conversations } = useQuery({
    queryKey: conversationsKey,
    queryFn: ({ signal }) => api.conversations(signal),
    enabled: !!selfId,
  })

  const conversation: Conversation | undefined = conversations?.find(
    (c) => c._id === conversationId
  )

  React.useEffect(() => {
    setActiveConversation(conversationId)
    return () => setActiveConversation(null)
  }, [conversationId, setActiveConversation])

  const [settingsOpen, setSettingsOpen] = React.useState(false)

  const title = conversation ? displayName(conversation, selfId ?? "") : "…"

  const handleSlashAction = (action: "add-members" | "rename" | "leave") => {
    if (action === "leave") {
      if (!selfId || !conversation) return
      void api
        .removeParticipant(conversationId, selfId)
        .then(async () => {
          toast.add({ type: "success", title: "You left the group" })
          await queryClient.invalidateQueries({ queryKey: conversationsKey })
          router.replace("/app")
        })
        .catch(() => {
          toast.add({
            type: "error",
            title: "Couldn't leave the group",
            description: "Please try again.",
          })
        })
      return
    }
    setSettingsOpen(true)
  }

  return (
    <div className="bg-background relative flex h-full min-h-0 flex-col">
      <header className="border-hairline flex items-center gap-2 border-b px-3 py-2.5">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Back"
          nativeButton={false}
          render={<Link href="/app" />}
        >
          <ArrowLeftIcon />
        </Button>
        <Avatar className="size-9">
          <AvatarFallback
            className={cn(
              conversation && isGroup(conversation)
                ? "bg-brand-gradient text-white"
                : "bg-secondary"
            )}
          >
            {initials(title)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
          {conversation && isGroup(conversation) ? (
            <p className="text-muted-foreground truncate text-xs">
              {memberCount(conversation)} members · {connection === "online" ? "live" : connection === "connecting" ? "connecting…" : "reconnecting…"}
            </p>
          ) : (
            <p className="text-muted-foreground truncate text-xs">
              {connection === "online" ? "live" : connection === "connecting" ? "connecting…" : "reconnecting…"}
            </p>
          )}
        </div>
        <span
          aria-hidden
          className={cn(
            "mt-0.5 size-2 shrink-0 rounded-full",
            connection === "online"
              ? "bg-primary animate-pulse"
              : connection === "connecting"
                ? "bg-muted-foreground/50 animate-pulse"
                : "bg-destructive"
          )}
        />
        {conversation && isGroup(conversation) && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Group settings"
                  onClick={() => setSettingsOpen(true)}
                >
                  <SettingsIcon />
                </Button>
              }
            />
            <TooltipContent>Group settings</TooltipContent>
          </Tooltip>
        )}
      </header>

      {!selfId ? null : !conversation ? (
        // Unknown id (e.g. deep link before list loads) — show thread skeleton;
        // the message query still runs and will error out if truly invalid.
        <ThreadSkeleton />
      ) : (
        <>
          <MessageScrollerProvider autoScroll defaultScrollPosition="end">
            <MessageScroller className="min-h-0 flex-1">
              <MessageScrollerViewport aria-label="Messages">
                <MessageScrollerContent>
                  <MessageThread
                    conversationId={conversationId}
                    selfId={selfId}
                    conversation={conversation}
                  />
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <JumpToLatest />
            </MessageScroller>
            <NewMessagesWatcher conversationId={conversationId} selfId={selfId} />
          </MessageScrollerProvider>

          <ChatComposer conversation={conversation} onAction={handleSlashAction} />

          {isGroup(conversation) && (
            <GroupSettings
              conversation={conversation}
              selfId={selfId}
              open={settingsOpen}
              onOpenChange={setSettingsOpen}
            />
          )}
        </>
      )}
    </div>
  )
}

function JumpToLatest() {
  const newBelow = useChat((s) => s.newBelow)
  const activeId = useChat((s) => s.activeConversationId)
  const count = activeId ? (newBelow[activeId] ?? 0) : 0

  return (
    <MessageScrollerButton direction="end">
      {count > 0 ? (
        <span className="flex items-center gap-1 tabular-nums">
          ↓ {count} new {count === 1 ? "message" : "messages"}
        </span>
      ) : (
        <span aria-hidden>↓</span>
      )}
      <span className="sr-only">Scroll to latest messages</span>
    </MessageScrollerButton>
  )
}

function ThreadSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 p-4" aria-hidden>
      <div className="flex justify-start">
        <Skeleton className="h-10 w-2/5 rounded-2xl rounded-bl-md" />
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-10 w-1/3 rounded-2xl rounded-br-md" />
      </div>
      <div className="flex justify-start">
        <Skeleton className="h-10 w-1/2 rounded-2xl rounded-bl-md" />
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-10 w-1/4 rounded-2xl rounded-br-md" />
      </div>
      <p className="sr-only" role="status">
        Loading conversation…
      </p>
    </div>
  )
}
