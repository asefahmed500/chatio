"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "@/stores/session"

export function useAuthGuard() {
  const router = useRouter()
  const token = useSession((s) => s.token)

  useEffect(() => {
    if (!token) router.replace("/login")
  }, [token, router])

  return { ready: Boolean(token) }
}
