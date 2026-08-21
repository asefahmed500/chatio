"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  CornerDownLeftIcon,
  PenLineIcon,
  LogOutIcon,
  RotateCcwIcon,
  SendHorizontalIcon,
  SlashIcon,
  SmileIcon,
  UserPlusIcon,
} from "lucide-react"

import { sendChatMessage } from "@/lib/send"
import type { Conversation, GroupConversation } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useChat } from "@/stores/chat"
import { useSession } from "@/stores/session"

interface ChatComposerProps {
  conversation: Conversation
  onAction?: (action: "add-members" | "rename" | "leave") => void
}

interface Command {
  id: string
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string }>
  adminOnly?: boolean
  groupOnly?: boolean
  /** Replaces the draft with this text (quick reply). */
  insert?: string
  /** Runs a UI action instead of inserting text. */
  action?: "add-members" | "rename" | "leave"
}

const COMMANDS: Command[] = [
  { id: "shrug", label: "/shrug", hint: "¯\\_(ツ)_/¯", icon: SmileIcon, insert: "¯\\_(ツ)_/¯" },
  {
    id: "tableflip",
    label: "/tableflip",
    hint: "(╯°□°)╯︵ ┻━┻",
    icon: SmileIcon,
    insert: "(╯°□°)╯︵ ┻━┻",
  },
  {
    id: "add",
    label: "/add",
    hint: "Add members to this group",
    icon: UserPlusIcon,
    action: "add-members",
    adminOnly: true,
    groupOnly: true,
  },
  {
    id: "rename",
    label: "/rename",
    hint: "Rename this group",
    icon: PenLineIcon,
    action: "rename",
    adminOnly: true,
    groupOnly: true,
  },
  {
    id: "leave",
    label: "/leave",
    hint: "Leave this group",
    icon: LogOutIcon,
    groupOnly: true,
  },
]

export function ChatComposer({ conversation, onAction }: ChatComposerProps) {
  const selfId = useSession((s) => s.user?._id)
  const connection = useChat((s) => s.connection)
  const [draft, setDraft] = React.useState("")
  const [highlight, setHighlight] = React.useState(0)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)

  const isGroupConversation = conversation.type === "group"
  const isAdmin =
    isGroupConversation && selfId
      ? (conversation as GroupConversation).admins.includes(selfId)
      : false

  const availableCommands = React.useMemo(
    () =>
      COMMANDS.filter(
        (command) =>
          (!command.groupOnly || isGroupConversation) && (!command.adminOnly || isAdmin)
      ),
    [isGroupConversation, isAdmin]
  )

  // Slash menu is open while the draft is exactly a command prefix ("/", "/re…")
  const menuOpen =
    draft.startsWith("/") && !draft.includes(" ") && draft.length <= 10
  const matches = React.useMemo(
    () =>
      menuOpen
        ? availableCommands.filter((command) =>
            command.label.startsWith(draft.toLowerCase())
          )
        : [],
    [menuOpen, draft, availableCommands]
  )

  function updateDraft(value: string) {
    setDraft(value)
    setHighlight(0)
  }

  const trimmed = draft.trim()
  const canSend = trimmed.length > 0 && connection !== "offline"

  function submit() {
    if (!canSend || !selfId) return
    const text = trimmed
    sendChatMessage(conversation._id, selfId, text)
    updateDraft("")
  }

  function runCommand(command: Command) {
    if (command.insert) {
      updateDraft(command.insert)
      textareaRef.current?.focus()
      return
    }
    if (command.action) {
      updateDraft("")
      onAction?.(command.action)
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (menuOpen && matches.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault()
        setHighlight((current) => (current + 1) % matches.length)
        return
      }
      if (event.key === "ArrowUp") {
        event.preventDefault()
        setHighlight((current) => (current - 1 + matches.length) % matches.length)
        return
      }
      if (event.key === "Tab" || (event.key === "Enter" && !event.shiftKey)) {
        event.preventDefault()
        runCommand(matches[highlight]!)
        return
      }
      if (event.key === "Escape") {
        event.preventDefault()
        updateDraft("")
        return
      }
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  const offline = connection === "offline"

  return (
    <div className="border-hairline relative border-t p-3">
      {menuOpen && matches.length > 0 && (
        <div
          role="listbox"
          aria-label="Quick commands"
          className="bg-popover absolute inset-x-3 bottom-[calc(100%-4px)] overflow-hidden rounded-xl border shadow-lg"
        >
          {matches.map((command, index) => (
            <button
              key={command.id}
              type="button"
              role="option"
              aria-selected={index === highlight}
              onMouseEnter={() => setHighlight(index)}
              onClick={() => runCommand(command)}
              className={cn(
                "flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors",
                index === highlight ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"
              )}
            >
              <command.icon className="text-muted-foreground size-4" />
              <span className="font-medium">{command.label}</span>
              <span className="text-muted-foreground ml-auto truncate text-xs">
                {command.hint}
              </span>
            </button>
          ))}
          <p className="text-muted-foreground border-hairline flex items-center gap-2 border-t px-3 py-1.5 text-[11px]">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            to navigate
            <Kbd>Tab</Kbd>
            to select
          </p>
        </div>
      )}

      <InputGroup className="composer-glow">
        <InputGroupTextarea
          ref={textareaRef}
          rows={1}
          placeholder={
            offline
              ? "Reconnecting…"
              : isGroupConversation
                ? "Message the group — type / for actions"
                : "Type a message — / for quick actions"
          }
          aria-label="Message"
          value={draft}
          disabled={offline}
          onKeyDown={handleKeyDown}
          onChange={(event) => updateDraft(event.target.value)}
          className="max-h-32 min-h-11"
        />
        <InputGroupAddon>
          {offline ? (
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <RotateCcwIcon className="size-3.5 animate-spin" /> Offline
            </span>
          ) : (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Insert quick command"
                tabIndex={-1}
                onClick={() => {
                  updateDraft("/")
                  textareaRef.current?.focus()
                }}
              >
                <SlashIcon />
              </Button>
              <Button
                size="icon-sm"
                className="btn-brand btn-shine shrink-0"
                aria-label="Send message"
                disabled={!canSend}
                onClick={submit}
              >
                <SendHorizontalIcon />
              </Button>
            </>
          )}
        </InputGroupAddon>
      </InputGroup>
      <p className="text-muted-foreground mt-1.5 hidden items-center gap-1 text-[11px] sm:flex">
        <CornerDownLeftIcon className="size-3" /> Send
        <span className="mx-1">·</span>
        <Kbd className="text-[10px]">Shift</Kbd>+<Kbd className="text-[10px]">Enter</Kbd> New
        line
      </p>
    </div>
  )
}
