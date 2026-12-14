"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Check,
  Clock,
  Inbox,
  Info,
  Keyboard,
  LockKeyhole,
  Plus,
  Search,
  Send,
  UserRound,
  X,
} from "lucide-react"

import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useActionDone } from "@/hooks/use-action-done"
import { api, ApiError } from "@/lib/api-client"
import { useIsMac } from "@/lib/keyboard"
import { connectSocket } from "@/lib/realtime"
import { useSession } from "@/stores/session"
import type { Conversation, ConversationStatus, Message as MessageRecord, Priority } from "@/lib/types"
import { cn } from "@/lib/utils"

const views = [
  ["all", "All"],
  ["mine", "Mine"],
  ["open", "Needs reply"],
  ["urgent", "Urgent"],
] as const
type View = (typeof views)[number][0]

const statusItems = [
  { value: "OPEN", label: "Open" },
  { value: "PENDING", label: "Pending" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
]
const priorityItems = [
  { value: "LOW", label: "Low" },
  { value: "NORMAL", label: "Normal" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
]
const statusLabel = Object.fromEntries(statusItems.map((item) => [item.value, item.label])) as Record<ConversationStatus, string>

const SHORTCUTS: Array<[keys: string, description: string]> = [
  ["J / K", "Move to the next / previous ticket"],
  ["R", "Write a reply"],
  ["N", "Add an internal note"],
  ["A", "Assign the ticket to me"],
  ["E", "Resolve the ticket"],
  ["/", "Search conversations"],
  ["?", "Show this help"],
  ["Esc", "Close panels"],
]

const emptyNewForm = { subject: "", body: "", contactName: "", contactEmail: "" }

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")

export default function InboxPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const user = useSession((s) => s.user)
  const selectedId = searchParams.get("c") ?? ""
  const [view, setView] = useState<View>("all")
  const [search, setSearch] = useState(searchParams.get("q") ?? "")
  const [tab, setTab] = useState<"reply" | "note">("reply")
  const [draft, setDraft] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [newForm, setNewForm] = useState(emptyNewForm)
  const [viewers, setViewers] = useState<Array<{ userId: string; name: string }>>([])
  const [typing, setTyping] = useState<string[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkConfirm, setBulkConfirm] = useState(false)
  const [bulkError, setBulkError] = useState<string | null>(null)
  const [newError, setNewError] = useState<string | null>(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const isMac = useIsMac()

  const params = useMemo(() => {
    const p = new URLSearchParams()
    if (view === "mine") p.set("assigneeId", "me")
    if (view === "open") p.set("status", "OPEN")
    if (view === "urgent") p.set("priority", "URGENT")
    if (search) p.set("search", search)
    return p
  }, [view, search])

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

  const openConversation = useCallback(
    (id: string) => {
      // Keep the active search and filters when moving between tickets, and
      // dismiss the new-ticket dialog if it was open.
      const next = new URLSearchParams(searchParams.toString())
      next.set("c", id)
      next.delete("new")
      setShowNew(false)
      router.push(`/app/inbox?${next.toString()}`)
    },
    [router, searchParams]
  )

  // A selection only makes sense for the rows currently on screen.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting a selection when its rows disappear
  useEffect(() => setSelectedIds([]), [search])

  useEffect(() => {
    const q = searchParams.get("q")
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is the source of truth for the search box
    if (q !== null) setSearch(q)
  }, [searchParams])

  useEffect(() => {
    if (!user) return
    const socket = connectSocket()
    // Realtime events can arrive in bursts: a bulk update emits one event per
    // ticket. Collapse a burst into a single refetch.
    let timer: number | undefined
    const refreshSoon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(invalidate, 150)
    }
    const onNew = () => refreshSoon()
    const onUpdated = () => refreshSoon()
    const onMessage = (payload: { conversationId: string }) => {
      if (!selectedId || payload.conversationId === selectedId) refreshSoon()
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
      window.clearTimeout(timer)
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- switching tickets resets its draft and presence state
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
  const changePriority = (priority: Priority) =>
    api.updateConversation(selectedId, { priority }).then(invalidate).catch(() => setError("Could not change the priority"))
  const saveDraft = useMutation({
    mutationFn: () => api.saveDraft(selectedId, draft),
    onSuccess: () => setError(null),
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not save the draft"),
  })
  const draftSaved = useActionDone(saveDraft.isSuccess, saveDraft.submittedAt)
  const createConversation = useMutation({
    mutationFn: () => api.createConversation(newForm),
    onSuccess: (conv) => {
      setShowNew(false)
      setNewForm(emptyNewForm)
      setNewError(null)
      router.push(`/app/inbox?c=${conv.id}`)
      invalidate()
    },
    // The dialog stays open and shows the error next to the form.
    onError: (err) => setNewError(err instanceof ApiError ? err.message : "Could not create the ticket"),
  })

  const list = conversations.data?.items ?? []
  const active = selected.data

  const bulk = useMutation({
    mutationFn: (changes: Record<string, unknown>) => api.bulkConversations(selectedIds, changes),
    onSuccess: () => {
      setSelectedIds([])
      setBulkConfirm(false)
      setBulkError(null)
      invalidate()
    },
    onError: (err) => setBulkError(err instanceof ApiError ? err.message : "Bulk action failed"),
  })

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ?new=1 opens the dialog
    if (searchParams.get("new") === "1") setShowNew(true)
  }, [searchParams])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTypingTarget =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable === true

      if (event.key === "Escape") {
        setShowShortcuts(false)
        return
      }
      // While a dialog or menu is open, keys belong to that overlay.
      if (showShortcuts) return
      if (isTypingTarget || event.metaKey || event.ctrlKey || event.altKey) return
      if (target?.closest('[role="dialog"], [role="menu"], [role="listbox"]')) return

      const key = event.key.toLowerCase()
      if (key === "?") {
        event.preventDefault()
        setShowShortcuts(true)
        return
      }
      if (key === "/") {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (key === "j" || key === "k") {
        if (list.length === 0) return
        event.preventDefault()
        const index = list.findIndex((item) => item.id === selectedId)
        const next = key === "j" ? Math.min(index + 1, list.length - 1) : Math.max(index - 1, 0)
        openConversation(list[next].id)
        return
      }
      if (!active) return
      if (key === "r") {
        event.preventDefault()
        setTab("reply")
        composerRef.current?.focus()
      } else if (key === "n") {
        event.preventDefault()
        setTab("note")
        composerRef.current?.focus()
      } else if (key === "a" && !active.assignee) {
        event.preventDefault()
        assign.mutate()
      } else if (key === "e") {
        event.preventDefault()
        resolve.mutate()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [list, selectedId, active, openConversation, assign, resolve, showShortcuts])

  const toggleSelected = (id: string) =>
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]))

  const insertMacro = (macro: Record<string, unknown>) => {
    const rendered = String(macro.body)
      .replaceAll("{{customer.name}}", active?.contact.name ?? "there")
      .replaceAll("{{ticket.id}}", active?.reference ?? "")
      .replaceAll("{{agent.name}}", user?.name ?? "")
    setDraft((current) => (current ? `${current}\n${rendered}` : rendered))
    composerRef.current?.focus()
  }

  return (
    <div className="flex h-full flex-col overflow-hidden md:flex-row">
      <h1 className="sr-only">Inbox</h1>

      {/* Conversation list */}
      <section className="flex max-h-64 w-full shrink-0 flex-col overflow-hidden border-b bg-background md:max-h-none md:w-[340px] md:border-r">
        <div className="flex flex-col gap-3 border-b p-3">
          <div className="flex items-center gap-2">
            <InputGroup>
              <InputGroupInput
                ref={searchRef}
                placeholder="Search conversations…"
                aria-label="Search conversations"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>

            <Dialog open={showNew} onOpenChange={(open) => { setShowNew(open); if (!open) setNewError(null) }}>
              <DialogTrigger render={<Button aria-label="New conversation" />}>
                <Plus data-icon="inline-start" />
                New
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>New conversation</DialogTitle>
                  <DialogDescription>Start a ticket on behalf of a customer.</DialogDescription>
                </DialogHeader>
                <form
                  className="flex flex-col gap-4"
                  onSubmit={(event) => {
                    event.preventDefault()
                    createConversation.mutate()
                  }}
                >
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="new-subject">Subject</FieldLabel>
                      <Input
                        id="new-subject"
                        placeholder="Subject"
                        value={newForm.subject}
                        onChange={(event) => setNewForm((form) => ({ ...form, subject: event.target.value }))}
                      />
                    </Field>
                    <FieldGroup className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="new-contact-name">Customer name</FieldLabel>
                        <Input
                          id="new-contact-name"
                          placeholder="Customer name"
                          value={newForm.contactName}
                          onChange={(event) => setNewForm((form) => ({ ...form, contactName: event.target.value }))}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="new-contact-email">Customer email</FieldLabel>
                        <Input
                          id="new-contact-email"
                          type="email"
                          placeholder="Customer email"
                          value={newForm.contactEmail}
                          onChange={(event) => setNewForm((form) => ({ ...form, contactEmail: event.target.value }))}
                        />
                      </Field>
                    </FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="new-body">Message</FieldLabel>
                      <Textarea
                        id="new-body"
                        placeholder="What happened?"
                        rows={4}
                        value={newForm.body}
                        onChange={(event) => setNewForm((form) => ({ ...form, body: event.target.value }))}
                      />
                    </Field>
                  </FieldGroup>
                  {newError && (
                    <Alert variant="destructive">
                      <AlertDescription>{newError}</AlertDescription>
                    </Alert>
                  )}
                  <DialogFooter>
                    <Button variant="outline" type="button" onClick={() => setShowNew(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={!newForm.subject || !newForm.contactName || !newForm.body || createConversation.isPending}
                    >
                      {createConversation.isPending && <Spinner data-icon="inline-start" />}
                      Create ticket
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <ToggleGroup
            variant="outline"
            spacing={1}
            aria-label="Saved views"
            className="flex-wrap"
            value={[view]}
            onValueChange={(next) => {
              const nextView = next[0] as View | undefined
              if (!nextView) return
              setView(nextView)
              setSelectedIds([])
            }}
          >
            {views.map(([id, label]) => (
              <ToggleGroupItem key={id} value={id} className="flex-1">
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          {selectedIds.length > 0 && (
            <div
              role="toolbar"
              aria-label="Bulk actions"
              className="flex flex-wrap items-center gap-2 rounded-lg border bg-accent p-2"
            >
              <Badge variant="secondary" className="mr-auto">
                {selectedIds.length} selected
              </Badge>
              <Button
                variant="outline"
                size="sm"
                disabled={bulk.isPending || !user}
                onClick={() => user && bulk.mutate({ assigneeId: user.id })}
              >
                Assign to me
              </Button>
              <Button variant="outline" size="sm" disabled={bulk.isPending} onClick={() => { setBulkError(null); setBulkConfirm(true) }}>
                Resolve
              </Button>
              <Button variant="outline" size="sm" disabled={bulk.isPending} onClick={() => bulk.mutate({ priority: "URGENT" })}>
                Mark urgent
              </Button>
              <Button variant="ghost" size="sm" aria-label="Clear selection" onClick={() => setSelectedIds([])}>
                <X data-icon="inline-start" />
                Clear
              </Button>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {conversations.isLoading && (
            <div className="flex flex-col gap-2 p-3" aria-label="Loading conversations">
              {[0, 1, 2, 3, 4].map((index) => (
                <Skeleton key={index} className="h-[72px]" />
              ))}
            </div>
          )}
          {conversations.isError && (
            <div className="p-3">
              <Alert variant="destructive">
                <AlertDescription>
                  {conversations.error instanceof ApiError
                    ? conversations.error.message
                    : "Could not load conversations."}
                </AlertDescription>
              </Alert>
            </div>
          )}
          {!conversations.isLoading && !conversations.isError && list.length === 0 && (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox />
                </EmptyMedia>
                <EmptyTitle>Nothing here</EmptyTitle>
                <EmptyDescription>
                  {search || view !== "all"
                    ? "No conversations match this view. Try clearing the filters."
                    : "Create your first ticket with the + button."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {list.map((c: Conversation) => {
            const checked = selectedIds.includes(c.id)
            const urgent = c.priority === "HIGH" || c.priority === "URGENT"
            return (
              <div
                key={c.id}
                className={cn("flex items-stretch border-b transition-colors", c.id === selectedId ? "bg-accent" : "hover:bg-muted/60")}
              >
                <label className="flex w-9 shrink-0 cursor-pointer items-center justify-center">
                  <Checkbox
                    checked={checked}
                    aria-label={`Select conversation with ${c.contact.name}`}
                    onCheckedChange={() => toggleSelected(c.id)}
                  />
                </label>
                <button onClick={() => openConversation(c.id)} className="min-w-0 flex-1 py-3 pr-4 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{c.contact.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{c.reference}</span>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">{c.subject}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <Badge variant={c.status === "OPEN" ? "secondary" : "outline"}>{statusLabel[c.status]}</Badge>
                    {urgent && <Badge variant={c.priority === "URGENT" ? "destructive" : "secondary"}>{c.priority.toLowerCase()}</Badge>}
                    {c.assignee && <span className="ml-auto text-xs text-muted-foreground">{c.assignee.name}</span>}
                  </div>
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* Conversation */}
      <section className="flex min-w-0 flex-1 flex-col bg-background">
        {!active ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>Select a conversation to get started</EmptyTitle>
              <EmptyDescription>
                Press <Kbd>J</Kbd> / <Kbd>K</Kbd> to move between tickets, <Kbd>R</Kbd> to reply and <Kbd>E</Kbd> to resolve.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold">{active.subject}</h2>
                <p className="text-xs text-muted-foreground">
                  {active.reference} · {active.contact.name} · via {active.channel.toLowerCase()}
                </p>
                {viewers.length > 0 && (
                  <div className="mt-1 flex items-center gap-1">
                    {viewers.slice(0, 5).map((viewer) => (
                      <Avatar key={viewer.userId} size="sm">
                        <AvatarFallback>{initialsOf(viewer.name)}</AvatarFallback>
                      </Avatar>
                    ))}
                    <span className="ml-1 text-xs text-muted-foreground">also viewing</span>
                  </div>
                )}
              </div>

              <Select
                items={statusItems}
                value={active.status}
                onValueChange={(value) => {
                  if (value) changeStatus.mutate(value as ConversationStatus)
                }}
              >
                <SelectTrigger aria-label="Status" className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {statusItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select
                items={priorityItems}
                value={active.priority}
                onValueChange={(value) => {
                  if (value) changePriority(value as Priority)
                }}
              >
                <SelectTrigger aria-label="Priority" className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {priorityItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>

              {!active.assignee && (
                <Button variant="outline" size="sm" onClick={() => assign.mutate()}>
                  <UserRound data-icon="inline-start" />
                  Assign to me
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => resolve.mutate()}>
                <Check data-icon="inline-start" />
                Resolve
              </Button>

              <Dialog open={showShortcuts} onOpenChange={setShowShortcuts}>
                <DialogTrigger render={<Button variant="ghost" size="sm" aria-label="Keyboard shortcuts" />}>
                  <Keyboard data-icon="inline-start" />
                  Shortcuts
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Keyboard shortcuts</DialogTitle>
                    <DialogDescription>Work through the inbox without leaving the keyboard.</DialogDescription>
                  </DialogHeader>
                  <dl className="flex flex-col gap-2 text-sm">
                    {[...SHORTCUTS, [isMac ? "⌘K" : "Ctrl K", "Open quick actions"] as [string, string]].map(
                      ([keys, description]) => (
                        <div key={keys} className="flex items-center justify-between gap-4">
                          <dt className="text-muted-foreground">{description}</dt>
                          <dd>
                            <Kbd>{keys}</Kbd>
                          </dd>
                        </div>
                      )
                    )}
                  </dl>
                </DialogContent>
              </Dialog>
            </div>

            <MessageScrollerProvider defaultScrollPosition="end">
              <MessageScroller className="min-h-0 flex-1">
                <MessageScrollerViewport>
                  <MessageScrollerContent className="p-4">
                    {messages.isLoading &&
                      [0, 1, 2].map((index) => (
                        <MessageScrollerItem key={index}>
                          <Message align={index % 2 ? "end" : "start"}>
                            <Bubble variant={index % 2 ? "default" : "muted"}>
                              <BubbleContent>
                                <Skeleton className="h-4 w-40" />
                              </BubbleContent>
                            </Bubble>
                          </Message>
                        </MessageScrollerItem>
                      ))}
                    {(messages.data?.items ?? []).map((m: MessageRecord) => {
                      const fromAgent = m.authorType === "AGENT"
                      return (
                        <MessageScrollerItem key={m.id} messageId={m.id}>
                          <Message align={fromAgent ? "end" : "start"}>
                            {!fromAgent && (
                              <MessageAvatar>
                                <Avatar size="sm">
                                  <AvatarFallback>{initialsOf(m.contact?.name ?? m.author?.name ?? "System")}</AvatarFallback>
                                </Avatar>
                              </MessageAvatar>
                            )}
                            <MessageContent>
                              <MessageHeader>
                                <span>{m.author?.name ?? m.contact?.name ?? "System"}</span>
                                {m.isInternal && <Badge variant="outline">Internal note</Badge>}
                              </MessageHeader>
                              <Bubble variant={m.isInternal ? "outline" : fromAgent ? "default" : "muted"}>
                                <BubbleContent className="whitespace-pre-wrap">{m.body}</BubbleContent>
                              </Bubble>
                              <MessageFooter>{new Date(m.createdAt).toLocaleString()}</MessageFooter>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      )
                    })}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>

            <div className="flex flex-col gap-3 border-t p-4">
              {typing.length > 0 && (
                <Alert>
                  <Info />
                  <AlertDescription>A teammate is typing a reply on this conversation — check before sending.</AlertDescription>
                </Alert>
              )}

              <div className="flex items-center justify-between gap-2">
                <Tabs
                  value={tab}
                  onValueChange={(value) => setTab(value as "reply" | "note")}
                >
                  <TabsList>
                    <TabsTrigger value="reply">Reply</TabsTrigger>
                    <TabsTrigger value="note">Internal note</TabsTrigger>
                  </TabsList>
                </Tabs>

                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>Saved replies</DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Saved replies</DropdownMenuLabel>
                      {(macros.data ?? []).map((macro) => (
                        <DropdownMenuItem key={String(macro.id)} onClick={() => insertMacro(macro)}>
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span className="truncate font-medium">{String(macro.name)}</span>
                            <span className="truncate text-muted-foreground">{String(macro.body)}</span>
                          </span>
                        </DropdownMenuItem>
                      ))}
                      {macros.data?.length === 0 && <DropdownMenuItem disabled>No saved replies yet.</DropdownMenuItem>}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <InputGroup>
                <InputGroupTextarea
                  ref={composerRef}
                  value={draft}
                  placeholder={tab === "note" ? "Notes are only visible to your team…" : "Write a reply…"}
                  onChange={(event) => {
                    setDraft(event.target.value)
                    connectSocket().emit("conversation:typing", { conversationId: selectedId, isTyping: true })
                  }}
                  onBlur={() => connectSocket().emit("conversation:typing", { conversationId: selectedId, isTyping: false })}
                  rows={3}
                />
                <InputGroupAddon align="block-end">
                  <InputGroupButton
                    variant="ghost"
                    size="sm"
                    className={cn("ml-auto", draftSaved && "action-done")}
                    disabled={saveDraft.isPending}
                    onClick={() => saveDraft.mutate()}
                  >
                    {saveDraft.isPending ? <Spinner data-icon="inline-start" /> : draftSaved ? <Check data-icon="inline-start" /> : null}
                    {draftSaved ? "Saved" : "Save draft"}
                  </InputGroupButton>
                  <InputGroupButton
                    size="sm"
                    disabled={!draft.trim() || send.isPending}
                    onClick={() => send.mutate()}
                  >
                    {send.isPending ? <Spinner data-icon="inline-start" /> : tab === "note" ? <LockKeyhole data-icon="inline-start" /> : <Send data-icon="inline-start" />}
                    {tab === "note" ? "Add note" : "Send reply"}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </div>
          </>
        )}
      </section>

      {/* Contact details */}
      {active && (
        <aside className="hidden w-64 shrink-0 overflow-y-auto border-l bg-background p-4 lg:block">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <span className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback>{initialsOf(active.contact.name)}</AvatarFallback>
                </Avatar>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{active.contact.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{active.contact.email ?? "No email"}</span>
                </span>
              </span>
              <dl className="flex flex-col gap-2 text-sm">
                {[
                  ["Status", statusLabel[active.status]],
                  ["Priority", active.priority.toLowerCase()],
                  ["Channel", active.channel.toLowerCase()],
                  ["Assignee", active.assignee?.name ?? "Unassigned"],
                  ["Created", new Date(active.createdAt).toLocaleDateString()],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="truncate font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              {active.tags.length > 0 && (
                <span className="flex flex-wrap gap-1.5">
                  {active.tags.map((t) => (
                    <Badge key={t.id} variant="outline">
                      {t.name}
                    </Badge>
                  ))}
                </span>
              )}
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                {active.firstResponseAt ? (
                  <>
                    <Check className="size-3.5" /> First response sent
                  </>
                ) : (
                  <>
                    <Clock className="size-3.5" /> Awaiting first response
                  </>
                )}
              </p>
            </CardContent>
          </Card>
        </aside>
      )}

      {/* Multi-ticket changes always name how many tickets they affect. */}
      <ConfirmDialog
        open={bulkConfirm}
        onOpenChange={(open) => {
          if (!open) {
            setBulkConfirm(false)
            setBulkError(null)
          }
        }}
        title={`Resolve ${selectedIds.length} ${selectedIds.length === 1 ? "ticket" : "tickets"}?`}
        description="They will be marked resolved and leave the open queue. You can reopen them later by changing their status."
        confirmLabel={`Resolve ${selectedIds.length} ${selectedIds.length === 1 ? "ticket" : "tickets"}`}
        pending={bulk.isPending}
        error={bulkError}
        onConfirm={() => bulk.mutate({ status: "RESOLVED" })}
      />
    </div>
  )
}
