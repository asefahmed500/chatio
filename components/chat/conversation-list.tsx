"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  LogOutIcon,
  MessageCircleIcon,
  SearchIcon,
  SquarePenIcon,
  UsersIcon,
} from "lucide-react"

import { Logo } from "@/components/logo"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { api } from "@/lib/api"
import { conversationsKey } from "@/lib/chat-cache"
import {
  displayName,
  initials,
  lastMessageSenderName,
  lastMessageText,
  listTimestamp,
} from "@/lib/conversation"
import type { Conversation } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useChat } from "@/stores/chat"
import { useSession } from "@/stores/session"

interface ConversationListProps {
  onLogout: () => void
}

export function ConversationList({ onLogout }: ConversationListProps) {
  const selfId = useSession((s) => s.user?._id)
  const activeConversationId = useChat((s) => s.activeConversationId)
  const unread = useChat((s) => s.unread)
  const connection = useChat((s) => s.connection)
  const [filter, setFilter] = React.useState("")

  const { data, isPending, isError, refetch, isRefetching } = useQuery({
    queryKey: conversationsKey,
    queryFn: ({ signal }) => api.conversations(signal),
    enabled: !!selfId,
  })

  const conversations = React.useMemo(() => {
    if (!data || !filter.trim()) return data ?? []
    const needle = filter.trim().toLowerCase()
    return data.filter((c) => displayName(c, selfId ?? "").toLowerCase().includes(needle))
  }, [data, filter, selfId])

  return (
    <div className="bg-section flex h-full min-h-0 flex-col">
      <header className="flex flex-col gap-3 p-3">
        <div className="flex items-center justify-between">
          <Link href="/app" className="flex min-w-0 items-center gap-2" aria-label="ChatIO">
            <Logo size={26} />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Button
            className="h-9 flex-1"
            size="sm"
            nativeButton={false}
            render={<Link href="/app/new" />}
          >
            <SquarePenIcon data-icon="inline-start" />
            New chat
          </Button>
          <Button
            className="h-9"
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/app/new?tab=group" />}
          >
            <UsersIcon data-icon="inline-start" />
            Group
          </Button>
        </div>

        <InputGroup>
          <SearchIcon data-icon="leading" />
          <InputGroupInput
            placeholder="Filter conversations"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </InputGroup>
      </header>

      <div className="text-muted-foreground flex items-center gap-1.5 px-4 pb-1 text-[11px] font-medium tracking-wide uppercase">
        Chats
        <span
          aria-hidden
          className={cn(
            "size-1.5 rounded-full",
            connection === "online"
              ? "bg-primary"
              : connection === "connecting"
                ? "bg-muted-foreground/50 animate-pulse"
                : "bg-destructive"
          )}
        />
        <span className="sr-only">
          {connection === "online" ? "Connected" : connection === "connecting" ? "Connecting" : "Reconnecting"}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {isPending ? (
          <ListSkeleton />
        ) : isError ? (
          <ListError onRetry={() => refetch()} retrying={isRefetching} />
        ) : conversations.length === 0 ? (
          data && data.length === 0 ? (
            <NoConversations />
          ) : (
            <p className="text-muted-foreground px-4 py-8 text-center text-sm">
              No conversations match “{filter}”.
            </p>
          )
        ) : (
          <ul className="flex flex-col gap-0.5">
            {conversations.map((conversation) => (
              <ConversationRow
                key={conversation._id}
                conversation={conversation}
                selfId={selfId ?? ""}
                active={conversation._id === activeConversationId}
                unreadCount={unread[conversation._id] ?? 0}
              />
            ))}
          </ul>
        )}
      </div>

      <CurrentUserFooter onLogout={onLogout} />
    </div>
  )
}

function CurrentUserFooter({ onLogout }: { onLogout: () => void }) {
  const user = useSession((s) => s.user)

  return (
    <footer className="border-hairline flex items-center gap-2.5 border-t px-3 py-2.5">
      <Avatar className="size-9">
        <AvatarFallback className="bg-brand-gradient text-xs text-white">
          {initials(user?.name ?? "?")}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{user?.name ?? "Signed in"}</span>
        <span className="text-muted-foreground block truncate text-xs tabular-nums">
          {user?.phone ?? ""}
        </span>
      </span>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              aria-label="Sign out"
              className="text-muted-foreground hover:text-destructive gap-1.5"
              onClick={onLogout}
            >
              <LogOutIcon data-icon="inline-start" />
              Sign out
            </Button>
          }
        />
        <TooltipContent>Sign out of ChatIO</TooltipContent>
      </Tooltip>
    </footer>
  )
}

function ConversationRow({
  conversation,
  selfId,
  active,
  unreadCount,
}: {
  conversation: Conversation
  selfId: string
  active: boolean
  unreadCount: number
}) {
  const name = displayName(conversation, selfId)
  const preview = lastMessageText(conversation)
  const senderPrefix = lastMessageSenderName(conversation, selfId)
  const stamp = listTimestamp(conversation.lastMessage?.createdAt ?? conversation.updatedAt)

  return (
    <li>
      <Link
        href={`/app/${conversation._id}`}
        className={cn(
          "flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors",
          active ? "bg-accent text-accent-foreground" : "hover:bg-background"
        )}
      >
        <Avatar className="size-10">
          <AvatarFallback
            className={cn(
              active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
            )}
          >
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="text-muted-foreground shrink-0 text-[11px] tabular-nums">
              {stamp}
            </span>
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className="text-muted-foreground truncate text-[13px]">
              {preview === null ? (
                conversation.type === "group" ? "New group — say hi" : "No messages yet"
              ) : (
                <>
                  {senderPrefix && <span className="font-medium">{senderPrefix}: </span>}
                  {preview}
                </>
              )}
            </span>
            {unreadCount > 0 && (
              <Badge className="h-5 min-w-5 shrink-0 rounded-full px-1.5 tabular-nums">
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            )}
          </span>
        </span>
      </Link>
    </li>
  )
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-1 p-1" aria-hidden>
      {Array.from({ length: 7 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 px-2.5 py-2">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  )
}

function ListError({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <p className="text-sm">Couldn&apos;t load your conversations.</p>
      <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
        {retrying ? "Retrying…" : "Retry"}
      </Button>
    </div>
  )
}

function NoConversations() {
  return (
    <Empty className="py-10">
      <EmptyMedia variant="icon">
        <MessageCircleIcon />
      </EmptyMedia>
      <EmptyTitle>No conversations yet</EmptyTitle>
      <EmptyDescription>Find someone by name or number and say hello.</EmptyDescription>
    </Empty>
  )
}
