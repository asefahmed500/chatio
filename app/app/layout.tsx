"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"

import { ConversationList } from "@/components/chat/conversation-list"
import { SocketManager } from "@/components/socket-manager"
import { ConnectionBanner } from "@/components/chat/connection-banner"
import { Toaster } from "@/components/ui/toast"
import { useAuthGuard } from "@/hooks/use-auth-guard"
import { AppShellFallback } from "@/components/chat/app-shell-fallback"
import { disconnectSocket } from "@/lib/socket"
import { cn } from "@/lib/utils"
import { useChat } from "@/stores/chat"
import { useSession } from "@/stores/session"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready } = useAuthGuard()
  const pathname = usePathname()
  const router = useRouter()
  const queryClient = useQueryClient()
  const clearSession = useSession((s) => s.clearSession)
  const resetChat = useChat((s) => s.resetChat)

  // On mobile only one pane shows at a time: the list at /app, everything else
  // (thread, new-chat) takes over the viewport. Desktop shows both panes.
  const isRoot = pathname === "/app"

  const handleLogout = React.useCallback(() => {
    disconnectSocket()
    clearSession()
    resetChat()
    queryClient.clear()
    router.replace("/login")
  }, [clearSession, resetChat, queryClient, router])

  if (!ready) return <AppShellFallback />

  return (
    <div className="bg-background relative flex h-svh overflow-hidden">
      <SocketManager />
      <aside
        className={cn(
          "w-full flex-col border-hairline md:flex md:w-80 md:shrink-0 md:border-r",
          isRoot ? "flex" : "hidden"
        )}
      >
        <ConversationList onLogout={handleLogout} />
      </aside>
      <main className={cn("min-w-0 flex-1", isRoot ? "hidden md:block" : "block")}>
        {children}
      </main>
      <ConnectionBanner />
      <Toaster />
    </div>
  )
}
