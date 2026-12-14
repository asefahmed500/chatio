"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  BarChart3,
  Bell,
  BookOpen,
  CreditCard,
  Inbox,
  KeyRound,
  ListChecks,
  LogOut,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Users,
  Webhook,
} from "lucide-react"

import { CommandPalette } from "@/components/command-palette"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { api, ApiError } from "@/lib/api-client"
import { commandKeyLabel, useIsMac } from "@/lib/keyboard"
import { cn } from "@/lib/utils"
import { useSession } from "@/stores/session"
import { LogoMark } from "@/components/logo"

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

type NavLink = (typeof workspaceLinks)[number]

function NavGroup({ label, links, pathname }: { label: string; links: NavLink[]; pathname: string }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {links.map(({ href, label: text, icon: Icon }) => (
            <SidebarMenuItem key={href}>
              <SidebarMenuButton render={<Link href={href} />} isActive={pathname === href} tooltip={text}>
                <Icon />
                <span>{text}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

/** Collapse or expand the sidebar; the label says what the click will do. */
function SidebarToggle() {
  const { state, toggleSidebar } = useSidebar()
  const collapsed = state === "collapsed"
  return (
    <SidebarMenuButton onClick={toggleSidebar} tooltip={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
      {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
      <span>{collapsed ? "Expand" : "Collapse"}</span>
    </SidebarMenuButton>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { token, user, setUser, clearSession } = useSession()
  const [hydrated, setHydrated] = useState(false)
  const [search, setSearch] = useState("")
  const [paletteOpen, setPaletteOpen] = useState(false)
  const isMac = useIsMac()
  // The sidebar only writes its cookie; read it back to restore the user's choice.
  const [sidebarDefaultOpen] = useState(
    () => typeof document === "undefined" || !/(?:^|;\s*)sidebar_state=false/.test(document.cookie)
  )
  const notifications = useQuery({
    queryKey: ["notifications"],
    queryFn: api.notifications,
    enabled: Boolean(token),
    refetchInterval: 60_000,
  })

  useEffect(() => {
    const unsubscribe = useSession.persist.onFinishHydration(() => setHydrated(true))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration can only be detected after mount
    if (useSession.persist.hasHydrated()) setHydrated(true)
    return unsubscribe
  }, [])

  // Dashboard surfaces use the squarer radius token (see globals.css).
  useEffect(() => {
    document.documentElement.setAttribute("data-dashboard", "")
    return () => document.documentElement.removeAttribute("data-dashboard")
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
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
    (pathname.startsWith("/app/settings") ? "Settings" : "Inbox")
  const unread = notifications.data?.filter((n) => !n.readAt).length ?? 0
  const signOut = () => {
    clearSession()
    router.replace("/login")
  }
  const initials = user?.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")

  return (
    <SidebarProvider defaultOpen={sidebarDefaultOpen} className="h-svh">
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" render={<Link href="/app/inbox" />} tooltip="ChatIO">
                <LogoMark size={16} />
                <span>ChatIO</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <p className="truncate px-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            {user?.tenantName ?? "Workspace"}
          </p>
        </SidebarHeader>
        <SidebarContent>
          <NavGroup label="Workspace" links={workspaceLinks} pathname={pathname} />
          <NavGroup label="Configure & integrate" links={settingsLinks} pathname={pathname} />
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarToggle />
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={signOut} tooltip="Sign out">
                <LogOut />
                <span>Sign out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="data-[orientation=vertical]:h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbPage>{title}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (search.trim()) router.push(`/app/inbox?q=${encodeURIComponent(search.trim())}`)
            }}
            className="hidden lg:block"
          >
            <InputGroup className="w-64">
              <InputGroupInput
                placeholder="Search tickets…"
                aria-label="Search tickets"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
          </form>

          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              aria-label="Quick actions"
              title="Quick actions"
              onClick={() => setPaletteOpen(true)}
            >
              <Search data-icon="inline-start" />
              <span className="hidden lg:inline">Quick actions</span>
              <Kbd className="hidden lg:inline-flex">{commandKeyLabel(isMac)}</Kbd>
            </Button>

            <DropdownMenu>
              <div className="relative">
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Notifications" />}>
                  <Bell />
                </DropdownMenuTrigger>
                {unread > 0 && (
                  <span
                    aria-label={`${unread} unread`}
                    className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary"
                  />
                )}
              </div>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                  {notifications.isLoading && <DropdownMenuItem disabled>Loading…</DropdownMenuItem>}
                  {(notifications.data ?? []).slice(0, 8).map((notification) => (
                    <DropdownMenuItem
                      key={String(notification.id)}
                      onClick={async () => {
                        await api.markNotificationRead(String(notification.id))
                        await notifications.refetch()
                      }}
                    >
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className={cn("truncate font-medium", Boolean(notification.readAt) && "text-muted-foreground")}>
                          {String(notification.title)}
                        </span>
                        <span className="line-clamp-2 text-muted-foreground">{String(notification.body ?? "")}</span>
                      </span>
                    </DropdownMenuItem>
                  ))}
                  {!notifications.isLoading && (notifications.data ?? []).length === 0 && (
                    <DropdownMenuItem disabled>All caught up.</DropdownMenuItem>
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" aria-label="Account menu" />}>
                <Avatar size="sm">
                  <AvatarFallback>{initials || "??"}</AvatarFallback>
                </Avatar>
                <span className="hidden sm:block">{user?.name ?? "Agent"}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <span className="block">{user?.name}</span>
                    <span className="block font-normal text-muted-foreground">{user?.email}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem render={<Link href="/app/settings" />}>Workspace settings</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={signOut}>
                    <LogOut />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </SidebarInset>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </SidebarProvider>
  )
}
