"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api-client"

const events = ["conversation.created", "conversation.updated", "message.created", "csat.received"]

export default function WebhooksPage() {
  const queryClient = useQueryClient()
  const hooks = useQuery({ queryKey: ["webhooks"], queryFn: api.webhooks })
  const [url, setUrl] = useState("")
  const [selected, setSelected] = useState<string[]>(["conversation.created"])
  const [secret, setSecret] = useState<string | null>(null)

  async function create() {
    const result = await api.createWebhook({ url, events: selected })
    setSecret(result.secret)
    setUrl("")
    await queryClient.invalidateQueries({ queryKey: ["webhooks"] })
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <h1 className="text-xl font-semibold">Outbound webhooks</h1>
      <p className="text-sm text-muted-foreground">Signed POST requests to any external system, retried up to five times.</p>
      <div className="mt-5 max-w-2xl space-y-3 rounded-lg border bg-white p-5">
        <Input placeholder="https://your-system.com/hooks/support" value={url} onChange={(e) => setUrl(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {events.map((event) => (
            <button
              key={event}
              onClick={() => setSelected((s) => s.includes(event) ? s.filter((x) => x !== event) : [...s, event])}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${selected.includes(event) ? "bg-orange-100 text-orange-700" : "bg-muted text-muted-foreground"}`}
            >
              {event}
            </button>
          ))}
        </div>
        <Button onClick={create} disabled={!url || !selected.length}>Add endpoint</Button>
        {secret && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs">
            <p className="font-medium text-amber-800">Signing secret — copy it now.</p>
            <code className="mt-2 block break-all text-amber-900">{secret}</code>
          </div>
        )}
      </div>
      <div className="mt-5 max-w-2xl overflow-hidden rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr><th className="px-4 py-3">URL</th><th className="px-4 py-3">Events</th><th /></tr>
          </thead>
          <tbody>
            {(hooks.data ?? []).map((h) => (
              <tr key={String(h.id)} className="border-t">
                <td className="px-4 py-3 font-medium">{String(h.url)}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{(h.events as string[]).join(", ")}</td>
                <td className="px-4 py-3 text-right">
                  <Button variant="ghost" size="sm" onClick={async () => { await api.deleteWebhook(String(h.id)); await queryClient.invalidateQueries({ queryKey: ["webhooks"] }) }}>Remove</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
