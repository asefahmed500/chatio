"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { SessionUser } from "@/lib/types"

interface SessionState {
  token: string | null
  refreshToken: string | null
  user: SessionUser | null
  setSession: (token: string, refreshToken: string, user: SessionUser) => void
  setTokens: (token: string, refreshToken?: string) => void
  setUser: (user: SessionUser) => void
  clearSession: () => void
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      user: null,
      setSession: (token, refreshToken, user) => set({ token, refreshToken, user }),
      setTokens: (token, refreshToken) =>
        set((s) => ({ token, refreshToken: refreshToken ?? s.refreshToken })),
      setUser: (user) => set({ user }),
      clearSession: () => set({ token: null, refreshToken: null, user: null }),
    }),
    {
      name: "chatio-session",
      partialize: (s) => ({ token: s.token, refreshToken: s.refreshToken, user: s.user }),
    }
  )
)
