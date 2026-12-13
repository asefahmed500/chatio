"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api-client"

export default function PortalSettingsPage() {
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState<string | null>(null)

  async function send() {
    const result = await api.portalLink(email)
    setMessage(result.matches ? `Portal link sent to ${email}.` : "No contact found with that email.")
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <h1 className="text-xl font-semibold">Customer portal</h1>
      <p className="text-sm text-muted-foreground">
        Customers get a signed link — no password — to view their tickets, reply and rate support.
      </p>
      <div className="mt-5 max-w-xl space-y-4 rounded-lg border bg-white p-5">
        <Input placeholder="customer@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button onClick={send} disabled={!email}>Send portal link</Button>
        {message && <p className="text-sm text-emerald-700">{message}</p>}
        <p className="text-xs text-muted-foreground">
          Email delivery requires SMTP configuration. The signed link is also returned by the API so
          you can deliver it through your own system.
        </p>
      </div>
    </div>
  )
}
