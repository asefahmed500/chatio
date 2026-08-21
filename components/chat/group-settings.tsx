"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { toast } from "@/components/ui/toast"
import {
  ShieldCheckIcon,
  UserMinusIcon,
  ShieldPlusIcon,
  PenLineIcon,
  UserPlusIcon,
  LogOutIcon,
  SearchIcon,
} from "lucide-react"

import { api } from "@/lib/api"
import { conversationsKey } from "@/lib/chat-cache"
import { initials } from "@/lib/conversation"
import type { GroupConversation, User } from "@/lib/types"

interface GroupSettingsProps {
  conversation: GroupConversation
  selfId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function GroupSettings({
  conversation,
  selfId,
  open,
  onOpenChange,
}: GroupSettingsProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const isAdmin = conversation.admins.includes(selfId)
  const [busy, setBusy] = React.useState(false)

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: conversationsKey })
  }

  async function run(action: () => Promise<unknown>, successMessage: string) {
    setBusy(true)
    try {
      await action()
      await refresh()
      toast.add({ type: "success", title: successMessage })
    } catch (error) {
      toast.add({ type: "error", title: "Action failed", description: error instanceof Error ? error.message : "Please try again.",
       })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-hairline border-b">
          <SheetTitle className="tracking-[-0.01em]">{conversation.name}</SheetTitle>
          <SheetDescription>
            {conversation.participants.length} members · you{" "}
            {isAdmin ? "are an admin" : "are a member"}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <ul className="flex flex-col gap-1">
            {conversation.participants.map((member) => (
              <MemberRow
                key={member._id}
                member={member}
                conversation={conversation}
                selfId={selfId}
                isAdmin={isAdmin}
                busy={busy}
                onRemove={(userId) =>
                  run(
                    () => api.removeParticipant(conversation._id, userId),
                    userId === selfId ? "You left the group" : "Member removed"
                  ).then(() => {
                    if (userId === selfId) {
                      onOpenChange(false)
                      router.replace("/app")
                    }
                  })
                }
                onPromote={(userId) =>
                  run(
                    () => api.promoteAdmin(conversation._id, userId),
                    "Member promoted to admin"
                  )
                }
              />
            ))}
          </ul>
        </div>

        <div className="border-hairline flex flex-col gap-2 border-t p-4">
          {isAdmin && (
            <div className="grid grid-cols-2 gap-2">
              <AddMembersButton
                conversation={conversation}
                disabled={busy}
                onDone={() => refresh()}
              />
              <RenameButton
                conversation={conversation}
                disabled={busy}
                onDone={() => refresh()}
              />
            </div>
          )}
          <Button
            variant={isAdmin ? "ghost" : "outline"}
            className="text-destructive"
            disabled={busy}
            onClick={() =>
              run(
                () => api.removeParticipant(conversation._id, selfId),
                "You left the group"
              ).then(() => {
                onOpenChange(false)
                router.replace("/app")
              })
            }
          >
            <LogOutIcon data-icon="inline-start" />
            Leave group
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function MemberRow({
  member,
  conversation,
  selfId,
  isAdmin,
  busy,
  onRemove,
  onPromote,
}: {
  member: User
  conversation: GroupConversation
  selfId: string
  isAdmin: boolean
  busy: boolean
  onRemove: (userId: string) => void
  onPromote: (userId: string) => void
}) {
  const memberIsAdmin = conversation.admins.includes(member._id)
  const isSelf = member._id === selfId
  const canRemove =
    isAdmin && !busy && (!memberIsAdmin || conversation.admins.length > 1)
  const canPromote = isAdmin && !memberIsAdmin && !busy

  return (
    <li className="hover:bg-secondary/60 flex items-center gap-3 rounded-xl px-2 py-2">
      <Avatar className="size-9">
        <AvatarFallback className="bg-secondary">{initials(member.name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">{member.name}</span>
          {isSelf && <span className="text-muted-foreground text-xs">(you)</span>}
          {memberIsAdmin && (
            <Badge variant="secondary" className="gap-1 px-1.5 text-[10px]">
              <ShieldCheckIcon className="size-3" /> Admin
            </Badge>
          )}
        </span>
        <span className="text-muted-foreground block truncate text-xs">{member.phone}</span>
      </span>
      {canPromote && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Promote ${member.name} to admin`}
          onClick={() => onPromote(member._id)}
        >
          <ShieldPlusIcon />
        </Button>
      )}
      {canRemove && !isSelf && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${member.name}`}
          className="text-destructive"
          onClick={() => onRemove(member._id)}
        >
          <UserMinusIcon />
        </Button>
      )}
    </li>
  )
}

function AddMembersButton({
  conversation,
  disabled,
  onDone,
}: {
  conversation: GroupConversation
  disabled: boolean
  onDone: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [debounced, setDebounced] = React.useState("")
  const [picked, setPicked] = React.useState<User[]>([])
  const [busy, setBusy] = React.useState(false)

  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  const existing = new Set(conversation.participants.map((p) => p._id))
  const { data: results } = useUserSearch(debounced)
  const candidates = (results ?? []).filter((u) => !existing.has(u._id))

  return (
    <>
      <Button
        variant="outline"
        className="h-9"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <UserPlusIcon data-icon="inline-start" />
        Add
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="tracking-[-0.01em]">Add members</DialogTitle>
            <DialogDescription>Search by name or phone number.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <SearchIcon className="text-muted-foreground absolute left-2.5 top-1/2 size-4 -translate-y-1/2" />
              <Input
                autoFocus
                className="pl-8"
                placeholder="Search users…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>
          <div className="max-h-72 min-h-32 overflow-y-auto">
            {debounced === "" ? (
              <p className="text-muted-foreground py-8 text-center text-sm">
                Type to search for people.
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {candidates.map((user) => {
                  const chosen = picked.some((p) => p._id === user._id)
                  return (
                    <li key={user._id}>
                      <button
                        type="button"
                        onClick={() =>
                          setPicked((current) =>
                            current.some((p) => p._id === user._id)
                              ? current.filter((p) => p._id !== user._id)
                              : [...current, user]
                          )
                        }
                        className="hover:bg-secondary flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left"
                      >
                        <Avatar className="size-8">
                          <AvatarFallback className="bg-secondary">
                            {initials(user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {user.name}
                          </span>
                          <span className="text-muted-foreground block truncate text-xs">
                            {user.phone}
                          </span>
                        </span>
                        {chosen && <Badge>Added</Badge>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              className="btn-brand"
              disabled={picked.length === 0 || busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await api.addParticipants(
                    conversation._id,
                    picked.map((p) => p._id)
                  )
                  toast.add({
                    type: "success",
                    title: `${picked.length} member${picked.length === 1 ? "" : "s"} added`,
                  })
                  setOpen(false)
                  setPicked([])
                  setQuery("")
                  onDone()
                } catch {
                  toast.add({ type: "error", title: "Couldn't add members", description: "Please try again.",
                   })
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy && <Spinner data-icon="inline-start" />}
              Add to group
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

// Shared debounced user-search used by the add-members picker.
function useUserSearch(q: string) {
  return useQuery({
    queryKey: ["user-search", q],
    queryFn: ({ signal }) => api.searchUsers(q, signal),
    enabled: q.length > 0,
  })
}

function RenameButton({
  conversation,
  disabled,
  onDone,
}: {
  conversation: GroupConversation
  disabled: boolean
  onDone: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState(conversation.name)
  const [busy, setBusy] = React.useState(false)

  return (
    <>
      <Button
        variant="outline"
        className="h-9"
        disabled={disabled}
        onClick={() => {
          setName(conversation.name)
          setOpen(true)
        }}
      >
        <PenLineIcon data-icon="inline-start" />
        Rename
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="tracking-[-0.01em]">Rename group</DialogTitle>
            <DialogDescription>Pick something clear and short.</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="rename-input">Group name</FieldLabel>
            <Input
              id="rename-input"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && name.trim().length >= 2 && !busy) {
                  void confirmRename()
                }
              }}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              className="btn-brand"
              disabled={name.trim().length < 2 || busy}
              onClick={() => void confirmRename()}
            >
              {busy && <Spinner data-icon="inline-start" />}
              Save name
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )

  async function confirmRename() {
    setBusy(true)
    try {
      await api.renameGroup(conversation._id, name.trim())
      toast.add({ type: "success", title: "Group renamed" })
      setOpen(false)
      onDone()
    } catch {
      toast.add({ type: "error", title: "Couldn't rename", description: "Please try again."  })
    } finally {
      setBusy(false)
    }
  }
}
