import { format, isToday, isYesterday, formatDistanceToNowStrict } from "date-fns"

import type { Conversation, DirectConversation, GroupConversation } from "@/lib/types"

export function isGroup(conversation: Conversation): conversation is GroupConversation {
  return conversation.type === "group"
}

export function displayName(conversation: Conversation, selfId: string): string {
  if (isGroup(conversation)) return conversation.name
  const direct = conversation as DirectConversation
  return direct.participant?._id === selfId ? "You" : (direct.participant?.name ?? "Unknown")
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("")
}

export function memberCount(conversation: Conversation): number {
  return isGroup(conversation) ? conversation.participants.length : 2
}

/** Sidebar timestamp: time today, "Yesterday", short date otherwise. */
export function listTimestamp(iso: string): string {
  const date = new Date(iso)
  if (isToday(date)) return format(date, "HH:mm")
  if (isYesterday(date)) return "Yesterday"
  return format(date, "d MMM")
}

export function relativeTime(iso: string): string {
  return `${formatDistanceToNowStrict(new Date(iso))} ago`
}

/** Day divider label: "Today" / "Yesterday" / "12 August 2026". */
export function dayLabel(iso: string): string {
  const date = new Date(iso)
  if (isToday(date)) return "Today"
  if (isYesterday(date)) return "Yesterday"
  return format(date, "d MMMM yyyy")
}

export function dayKey(iso: string): string {
  return new Date(iso).toDateString()
}

/** Guarded last-message preview — the API returns `{}` for fresh threads. */
export function lastMessageText(conversation: Conversation): string | null {
  return conversation.lastMessage?.text ?? null
}

export function lastMessageSenderName(conversation: Conversation, selfId: string): string | null {
  if (!isGroup(conversation)) return null
  const sender = conversation.lastMessage?.sender
  if (!sender) return null
  if (sender === selfId) return "You"
  return (
    conversation.participants.find((p) => p._id === sender)?.name?.split(" ")[0] ?? null
  )
}
