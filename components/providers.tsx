"use client"

import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { setAuthToken } from "@/lib/api"
import { initSend } from "@/lib/send"
import { useSession } from "@/stores/session"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  )

  React.useEffect(() => {
    initSend(queryClient)
  }, [queryClient])

  const token = useSession((s) => s.token)

  React.useEffect(() => {
    setAuthToken(token)
  }, [token])

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
