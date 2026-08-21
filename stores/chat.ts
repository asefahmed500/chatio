"use client"

import { create } from "zustand"

export type ConnectionStatus = "connecting" | "online" | "offline"

interface ChatState {
  activeConversationId: string | null
  unread: Record<string, number>
  connection: ConnectionStatus
  newBelow: Record<string, number>
  setActiveConversation: (id: string | null) => void
  setConnection: (status: ConnectionStatus) => void
  markUnread: (conversationId: string, count?: number) => void
  clearUnread: (conversationId: string) => void
  bumpNewBelow: (conversationId: string, count: number) => void
  clearNewBelow: (conversationId: string) => void
  resetChat: () => void
}

export const useChat = create<ChatState>((set) => ({
  activeConversationId: null,
  unread: {},
  connection: "connecting",
  newBelow: {},
  setActiveConversation: (id) =>
    set((state) => ({
      activeConversationId: id,
      unread: id ? { ...state.unread, [id]: 0 } : state.unread,
      newBelow: id ? { ...state.newBelow, [id]: 0 } : state.newBelow,
    })),
  setConnection: (connection) => set({ connection }),
  markUnread: (conversationId, count = 1) =>
    set((state) => ({
      unread: { ...state.unread, [conversationId]: (state.unread[conversationId] ?? 0) + count },
    })),
  clearUnread: (conversationId) =>
    set((state) => ({ unread: { ...state.unread, [conversationId]: 0 } })),
  bumpNewBelow: (conversationId, count) =>
    set((state) => ({
      newBelow: { ...state.newBelow, [conversationId]: (state.newBelow[conversationId] ?? 0) + count },
    })),
  clearNewBelow: (conversationId) =>
    set((state) => ({ newBelow: { ...state.newBelow, [conversationId]: 0 } })),
  resetChat: () =>
    set({ activeConversationId: null, unread: {}, newBelow: {}, connection: "connecting" }),
}))
