"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeftIcon, SearchIcon, UserPlusIcon, UsersIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { api } from "@/lib/api"
import { initials } from "@/lib/conversation"
import type { User } from "@/lib/types"
import { useSession } from "@/stores/session"

type Mode = "direct" | "group"

export default function NewConversationPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selfId = useSession((s) => s.user?._id)

  const [mode, setMode] = React.useState<Mode>(
    searchParams.get("tab") === "group" ? "group" : "direct"
  )
  const [query, setQuery] = React.useState("")
  const [debounced, setDebounced] = React.useState("")
  const [selected, setSelected] = React.useState<User[]>([])
  const [groupName, setGroupName] = React.useState("")
  const [submitting, setSubmitting] = React.useState<{ type: "user" | "group"; id?: string } | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  const { data: results, isPending, isError } = useQuery({
    queryKey: ["user-search", debounced],
    queryFn: ({ signal }) => api.searchUsers(debounced, signal),
    enabled: debounced.length > 0,
  })

  const visible = React.useMemo(
    () => (results ?? []).filter((user) => user._id !== selfId),
    [results, selfId]
  )

  const isSelected = (user: User) => selected.some((s) => s._id === user._id)

  function toggleParticipant(user: User) {
    setSelected((current) =>
      current.some((s) => s._id === user._id)
        ? current.filter((s) => s._id !== user._id)
        : [...current, user]
    )
  }

  async function startDirect(user: User) {
    setError(null)
    setSubmitting({ type: "user", id: user._id })
    try {
      const conversation = await api.startDirect(user._id)
      router.replace(`/app/${conversation._id}`)
    } catch {
      setError("Couldn't start the conversation. Please try again.")
      setSubmitting(null)
    }
  }

  async function createGroup() {
    if (!groupName.trim() || selected.length < 2) return
    setError(null)
    setSubmitting({ type: "group" })
    try {
      const group = await api.createGroup(
        groupName.trim(),
        selected.map((s) => s._id)
      )
      router.replace(`/app/${group._id}`)
    } catch {
      setError("Couldn't create the group. Please try again.")
      setSubmitting(null)
    }
  }

  const groupValid = groupName.trim().length >= 2 && selected.length >= 2

  return (
    <div className="bg-background flex h-full min-h-0 flex-col">
      <header className="border-hairline flex items-center gap-3 border-b p-3">
        <Button variant="ghost" size="icon" aria-label="Back" nativeButton={false} render={<Link href="/app" />}>
          <ArrowLeftIcon />
        </Button>
        <div className="flex items-center gap-1 rounded-lg bg-secondary p-1">
          <ModeTab active={mode === "direct"} onClick={() => setMode("direct")}>
            <UserPlusIcon data-icon="inline-start" />
            Direct
          </ModeTab>
          <ModeTab active={mode === "group"} onClick={() => setMode("group")}>
            <UsersIcon data-icon="inline-start" />
            Group
          </ModeTab>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-lg flex-col gap-4 p-4">
          <InputGroup className="h-10">
            <SearchIcon data-icon="leading" />
            <InputGroupInput
              autoFocus
              placeholder="Search by name or phone number…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </InputGroup>

          {mode === "group" && (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="group-name">Group name</FieldLabel>
                <Input
                  id="group-name"
                  placeholder="e.g. Launch team"
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                />
              </Field>
              {selected.length > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label="Selected participants">
                  {selected.map((user) => (
                    <Badge key={user._id} variant="secondary" className="gap-1 py-1 pl-2 pr-1">
                      {user.name}
                      <button
                        type="button"
                        aria-label={`Remove ${user.name}`}
                        className="hover:bg-background rounded-full px-1 text-xs"
                        onClick={() => toggleParticipant(user)}
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </FieldGroup>
          )}

          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}

          {query.trim() === "" ? (
            <Empty className="py-8">
              <EmptyMedia variant="icon">
                <SearchIcon />
              </EmptyMedia>
              <EmptyTitle>Find someone</EmptyTitle>
              <EmptyDescription>
                Type a name or phone number{mode === "group" ? " to add members" : ""} —
                search updates as you type.
              </EmptyDescription>
            </Empty>
          ) : isPending ? (
            <SearchSkeleton />
          ) : isError ? (
            <p className="text-destructive py-8 text-center text-sm">
              Search failed. Check your connection and try again.
            </p>
          ) : visible.length === 0 ? (
            <Empty className="py-8">
              <EmptyTitle>No matches</EmptyTitle>
              <EmptyDescription>
                Nobody matches “{query}”. Try a different name or number.
              </EmptyDescription>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {visible.map((user) => {
                const busy = submitting?.type === "user" && submitting.id === user._id
                const chosen = mode === "group" && isSelected(user)
                return (
                  <li key={user._id}>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={mode === "group" ? chosen : undefined}
                      onClick={() =>
                        mode === "group" ? toggleParticipant(user) : startDirect(user)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          if (mode === "group") toggleParticipant(user)
                          else startDirect(user)
                        }
                      }}
                      className="hover:bg-secondary flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition-colors"
                    >
                      <Avatar className="size-10">
                        <AvatarFallback>{initials(user.name)}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{user.name}</span>
                        <span className="text-muted-foreground block truncate text-[13px]">
                          {user.phone}
                        </span>
                      </span>
                      {busy ? (
                        <Spinner />
                      ) : mode === "direct" ? (
                        <span className="text-primary text-xs font-medium">Chat →</span>
                      ) : chosen ? (
                        <Badge>Added</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">Add +</span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      {mode === "group" && (
        <footer className="border-hairline flex items-center justify-between gap-3 border-t p-3">
          <p className="text-muted-foreground text-[13px]">
            {selected.length < 2
              ? `Pick ${2 - selected.length} more member${2 - selected.length === 1 ? "" : "s"} (3+ total)`
              : `${selected.length + 1} members ready`}
          </p>
          <Button
            className="btn-brand"
            disabled={!groupValid || submitting !== null}
            onClick={createGroup}
          >
            {submitting?.type === "group" && <Spinner data-icon="inline-start" />}
            Create group
          </Button>
        </footer>
      )}
    </div>
  )
}

function ModeTab({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? "bg-background text-foreground flex items-center rounded-md px-3 py-1.5 text-[13px] font-medium shadow-sm"
          : "text-muted-foreground flex items-center rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors hover:text-foreground"
      }
    >
      {children}
    </button>
  )
}

function SearchSkeleton() {
  return (
    <div className="flex flex-col gap-1" aria-hidden>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 px-2.5 py-2">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}
