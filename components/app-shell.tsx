"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  BarChart3,
  BookOpen,
  CreditCard,
  Inbox,
  KeyRound,
  ListChecks,
  LogOut,
  Mail,
  Search,
  Settings,
  Users,
  Webhook,
  Bell,
  ChevronDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { api, ApiError } from "@/lib/api-client"
import { useSession } from "@/stores/session"

const workspaceLinks = [
  { href: "/app/inbox", label: "Inbox", icon: Inbox },
  { href: "/app/contacts", label: "Contacts", icon: Users },
  { href: "/app/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/team", label: "Team", icon: Users },
]

const settingsLinks = [
  { href: "/app/settings", label: "Workspace", icon: Settings },
  { href: "/app/settings/email", label: "Email channel", icon: Mail },
  { href: "/app/settings/api-keys", label: "API & MCP keys", icon: KeyRound },
  { href: "/app/settings/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/app/settings/portal", label: "Customer portal", icon: Users },
  { href: "/app/settings/billing", label: "Billing", icon: CreditCard },
  { href: "/app/getting-started", label: "Getting started", icon: ListChecks },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { token, user, setUser, clearSession } = useSession()
  const [hydrated, setHydrated] = useState(false)
  const [search, setSearch] = useState("")
  const [openMenu, setOpenMenu] = useState<"notifications" | "user" | null>(null)
  const notifications = useQuery({
    queryKey: ["notifications"],
    queryFn: api.notifications,
    enabled: Boolean(token),
    refetchInterval: 60_000,
  })

  useEffect(() => {
    const unsubscribe = useSession.persist.onFinishHydration(() => setHydrated(true))
    if (useSession.persist.hasHydrated()) setHydrated(true)
    return unsubscribe
  }, [])

  useEffect(() => {
    // Do not redirect before Zustand has read localStorage. On SSR the store
    // starts empty, which otherwise causes a false logout on every hard load.
    if (!hydrated) return
    if (!token) {
      router.replace("/login")
      return
    }
    if (!user) {
      api.me().then(setUser).catch((error: unknown) => {
        // Only an explicit 401 means the session is gone. A transient network
        // or database hiccup must not silently log the user out.
        if (error instanceof ApiError && error.status === 401) clearSession()
      })
    }
  }, [hydrated, token, user, setUser, clearSession, router])

  if (!hydrated || !token) return null

  const title =
    [...workspaceLinks, ...settingsLinks].find((link) => pathname === link.href)?.label ??
    (pathname.startsWith("/app/settings") ? "Settings" : "SupportInbox")

  return (
    <div className="flex h-screen bg-[#FAFAF8]">
      <aside className="flex w-14 shrink-0 flex-col overflow-y-auto border-r bg-white px-2 py-4 md:w-60 md:px-3">
        <div className="px-1 pb-4 md:px-3">
          <Link href="/app/inbox" className="flex items-center gap-2 font-semibold tracking-tight">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FF7A30] to-[#E4572E] text-xs text-white">CI</div>
            <span className="hidden md:inline">ChatIO</span>
          </Link>
          <p className="mt-1 hidden truncate px-1 text-xs text-muted-foreground md:block">{user?.tenantName ?? "Workspace"}</p>
        </div>
        <Separator />
        <nav className="mt-4 space-y-1">
          <p className="hidden px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:block">Workspace</p>
          {workspaceLinks.map(({ href, label, icon: Icon }) => (
            <NavLink key={href} href={href} label={label} icon={Icon} active={pathname === href} />
          ))}
          <p className="hidden px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:block">Configure & integrate</p>
          {settingsLinks.map(({ href, label, icon: Icon }) => (
            <NavLink key={href} href={href} label={label} icon={Icon} active={pathname === href} />
          ))}
        </nav>
        <div className="mt-auto pt-4">
          <Separator />
          <button
            onClick={() => {
              clearSession()
              router.replace("/login")
            }}
            className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
          >
            <LogOut className="size-4 shrink-0" /> <span className="hidden md:inline">Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-white px-6">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-medium">{title}</h1>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (search.trim()) router.push(`/app/inbox?q=${encodeURIComponent(search.trim())}`)
              }}
              className="hidden md:block"
            >
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tickets…"
                  className="h-9 w-56 pl-8 text-xs"
                />
              </div>
            </form>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Button variant="ghost" size="icon" onClick={() => setOpenMenu(openMenu === "notifications" ? null : "notifications")}>
                <Bell className="size-4" />
                {(notifications.data?.filter((n) => !n.readAt).length ?? 0) > 0 && (
                  <span className="absolute right-1 top-1 size-2 rounded-full bg-orange-500" />
                )}
              </Button>
              {openMenu === "notifications" && (
                <div className="absolute right-0 top-10 z-50 w-80 rounded-lg border bg-white p-2 shadow-lg">
                  <p className="px-2 py-1 text-xs font-semibold">Notifications</p>
                  {(notifications.data ?? []).slice(0, 8).map((n) => (
                    <button
                      key={String(n.id)}
                      onClick={async () => {
                        await api.markNotificationRead(String(n.id))
                        await notifications.refetch()
                      }}
                      className="block w-full rounded px-2 py-2 text-left text-xs hover:bg-muted"
                    >
                      <p className="font-medium">{String(n.title)}</p>
                      <p className="truncate text-muted-foreground">{String(n.body ?? "")}</p>
                    </button>
                  ))}
                  {notifications.data?.length === 0 && <p className="p-2 text-xs text-muted-foreground">All caught up.</p>}
                </div>
              )}
            </div>
            <div className="relative">
              <button
                onClick={() => setOpenMenu(openMenu === "user" ? null : "user")}
                className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted"
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-orange-100 text-xs font-medium text-orange-700">
                  {user?.name?.slice(0, 2).toUpperCase() ?? "??"}
                </span>
                <span className="hidden text-xs font-medium sm:block">{user?.name ?? "Agent"}</span>
                <ChevronDown className="size-3 text-muted-foreground" />
              </button>
              {openMenu === "user" && (
                <div className="absolute right-0 top-10 z-50 w-56 rounded-lg border bg-white p-3 shadow-lg">
                  <p className="text-sm font-medium">{user?.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-orange-600">{user?.role}</p>
                  <Separator className="my-2" />
                  <Link href="/app/settings" className="block rounded px-2 py-1.5 text-xs hover:bg-muted" onClick={() => setOpenMenu(null)}>Workspace settings</Link>
                  <button
                    onClick={() => { clearSession(); router.replace("/login") }}
                    className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-muted"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  )
}

function NavLink({ href, label, icon: Icon, active }: { href: string; label: string; icon: React.ElementType; active: boolean }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
        active ? "bg-orange-50 font-medium text-orange-700" : "text-muted-foreground hover:bg-muted"
      }`}
    >
      <Icon className="size-4 shrink-0" />
      <span className="hidden md:inline">{label}</span>
    </Link>
  )
}
