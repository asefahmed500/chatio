"use client"

import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"

import { applyIncomingMessage, conversationsKey } from "@/lib/chat-cache"
import { normalizeIncoming } from "@/lib/normalize"
import { connectSocket, disconnectSocket } from "@/lib/socket"
import { useChat } from "@/stores/chat"
import { useSession } from "@/stores/session"

/**
 * Owns the Socket.io lifecycle while the app shell is mounted:
 * - connects with the session token, surfaces connection status
 * - `message:new` → append to thread cache + unread badge + sidebar preview
 * - `conversation:updated` → refresh conversation metadata
 */
export function SocketManager() {
  const token = useSession((s) => s.token)
  const clearSession = useSession((s) => s.clearSession)
  const queryClient = useQueryClient()

  React.useEffect(() => {
    if (!token) return
    const socket = connectSocket(token)
    const { setConnection, markUnread } = useChat.getState()

    const onConnect = () => setConnection("online")
    const onDisconnect = () => setConnection("offline")
    const onConnectError = (error: Error) => {
      setConnection("offline")
      if (error.message.toLowerCase().includes("token")) {
        clearSession()
        window.location.href = "/login"
      }
    }
    const onNewMessage = (raw: unknown) => {
      try {
        const message = normalizeIncoming(raw as Parameters<typeof normalizeIncoming>[0])
        applyIncomingMessage(queryClient, message)
        if (message.conversation !== useChat.getState().activeConversationId) {
          markUnread(message.conversation)
        }
      } catch {
        // malformed payload — ignore rather than crash the socket
      }
    }
    const onConversationUpdated = () => {
      queryClient.invalidateQueries({ queryKey: conversationsKey })
    }

    setConnection("connecting")
    if (socket.connected) onConnect()
    socket.on("connect", onConnect)
    socket.on("disconnect", onDisconnect)
    socket.on("connect_error", onConnectError)
    socket.on("message:new", onNewMessage)
    socket.on("conversation:updated", onConversationUpdated)

    return () => {
      socket.off("connect", onConnect)
      socket.off("disconnect", onDisconnect)
      socket.off("connect_error", onConnectError)
      socket.off("message:new", onNewMessage)
      socket.off("conversation:updated", onConversationUpdated)
      disconnectSocket()
    }
  }, [token, clearSession, queryClient])

  return null
}
