"use client"

import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { connectSocket, disconnectSocket } from "@/lib/realtime"
import { useSession } from "@/stores/session"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false },
        },
      })
  )

  const token = useSession((s) => s.token)

  React.useEffect(() => {
    if (!token) {
      disconnectSocket()
      return
    }
    const socket = connectSocket()
    return () => {
      socket.off("conversation:new")
      socket.off("conversation:updated")
      socket.off("message:new")
    }
  }, [token])

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
