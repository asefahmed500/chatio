"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  BarChart3,
  BookOpen,
  CreditCard,
  Inbox,
  KeyRound,
  ListChecks,
  Mail,
  Plus,
  Search,
  Settings,
  Users,
  Webhook,
} from "lucide-react"

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"

const navigation = [
  { href: "/app/inbox", label: "Inbox", icon: Inbox },
  { href: "/app/contacts", label: "Contacts", icon: Users },
  { href: "/app/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/team", label: "Team", icon: Users },
  { href: "/app/settings", label: "Workspace settings", icon: Settings },
  { href: "/app/settings/email", label: "Email channel", icon: Mail },
  { href: "/app/settings/api-keys", label: "API & MCP keys", icon: KeyRound },
  { href: "/app/settings/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/app/settings/portal", label: "Customer portal", icon: Users },
  { href: "/app/settings/billing", label: "Billing", icon: CreditCard },
  { href: "/app/getting-started", label: "Getting started", icon: ListChecks },
]

type CommandEntry = { id: string; label: string; icon: React.ElementType; href: string }

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter()
  const [query, setQuery] = useState("")

  const go = (href: string) => {
    router.push(href)
    onClose()
  }

  const actions: CommandEntry[] = [
    { id: "new", label: "New conversation", icon: Plus, href: "/app/inbox?new=1" },
    ...navigation.map((item) => ({ id: item.href, label: `Go to ${item.label}`, icon: item.icon, href: item.href })),
  ]

  // Best matches first: a query that names a page or action should open it.
  const q = query.trim().toLowerCase()
  const rank = (entry: CommandEntry) => {
    const label = entry.label.toLowerCase()
    if (label.endsWith(q)) return 0
    if (label.includes(q)) return 1
    return 2
  }
  const matched = q
    ? actions.filter((entry) => rank(entry) < 2).sort((a, b) => rank(a) - rank(b))
    : actions
  // Ticket search is the fallback, offered last rather than stealing Enter.
  const search = q
    ? [{ id: "search", label: `Search tickets for “${query.trim()}”`, icon: Search, href: `/app/inbox?q=${encodeURIComponent(query.trim())}` }]
    : []

  const renderEntry = (entry: CommandEntry) => (
    <CommandItem key={entry.id} value={entry.label} onSelect={() => go(entry.href)}>
      <entry.icon />
      {entry.label}
    </CommandItem>
  )

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          // Reset here instead of in an effect so reopening always starts clean.
          setQuery("")
          onClose()
        }
      }}
      title="Command palette"
      description="Jump to a page or search your tickets."
    >
      {/* Filtering and ordering are computed above so the best match is always first. */}
      <Command shouldFilter={false}>
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Search tickets or jump to a page…"
          aria-label="Command palette search"
        />
        <CommandList>
          <CommandEmpty>No matching commands.</CommandEmpty>
          {matched.length > 0 && (
            <CommandGroup heading="Actions">{matched.map(renderEntry)}</CommandGroup>
          )}
          {search.length > 0 && <CommandGroup heading="Search">{search.map(renderEntry)}</CommandGroup>}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
