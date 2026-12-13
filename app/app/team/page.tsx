"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { api } from "@/lib/api-client"

export default function TeamPage() {
  const queryClient = useQueryClient()
  const members = useQuery({ queryKey: ["members"], queryFn: api.members })
  const [email, setEmail] = useState("")
  const [role, setRole] = useState("AGENT")
  const [message, setMessage] = useState<string | null>(null)

  async function invite() {
    if (!email) return
    try {
      const result = await api.invite(email, role)
      setMessage(`Invite link: /${String(result.inviteUrl)}`)
      setEmail("")
      await queryClient.invalidateQueries({ queryKey: ["members"] })
    } catch {
      setMessage("Could not send the invitation")
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <h1 className="text-xl font-semibold">Team</h1>
      <p className="text-sm text-muted-foreground">Invite teammates and manage their roles.</p>
      <div className="mt-5 flex flex-wrap gap-2 rounded-lg border bg-white p-4">
        <Input placeholder="colleague@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className="max-w-xs" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-md border bg-white px-3 py-2 text-sm">
          <option value="AGENT">Agent</option>
          <option value="ADMIN">Admin</option>
          <option value="OWNER">Owner</option>
        </select>
        <Button onClick={invite}>Invite</Button>
      </div>
      {message && <p className="mt-3 break-all text-sm text-orange-700">{message}</p>}
      <div className="mt-5 overflow-hidden rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Role</th></tr>
          </thead>
          <tbody>
            {(members.data ?? []).map((m) => {
              const u = m.user as { name: string; email: string }
              return (
                <tr key={String(m.id)} className="border-t">
                  <td className="px-4 py-3 font-medium">{u.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-3"><Badge variant="secondary" className="text-[10px]">{String(m.role)}</Badge></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
