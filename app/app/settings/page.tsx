"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, ChevronRight, CreditCard, KeyRound, Mail, UsersRound, Webhook } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useActionDone } from "@/hooks/use-action-done"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"

const integrations = [
  { href: "/app/settings/email", title: "Email channel", detail: "SMTP, IMAP and survey timing.", icon: Mail },
  { href: "/app/settings/billing", title: "Billing", detail: "Plan and payment details.", icon: CreditCard },
  { href: "/app/settings/webhooks", title: "Outbound webhooks", detail: "Send events to other systems.", icon: Webhook },
  { href: "/app/settings/portal", title: "Customer portal", detail: "Passwordless links for customers.", icon: UsersRound },
  { href: "/app/settings/api-keys", title: "API keys & MCP access", detail: "Let any external system or AI agent use your inbox.", icon: KeyRound },
]

type Tenant = Record<string, unknown>

export default function SettingsPage() {
  const tenant = useQuery({ queryKey: ["tenant"], queryFn: api.tenant })

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader title="Settings" description="Workspace details and integrations." />

        {tenant.data ? (
          // Keyed by tenant so switching workspace rebuilds the form. Within one
          // workspace the form keeps the user's edits: nothing syncs from effects.
          <WorkspaceForm key={String(tenant.data.id)} tenant={tenant.data} />
        ) : (
          <Skeleton className="h-64 w-full" />
        )}

        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">Integrations</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
            {integrations.map(({ href, title, detail, icon: Icon }) => (
              <Item key={href} variant="outline" render={<Link href={href} />} className="h-full">
                <ItemMedia variant="icon">
                  <Icon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{title}</ItemTitle>
                  <ItemDescription>{detail}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </ItemActions>
              </Item>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function WorkspaceForm({ tenant }: { tenant: Tenant }) {
  const queryClient = useQueryClient()
  const settings = (tenant.settings ?? {}) as Record<string, unknown>
  const hours = (settings.businessHours ?? {}) as Record<string, unknown>
  const assign = (settings.assignment ?? {}) as Record<string, unknown>

  // Initialised from the loaded workspace exactly once, on mount.
  const [name, setName] = useState(String(tenant.name ?? ""))
  const [timezone, setTimezone] = useState(String(tenant.timezone ?? "UTC"))
  const [days, setDays] = useState(((hours.days as number[] | undefined) ?? [1, 2, 3, 4, 5]).join(","))
  const [start, setStart] = useState(String(hours.start ?? "09:00"))
  const [end, setEnd] = useState(String(hours.end ?? "17:00"))
  const [holidays, setHolidays] = useState(((hours.holidays as string[] | undefined) ?? []).join(", "))
  const [assignment, setAssignment] = useState(String(assign.mode ?? "none"))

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
      await queryClient.invalidateQueries({ queryKey: ["tenant"] })
    },
  })
  const saved = useActionDone(save.isSuccess, save.submittedAt)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Workspace</CardTitle>
        <CardDescription>These settings drive SLA timers and how new tickets are assigned.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="settings-name">Workspace name</FieldLabel>
            <Input id="settings-name" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="settings-timezone">Timezone</FieldLabel>
            <Input id="settings-timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} />
            <FieldDescription>An IANA zone, for example Europe/London.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="settings-days">Working days (0=Sun … 6=Sat)</FieldLabel>
            <Input id="settings-days" value={days} onChange={(event) => setDays(event.target.value)} placeholder="1,2,3,4,5" />
          </Field>
          <Field>
            <FieldLabel htmlFor="settings-start">Start</FieldLabel>
            <Input id="settings-start" type="time" value={start} onChange={(event) => setStart(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="settings-end">End</FieldLabel>
            <Input id="settings-end" type="time" value={end} onChange={(event) => setEnd(event.target.value)} />
            <FieldDescription>SLA clocks only run between start and end on working days.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="settings-assignment">Automatic assignment</FieldLabel>
            <NativeSelect id="settings-assignment" value={assignment} onChange={(event) => setAssignment(event.target.value)}>
              <NativeSelectOption value="none">None — manual triage</NativeSelectOption>
              <NativeSelectOption value="round_robin">Round robin</NativeSelectOption>
              <NativeSelectOption value="load_balanced">Least busy agent</NativeSelectOption>
            </NativeSelect>
          </Field>
          <Field className="md:col-span-2 xl:col-span-3">
            <FieldLabel htmlFor="settings-holidays">Holidays (YYYY-MM-DD, comma separated)</FieldLabel>
            <Input id="settings-holidays" value={holidays} onChange={(event) => setHolidays(event.target.value)} placeholder="2026-12-25, 2026-12-26" />
          </Field>
        </FieldGroup>
      </CardContent>
      <CardFooter>
        <Button onClick={() => save.mutate()} disabled={save.isPending} className={cn(saved && "action-done")}>
          {save.isPending ? <Spinner data-icon="inline-start" /> : saved ? <Check data-icon="inline-start" /> : null}
          {saved ? "Saved" : "Save changes"}
        </Button>
      </CardFooter>
    </Card>
  )
}
