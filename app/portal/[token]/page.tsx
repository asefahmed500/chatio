"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api-client"

export default function CustomerPortalPage() {
  const { token } = useParams<{ token: string }>()
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [reply, setReply] = useState("")
  const [newTicket, setNewTicket] = useState(false)
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")

  const overview = useQuery({ queryKey: ["portal", token], queryFn: () => api.portalOverview(token) })
  const thread = useQuery({
    queryKey: ["portal-thread", token, selected],
    queryFn: () => api.portalConversation(token, selected!),
    enabled: Boolean(selected),
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["portal", token] }).then(() =>
    queryClient.invalidateQueries({ queryKey: ["portal-thread", token, selected] })
  )

  return (
    <main className="min-h-screen bg-[#FAFAF8] p-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Your support tickets</h1>
            <p className="text-sm text-muted-foreground">
              {overview.data ? `${overview.data.contact.name} · ${overview.data.contact.email ?? ""}` : "Loading…"}
            </p>
          </div>
          <Button onClick={() => setNewTicket((v) => !v)}>{newTicket ? "Cancel" : "New ticket"}</Button>
        </div>

        {newTicket && (
          <div className="mb-5 space-y-2 rounded-lg border bg-white p-4">
            <Input placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <Textarea placeholder="Describe your issue" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
            <Button
              disabled={!subject || !body}
              onClick={async () => {
                await api.portalCreate(token, subject, body)
                setSubject(""); setBody(""); setNewTicket(false); await refresh()
              }}
            >
              Submit ticket
            </Button>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-[320px_1fr]">
          <div className="overflow-hidden rounded-lg border bg-white">
            {(overview.data?.conversations ?? []).map((c) => (
              <button
                key={c.id}
                onClick={() => setSelected(c.id)}
                className={`w-full border-b px-4 py-3 text-left ${selected === c.id ? "bg-orange-50" : "hover:bg-muted/50"}`}
              >
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{c.reference}</span><span>{c.status.toLowerCase()}</span>
                </div>
                <p className="mt-1 truncate text-sm font-medium">{c.subject}</p>
                <p className="text-[11px] text-muted-foreground">{new Date(c.createdAt).toLocaleDateString()}</p>
              </button>
            ))}
            {overview.data?.conversations.length === 0 && <p className="p-4 text-sm text-muted-foreground">No tickets yet.</p>}
          </div>

          <div className="rounded-lg border bg-white p-5">
            {!selected ? <p className="text-sm text-muted-foreground">Choose a ticket to see the conversation.</p> : (
              <>
                <h2 className="font-semibold">{thread.data?.subject}</h2>
                <p className="mb-4 text-xs text-muted-foreground">{thread.data?.reference} · {thread.data?.status}</p>
                <div className="max-h-96 space-y-3 overflow-y-auto">
                  {(thread.data?.messages ?? []).map((m) => (
                    <div key={m.id} className={`rounded-lg p-3 text-sm ${m.authorType === "CONTACT" ? "ml-auto bg-orange-500 max-w-[80%] text-white" : "max-w-[80%] bg-muted"}`}>
                      <p className="whitespace-pre-wrap">{m.body}</p>
                      <p className="mt-1 text-[10px] opacity-70">{new Date(m.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
                <Textarea className="mt-4" rows={3} placeholder="Write a reply…" value={reply} onChange={(e) => setReply(e.target.value)} />
                <div className="mt-2 flex justify-end">
                  <Button
                    disabled={!reply.trim()}
                    onClick={async () => {
                      await api.portalReply(token, selected, reply)
                      setReply("")
                      await refresh()
                    }}
                  >
                    Send reply
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
