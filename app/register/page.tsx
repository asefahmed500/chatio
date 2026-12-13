"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { api, ApiError } from "@/lib/api-client"
import { useSession } from "@/stores/session"

export default function RegisterPage() {
  const router = useRouter()
  const setSession = useSession((s) => s.setSession)
  const [form, setForm] = useState({ name: "", email: "", password: "", tenantName: "", slug: "" })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await api.register(form)
      setSession(result.token, result.refreshToken, result.user)
      router.push("/app/inbox")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the workspace")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4 py-12">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="text-2xl">Create your workspace</CardTitle>
          <CardDescription>Set up a support inbox for your company in under a minute.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="name">Your name</Label><Input id="name" value={form.name} onChange={set("name")} required /></div>
              <div className="space-y-2"><Label htmlFor="email">Work email</Label><Input id="email" type="email" value={form.email} onChange={set("email")} required /></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="tenantName">Company name</Label><Input id="tenantName" value={form.tenantName} onChange={set("tenantName")} required /></div>
              <div className="space-y-2"><Label htmlFor="slug">Workspace URL</Label><Input id="slug" value={form.slug} onChange={set("slug")} placeholder="acme" required /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" value={form.password} onChange={set("password")} minLength={8} required /></div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>{loading ? "Creating…" : "Create workspace"}</Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Already have an account? <Link href="/login" className="font-medium text-orange-600 hover:underline">Sign in</Link>
          </p>
        </CardContent>
      </Card>
    </main>
  )
}
