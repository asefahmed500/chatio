"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { KeyRound, Mail, CreditCard, Webhook, UsersRound } from "lucide-react"
import { api } from "@/lib/api-client"

export default function SettingsPage() {
  const queryClient = useQueryClient()
  const tenant = useQuery({ queryKey: ["tenant"], queryFn: api.tenant })
  const [name, setName] = useState("")
  const [timezone, setTimezone] = useState("UTC")
  const [days, setDays] = useState("1,2,3,4,5")
  const [start, setStart] = useState("09:00")
  const [end, setEnd] = useState("17:00")
  const [holidays, setHolidays] = useState("")
  const [assignment, setAssignment] = useState("none")
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (tenant.data) {
      setName(String(tenant.data.name ?? ""))
      setTimezone(String(tenant.data.timezone ?? "UTC"))
      const settings = (tenant.data.settings ?? {}) as Record<string, unknown>
      const hours = (settings.businessHours ?? {}) as Record<string, unknown>
      const assign = (settings.assignment ?? {}) as Record<string, unknown>
      setDays(((hours.days as number[] | undefined) ?? [1, 2, 3, 4, 5]).join(","))
      setStart(String(hours.start ?? "09:00"))
      setEnd(String(hours.end ?? "17:00"))
      setHolidays(((hours.holidays as string[] | undefined) ?? []).join(", "))
      setAssignment(String(assign.mode ?? "none"))
    }
  }, [tenant.data])

  const save = useMutation({
    mutationFn: () =>
      api.updateTenant({
        name,
        timezone,
        businessHours: {
          days: days.split(",").map((d) => Number(d.trim())).filter((d) => d >= 0 && d <= 6),
          start,
          end,
          holidays: holidays.split(",").map((h) => h.trim()).filter(Boolean),
        },
        settings: { assignment: { mode: assignment } },
      }),
    onSuccess: async () => {
      setSaved(true)
      await queryClient.invalidateQueries({ queryKey: ["tenant"] })
    },
  })

  return (
    <div className="h-full overflow-y-auto p-6">
      <h1 className="text-xl font-semibold">Settings</h1>
      <p className="text-sm text-muted-foreground">Workspace details and integrations.</p>
      <div className="mt-5 max-w-xl space-y-4 rounded-lg border bg-white p-5">
        <div className="space-y-2">
          <label htmlFor="settings-name" className="text-sm font-medium">Workspace name</label>
          <Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <label htmlFor="settings-timezone" className="text-sm font-medium">Timezone</label>
          <Input id="settings-timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
        </div>
        <div className="space-y-2">
          <label htmlFor="settings-days" className="text-sm font-medium">Working days (0=Sun … 6=Sat)</label>
          <Input id="settings-days" value={days} onChange={(e) => setDays(e.target.value)} placeholder="1,2,3,4,5" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><label htmlFor="settings-start" className="text-sm font-medium">Start</label><Input id="settings-start" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div className="space-y-2"><label htmlFor="settings-end" className="text-sm font-medium">End</label><Input id="settings-end" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        </div>
        <div className="space-y-2">
          <label htmlFor="settings-holidays" className="text-sm font-medium">Holidays (YYYY-MM-DD, comma separated)</label>
          <Input id="settings-holidays" value={holidays} onChange={(e) => setHolidays(e.target.value)} placeholder="2026-12-25, 2026-12-26" />
        </div>
        <div className="space-y-2">
          <label htmlFor="settings-assignment" className="text-sm font-medium">Automatic assignment</label>
          <select id="settings-assignment" value={assignment} onChange={(e) => setAssignment(e.target.value)} className="w-full rounded-md border bg-white px-3 py-2 text-sm">
            <option value="none">None — manual triage</option>
            <option value="round_robin">Round robin</option>
            <option value="load_balanced">Least busy agent</option>
          </select>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Save changes</Button>
          {saved && <span className="text-sm text-emerald-600">Saved</span>}
        </div>
      </div>
      <div className="mt-4 grid max-w-xl gap-3 sm:grid-cols-2">
        <Link href="/app/settings/email" className="flex items-center gap-3 rounded-lg border bg-white p-5 hover:bg-muted/50">
          <Mail className="size-5 text-orange-600" />
          <div>
            <p className="text-sm font-medium">Email channel</p>
            <p className="text-xs text-muted-foreground">SMTP, IMAP and survey timing.</p>
          </div>
        </Link>
        <Link href="/app/settings/billing" className="flex items-center gap-3 rounded-lg border bg-white p-5 hover:bg-muted/50">
          <CreditCard className="size-5 text-orange-600" />
          <div>
            <p className="text-sm font-medium">Billing</p>
            <p className="text-xs text-muted-foreground">Plan and payment details.</p>
          </div>
        </Link>
      </div>
      <div className="mt-3 grid max-w-xl gap-3 sm:grid-cols-2">
        <Link href="/app/settings/webhooks" className="flex items-center gap-3 rounded-lg border bg-white p-5 hover:bg-muted/50">
          <Webhook className="size-5 text-orange-600" />
          <div>
            <p className="text-sm font-medium">Outbound webhooks</p>
            <p className="text-xs text-muted-foreground">Send events to other systems.</p>
          </div>
        </Link>
        <Link href="/app/settings/portal" className="flex items-center gap-3 rounded-lg border bg-white p-5 hover:bg-muted/50">
          <UsersRound className="size-5 text-orange-600" />
          <div>
            <p className="text-sm font-medium">Customer portal</p>
            <p className="text-xs text-muted-foreground">Passwordless links for customers.</p>
          </div>
        </Link>
      </div>
      <Link href="/app/settings/api-keys" className="mt-4 flex max-w-xl items-center gap-3 rounded-lg border bg-white p-5 hover:bg-muted/50">
        <KeyRound className="size-5 text-orange-600" />
        <div>
          <p className="text-sm font-medium">API keys & MCP access</p>
          <p className="text-xs text-muted-foreground">Let any external system or AI agent use your inbox.</p>
        </div>
      </Link>
    </div>
  )
}
