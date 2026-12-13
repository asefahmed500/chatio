"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Circle, Clock, MessageSquare, Plus, Send, UserRound, LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { api, ApiError } from "@/lib/api-client"
import { connectSocket } from "@/lib/realtime"
import { useSession } from "@/stores/session"
import type { Conversation, ConversationStatus, Priority } from "@/lib/types"

const statusColors: Record<ConversationStatus, string> = {
  OPEN: "bg-emerald-100 text-emerald-700",
  PENDING: "bg-amber-100 text-amber-700",
  RESOLVED: "bg-blue-100 text-blue-700",
  CLOSED: "bg-muted text-muted-foreground",
}
const priorityColors: Record<Priority, string> = {
  LOW: "bg-muted text-muted-foreground",
  NORMAL: "bg-sky-100 text-sky-700",
  HIGH: "bg-orange-100 text-orange-700",
  URGENT: "bg-red-100 text-red-700",
}

export default function InboxPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const user = useSession((s) => s.user)
  const selectedId = searchParams.get("c") ?? ""
  const [status, setStatus] = useState<ConversationStatus | "ALL">("ALL")
  const [search, setSearch] = useState(searchParams.get("q") ?? "")
  const [tab, setTab] = useState<"reply" | "note">("reply")
  const [draft, setDraft] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [newForm, setNewForm] = useState({ subject: "", body: "", contactName: "", contactEmail: "" })
  const [viewers, setViewers] = useState<Array<{ userId: string; name: string }>>([])
  const [typing, setTyping] = useState<string[]>([])
  const [showMacros, setShowMacros] = useState(false)

  const params = useMemo(() => {
    const p = new URLSearchParams()
    if (status !== "ALL") p.set("status", status)
    if (search) p.set("search", search)
    return p
  }, [status, search])

  const conversations = useQuery({
    queryKey: ["conversations", params.toString()],
    queryFn: () => api.conversations(params),
  })
  const selected = useQuery({
    queryKey: ["conversation", selectedId],
    queryFn: () => api.conversation(selectedId),
    enabled: Boolean(selectedId),
  })
  const messages = useQuery({
    queryKey: ["messages", selectedId],
    queryFn: () => api.messages(selectedId),
    enabled: Boolean(selectedId),
  })
  const macros = useQuery({ queryKey: ["macros"], queryFn: () => api.catalog("macros") })

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["conversations"] })
    void queryClient.invalidateQueries({ queryKey: ["conversation", selectedId] })
    void queryClient.invalidateQueries({ queryKey: ["messages", selectedId] })
  }, [queryClient, selectedId])

  useEffect(() => {
    const q = searchParams.get("q")
    if (q !== null) setSearch(q)
  }, [searchParams])

  useEffect(() => {
    if (!user) return
    const socket = connectSocket()
    const onNew = () => invalidate()
    const onUpdated = () => invalidate()
    const onMessage = (payload: { conversationId: string }) => {
      if (!selectedId || payload.conversationId === selectedId) invalidate()
    }
    const onJoin = (p: { conversationId: string; userId: string; name: string }) => {
      if (p.conversationId === selectedId) setViewers((v) => v.some((x) => x.userId === p.userId) ? v : [...v, p])
    }
    const onLeave = (p: { conversationId: string; userId: string }) => {
      if (p.conversationId === selectedId) {
        setViewers((v) => v.filter((x) => x.userId !== p.userId))
        setTyping((t) => t.filter((id) => id !== p.userId))
      }
    }
    const onTyping = (p: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (p.conversationId !== selectedId || p.userId === user.id) return
      setTyping((t) => p.isTyping ? (t.includes(p.userId) ? t : [...t, p.userId]) : t.filter((id) => id !== p.userId))
    }
    socket.on("conversation:new", onNew)
    socket.on("conversation:updated", onUpdated)
    socket.on("message:new", onMessage)
    socket.on("presence:join", onJoin)
    socket.on("presence:leave", onLeave)
    socket.on("presence:typing", onTyping)
    return () => {
      socket.off("conversation:new", onNew)
      socket.off("conversation:updated", onUpdated)
      socket.off("message:new", onMessage)
      socket.off("presence:join", onJoin)
      socket.off("presence:leave", onLeave)
      socket.off("presence:typing", onTyping)
    }
  }, [user, invalidate, selectedId])

  useEffect(() => {
    if (!selectedId) return
    const socket = connectSocket()
    socket.emit("conversation:watch", selectedId)
    return () => {
      socket.emit("conversation:unwatch", selectedId)
    }
  }, [selectedId])

  useEffect(() => {
    setDraft("")
    setError(null)
    setViewers([])
    setTyping([])
    if (!selectedId) return
    api.draft(selectedId).then((d) => d && setDraft(d.body)).catch(() => {})
  }, [selectedId])

  const send = useMutation({
    mutationFn: () =>
      api.sendMessage(
        selectedId,
        draft,
        tab === "note",
        selected.data?.version
      ),
    onSuccess: () => {
      setDraft("")
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not send the reply"),
  })

  const assign = useMutation({ mutationFn: () => api.assignToMe(selectedId), onSuccess: invalidate })
  const resolve = useMutation({ mutationFn: () => api.resolve(selectedId), onSuccess: invalidate })
  const changeStatus = useMutation({
    mutationFn: (next: ConversationStatus) => api.updateConversation(selectedId, { status: next }),
    onSuccess: invalidate,
  })
  const createConversation = useMutation({
    mutationFn: () => api.createConversation(newForm),
    onSuccess: (conv) => {
      setShowNew(false)
      setNewForm({ subject: "", body: "", contactName: "", contactEmail: "" })
      router.push(`/app/inbox?c=${conv.id}`)
      invalidate()
    },
  })

  const list = conversations.data?.items ?? []
  const active = selected.data

  return (
    <div className="flex h-full flex-col md:flex-row overflow-hidden">
      <section className="flex max-h-64 w-full shrink-0 flex-col overflow-hidden border-b bg-white md:max-h-none md:w-[340px] md:border-b-0 md:border-r">
        <div className="space-y-3 border-b p-3">
          <div className="flex items-center gap-2">
            <Input
              placeholder="Search conversations…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9"
            />
            <Button size="icon" className="size-9 shrink-0" title="New conversation" onClick={() => setShowNew((v) => !v)}>
              <Plus className="size-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {(["ALL", "OPEN", "PENDING", "RESOLVED"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  status === s ? "bg-orange-100 text-orange-700" : "bg-muted text-muted-foreground"
                }`}
              >
                {s === "ALL" ? "All" : s.toLowerCase()}
              </button>
            ))}
          </div>
          {showNew && (
            <div className="space-y-2 rounded-lg border bg-muted/40 p-2">
              <Input placeholder="Subject" value={newForm.subject} onChange={(e) => setNewForm((f) => ({ ...f, subject: e.target.value }))} />
              <Input placeholder="Customer name" value={newForm.contactName} onChange={(e) => setNewForm((f) => ({ ...f, contactName: e.target.value }))} />
              <Input placeholder="Customer email" value={newForm.contactEmail} onChange={(e) => setNewForm((f) => ({ ...f, contactEmail: e.target.value }))} />
              <Textarea placeholder="What happened?" value={newForm.body} onChange={(e) => setNewForm((f) => ({ ...f, body: e.target.value }))} rows={3} />
              <Button
                size="sm"
                className="w-full"
                disabled={!newForm.subject || !newForm.contactName || !newForm.body}
                onClick={() => createConversation.mutate()}
              >
                Create ticket
              </Button>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {conversations.isLoading && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
          {!conversations.isLoading && list.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">No conversations yet. Create one with the + button.</p>
          )}
          {list.map((c: Conversation) => (
            <button
              key={c.id}
              onClick={() => router.push(`/app/inbox?c=${c.id}`)}
              className={`w-full border-b px-4 py-3 text-left transition-colors ${
                c.id === selectedId ? "bg-orange-50" : "hover:bg-muted/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{c.contact.name}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{c.reference}</span>
              </div>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">{c.subject}</p>
              <div className="mt-2 flex items-center gap-1.5">
                <Badge variant="secondary" className={`text-[10px] ${statusColors[c.status]}`}>{c.status.toLowerCase()}</Badge>
                <Badge variant="secondary" className={`text-[10px] ${priorityColors[c.priority]}`}>{c.priority.toLowerCase()}</Badge>
                {c.assignee && <span className="ml-auto text-[10px] text-muted-foreground">{c.assignee.name}</span>}
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="flex min-w-0 flex-1 flex-col bg-white">
        {!active ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <InboxIcon />
            <p className="text-sm">Select a conversation to get started</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-base font-semibold">{active.subject}</h1>
                <p className="text-xs text-muted-foreground">
                  {active.reference} · {active.contact.name} · via {active.channel.toLowerCase()}
                </p>
                {viewers.length > 0 && (
                  <div className="mt-1 flex items-center gap-1">
                    {viewers.slice(0, 5).map((v) => (
                      <span key={v.userId} title={`${v.name} is viewing`} className="flex size-5 items-center justify-center rounded-full bg-orange-100 text-[9px] font-medium text-orange-700">
                        {v.name.slice(0, 2).toUpperCase()}
                      </span>
                    ))}
                    <span className="ml-1 text-[10px] text-muted-foreground">also viewing</span>
                  </div>
                )}
              </div>
              <select
                value={active.status}
                onChange={(e) => changeStatus.mutate(e.target.value as ConversationStatus)}
                className="rounded-md border bg-white px-2 py-1.5 text-xs"
              >
                {(["OPEN", "PENDING", "RESOLVED", "CLOSED"] as const).map((s) => (
                  <option key={s} value={s}>{s.toLowerCase()}</option>
                ))}
              </select>
              <select
                value={active.priority}
                onChange={(e) => api.updateConversation(active.id, { priority: e.target.value as Priority }).then(invalidate)}
                className="rounded-md border bg-white px-2 py-1.5 text-xs"
              >
                {(["LOW", "NORMAL", "HIGH", "URGENT"] as const).map((p) => (
                  <option key={p} value={p}>{p.toLowerCase()}</option>
                ))}
              </select>
              {!active.assignee && <Button size="sm" variant="outline" onClick={() => assign.mutate()}><UserRound className="mr-1 size-3.5" />Assign to me</Button>}
              <Button size="sm" variant="outline" onClick={() => resolve.mutate()}><Check className="mr-1 size-3.5" />Resolve</Button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {messages.isLoading && <p className="text-sm text-muted-foreground">Loading messages…</p>}
              {(messages.data?.items ?? []).map((m) => (
                <div key={m.id} className={`flex ${m.authorType === "AGENT" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.isInternal
                      ? "border border-amber-300 bg-amber-50"
                      : m.authorType === "AGENT"
                        ? "bg-orange-500 text-white"
                        : "bg-muted"
                  }`}>
                    {m.isInternal && <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase text-amber-700"><LockKeyhole className="size-3" />Internal note</p>}
                    <p className="whitespace-pre-wrap">{m.body}</p>
                    <p className={`mt-1 text-[10px] ${m.authorType === "AGENT" && !m.isInternal ? "text-orange-100" : "text-muted-foreground"}`}>
                      {m.author?.name ?? m.contact?.name ?? "System"} · {new Date(m.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t p-4">
              {typing.length > 0 && (
                <div className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  A teammate is typing a reply on this conversation — check before sending.
                </div>
              )}
              <div className="mb-2 flex items-center gap-1">
                <button
                  onClick={() => setTab("reply")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${tab === "reply" ? "bg-orange-100 text-orange-700" : "text-muted-foreground"}`}
                >
                  <MessageSquare className="mr-1 inline size-3" />Reply
                </button>
                <button
                  onClick={() => setTab("note")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${tab === "note" ? "bg-amber-100 text-amber-700" : "text-muted-foreground"}`}
                >
                  <LockKeyhole className="mr-1 inline size-3" />Internal note
                </button>
                <button
                  onClick={() => setShowMacros((v) => !v)}
                  className="ml-auto rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Saved replies
                </button>
              </div>
              {showMacros && (
                <div className="mb-2 max-h-40 overflow-y-auto rounded-md border bg-white p-1">
                  {(macros.data ?? []).map((macro) => (
                    <button
                      key={String(macro.id)}
                      className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-muted"
                      onClick={() => {
                        const rendered = String(macro.body)
                          .replaceAll("{{customer.name}}", active?.contact.name ?? "there")
                          .replaceAll("{{ticket.id}}", active?.reference ?? "")
                          .replaceAll("{{agent.name}}", user?.name ?? "")
                        setDraft((d) => (d ? `${d}\n${rendered}` : rendered))
                        setShowMacros(false)
                      }}
                    >
                      <span className="font-medium">{String(macro.name)}</span>
                      <span className="ml-2 text-muted-foreground">{String(macro.body).slice(0, 60)}…</span>
                    </button>
                  ))}
                  {macros.data?.length === 0 && <p className="p-2 text-xs text-muted-foreground">No saved replies yet.</p>}
                </div>
              )}
              <Textarea
                value={draft}
                placeholder={tab === "note" ? "Notes are only visible to your team…" : "Write a reply…"}
                onChange={(e) => {
                  setDraft(e.target.value)
                  connectSocket().emit("conversation:typing", { conversationId: selectedId, isTyping: true })
                }}
                onBlur={() => connectSocket().emit("conversation:typing", { conversationId: selectedId, isTyping: false })}
                rows={3}
              />
              {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
              <div className="mt-2 flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => api.saveDraft(selectedId, draft).then(() => setError(null))}
                >
                  Save draft
                </Button>
                <Button size="sm" disabled={!draft.trim() || send.isPending} onClick={() => send.mutate()}>
                  <Send className="mr-1 size-3.5" />{tab === "note" ? "Add note" : "Send reply"}
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      {active && (
        <aside className="hidden w-64 shrink-0 border-l bg-white p-5 lg:block">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-orange-100 font-medium text-orange-700">
              {active.contact.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{active.contact.name}</p>
              <p className="truncate text-xs text-muted-foreground">{active.contact.email ?? "No email"}</p>
            </div>
          </div>
          <div className="mt-5 space-y-3 text-xs">
            <Info label="Status" value={active.status.toLowerCase()} />
            <Info label="Priority" value={active.priority.toLowerCase()} />
            <Info label="Channel" value={active.channel.toLowerCase()} />
            <Info label="Assignee" value={active.assignee?.name ?? "Unassigned"} />
            <Info label="Created" value={new Date(active.createdAt).toLocaleDateString()} />
          </div>
          <div className="mt-5 flex flex-wrap gap-1.5">
            {active.tags.map((t) => <Badge key={t.id} variant="secondary" className="text-[10px]">{t.name}</Badge>)}
          </div>
          <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
            {active.firstResponseAt ? <><Check className="size-3.5 text-emerald-600" /> First response sent</> : <><Clock className="size-3.5 text-amber-600" /> Awaiting first response</>}
          </div>
        </aside>
      )}
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  )
}

function InboxIcon() {
  return <Circle className="size-10 text-orange-300" />
}
