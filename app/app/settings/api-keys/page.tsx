"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { api } from "@/lib/api-client"
import type { ApiKey } from "@/lib/types"

const scopes = [
  "tickets:read", "tickets:write", "messages:write", "contacts:read",
  "contacts:write", "kb:read", "kb:write", "analytics:read",
]

export default function ApiKeysPage() {
  const queryClient = useQueryClient()
  const keys = useQuery({ queryKey: ["apiKeys"], queryFn: api.apiKeys })
  const [name, setName] = useState("")
  const [selected, setSelected] = useState<string[]>(["tickets:read", "tickets:write"])
  const [created, setCreated] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: () => api.createApiKey(name, selected),
    onSuccess: async (result) => {
      setCreated(result.key)
      setName("")
      await queryClient.invalidateQueries({ queryKey: ["apiKeys"] })
    },
  })
  const revoke = useMutation({
    mutationFn: (id: string) => api.revokeApiKey(id),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["apiKeys"] }),
  })

  return (
    <div className="h-full overflow-y-auto p-6">
      <h1 className="text-xl font-semibold">API keys & MCP</h1>
      <p className="text-sm text-muted-foreground">Scoped credentials for external systems and AI clients.</p>

      <div className="mt-5 max-w-2xl space-y-4 rounded-lg border bg-white p-5">
        <Input placeholder="Key name, e.g. Zapier" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {scopes.map((scope) => (
            <button
              key={scope}
              onClick={() => setSelected((s) => s.includes(scope) ? s.filter((x) => x !== scope) : [...s, scope])}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${selected.includes(scope) ? "bg-orange-100 text-orange-700" : "bg-muted text-muted-foreground"}`}
            >
              {scope}
            </button>
          ))}
        </div>
        <Button onClick={() => create.mutate()} disabled={!name || !selected.length}>Create key</Button>
        {created && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs">
            <p className="font-medium text-amber-800">Copy this key now — it won&apos;t be shown again.</p>
            <code className="mt-2 block break-all text-amber-900">{created}</code>
            <p className="mt-2 text-amber-800">MCP endpoint: <code>{process.env.NEXT_PUBLIC_SOCKET_ORIGIN ?? "http://localhost:3101"}/mcp</code></p>
          </div>
        )}
      </div>

      <div className="mt-5 max-w-2xl overflow-hidden rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Scopes</th><th className="px-4 py-3" /></tr>
          </thead>
          <tbody>
            {(keys.data ?? []).map((k: ApiKey) => (
              <tr key={k.id} className="border-t">
                <td className="px-4 py-3 font-medium">{k.name}<span className="ml-2 font-mono text-xs text-muted-foreground">{k.prefix}…</span></td>
                <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{k.scopes.map((s) => <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>)}</div></td>
                <td className="px-4 py-3 text-right"><Button variant="ghost" size="sm" onClick={() => revoke.mutate(k.id)}>Revoke</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
