"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { api, ApiError, API_BASE } from "@/lib/api-client"
import { useSession } from "@/stores/session"

export default function LoginPage() {
  const router = useRouter()
  const setSession = useSession((s) => s.setSession)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [demo, setDemo] = useState<Array<{ email: string; password: string; name: string; role: string; tenantName: string }>>([])

  useEffect(() => {
    fetch(`${API_BASE}/auth/demo-credentials`)
      .then((r) => (r.ok ? r.json() : { credentials: [] }))
      .then((data) => setDemo(data.credentials ?? []))
      .catch(() => setDemo([]))
  }, [])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await api.login(email, password)
      setSession(result.token, result.refreshToken, result.user)
      router.push("/app/inbox")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign in failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Sign in to ChatIO</CardTitle>
          <CardDescription>Your team&apos;s shared support inbox.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {demo.length > 0 && (
              <div className="space-y-2 rounded-md border border-dashed bg-muted/40 p-3">
                <Label htmlFor="demo">Demo accounts (local development)</Label>
                <select
                  id="demo"
                  defaultValue=""
                  onChange={(e) => {
                    const account = demo.find((d) => d.email === e.target.value)
                    if (account) {
                      setEmail(account.email)
                      setPassword(account.password)
                      setError(null)
                    }
                  }}
                  className="w-full rounded-md border bg-white px-3 py-2 text-sm"
                >
                  <option value="">Choose an account to fill in…</option>
                  {demo.map((account) => (
                    <option key={account.email} value={account.email}>
                      {account.tenantName} · {account.name} ({account.role.toLowerCase()}) — {account.email} / {account.password}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Work email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            New here? <Link href="/register" className="font-medium text-orange-600 hover:underline">Create a workspace</Link>
          </p>
        </CardContent>
      </Card>
    </main>
  )
}
