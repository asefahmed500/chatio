"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

import type { User } from "@/lib/types"

interface SessionState {
  token: string | null
  user: User | null
  setSession: (token: string, user: User) => void
  setUser: (user: User) => void
  clearSession: () => void
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      clearSession: () => set({ token: null, user: null }),
    }),
    {
      name: "pulsechat-session",
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
)
