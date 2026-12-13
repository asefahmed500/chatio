"use client"

import { useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { api, ApiError } from "@/lib/api-client"
import { useSession } from "@/stores/session"

export default function InvitePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const setSession = useSession((s) => s.setSession)
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      const result = await api.acceptInvite(token, { name, password })
      setSession(result.token, result.refreshToken, result.user)
      router.push("/app/inbox")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not accept the invitation")
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Join your team</CardTitle>
          <CardDescription>You&apos;ve been invited to a ChatIO workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2"><Label htmlFor="name">Your name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div className="space-y-2"><Label htmlFor="password">Choose a password</Label><Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full">Accept invitation</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
