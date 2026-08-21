"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { api, setAuthToken } from "@/lib/api"
import { useSession } from "@/stores/session"

/**
 * Client-side auth guard. Runs after mount (zustand-persist has already merged
 * localStorage by then), then explicitly rehydrates for safety, validates the
 * token against /auth/me, and only then lets the shell render.
 */
export function useAuthGuard() {
  const router = useRouter()
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    void Promise.resolve(useSession.persist.rehydrate()).then(() => {
      if (cancelled) return
      const { token, setUser, clearSession } = useSession.getState()
      if (!token) {
        router.replace("/login")
        return
      }
      // Module token may not be set yet on a hard load — set it synchronously
      // so /auth/me doesn't race the Providers effect.
      setAuthToken(token)
      api
        .me()
        .then((user) => {
          if (cancelled) return
          setUser(user)
          setReady(true)
        })
        .catch(() => {
          if (cancelled) return
          clearSession()
          router.replace("/login")
        })
    })

    return () => {
      cancelled = true
    }
  }, [router])

  return { ready }
}
