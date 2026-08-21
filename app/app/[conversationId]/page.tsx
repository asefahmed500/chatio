"use client"

import { useParams } from "next/navigation"

import { ChatPanel } from "@/components/chat/chat-panel"

export default function ConversationPage() {
  const params = useParams<{ conversationId: string }>()
  const conversationId = params?.conversationId

  if (!conversationId) return null
  return <ChatPanel key={conversationId} conversationId={conversationId} />
}
