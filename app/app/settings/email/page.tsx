"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, CircleAlert, CircleCheck } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useActionDone } from "@/hooks/use-action-done"
import { api, ApiError } from "@/lib/api-client"
import { cn } from "@/lib/utils"

type EmailConfig = Record<string, unknown>

type Form = {
  address: string
  smtpHost: string
  smtpPort: string
  smtpUser: string
  smtpPass: string
  imapHost: string
  imapPort: string
  imapUser: string
  imapPass: string
  csatDelayHours: string
}

type Feedback = { tone: "success" | "error"; text: string } | null

export default function EmailSettingsPage() {
  const current = useQuery({ queryKey: ["tenantEmail"], queryFn: api.tenantEmail })

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Email channel"
          description="Customers email your support address; replies leave from it with proper threading."
        />
        {current.data ? <EmailForm key={String(current.data.address ?? "email")} config={current.data} /> : <Skeleton className="h-72 w-full" />}
      </div>
    </div>
  )
}

function EmailForm({ config }: { config: EmailConfig }) {
  const queryClient = useQueryClient()
  const smtp = (config.smtp ?? {}) as Record<string, string>
  const imap = (config.imap ?? {}) as Record<string, string>

  // Initialised from the loaded settings once; no effect can overwrite edits.
  const [form, setForm] = useState<Form>({
    address: String(config.address ?? ""),
    smtpHost: String(smtp.host ?? ""),
    smtpPort: String(smtp.port ?? "587"),
    smtpUser: String(smtp.user ?? ""),
    smtpPass: "",
    imapHost: String(imap.host ?? ""),
    imapPort: String(imap.port ?? "993"),
    imapUser: String(imap.user ?? ""),
    imapPass: "",
    csatDelayHours: String(config.csatDelayHours ?? 24),
  })
  const [feedback, setFeedback] = useState<Feedback>(null)

  const save = useMutation({
    mutationFn: () =>
      api.configureEmail({
        address: form.address,
        csatDelayHours: Number(form.csatDelayHours),
        smtp: {
          host: form.smtpHost,
          port: Number(form.smtpPort),
          user: form.smtpUser,
          ...(form.smtpPass ? { pass: form.smtpPass } : { pass: "current" }),
          secure: Number(form.smtpPort) === 465,
        },
        imap: {
          host: form.imapHost,
          port: Number(form.imapPort),
          user: form.imapUser,
          ...(form.imapPass ? { pass: form.imapPass } : { pass: "current" }),
          tls: Number(form.imapPort) === 993,
        },
      }),
    onSuccess: async () => {
      setFeedback({ tone: "success", text: "Replies will now be emailed and new mail will be polled every minute." })
      setForm((value) => ({ ...value, smtpPass: "", imapPass: "" }))
      await queryClient.invalidateQueries({ queryKey: ["tenantEmail"] })
    },
    onError: (error) =>
      setFeedback({
        tone: "error",
        text: error instanceof ApiError ? error.message : "Could not save the email settings",
      }),
  })
  const saved = useActionDone(save.isSuccess, save.submittedAt)

  const set = (key: keyof Form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((value) => ({ ...value, [key]: event.target.value }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mail server settings</CardTitle>
        <CardDescription>Saved passwords are masked and never sent back to the browser.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field className="md:max-w-xl">
            <FieldLabel htmlFor="email-address">Support address</FieldLabel>
            <Input id="email-address" type="email" placeholder="support@yourcompany.com" value={form.address} onChange={set("address")} />
          </Field>

          {/* SMTP and IMAP sit side by side on wide screens instead of a long single column. */}
          <FieldGroup className="grid gap-6 xl:grid-cols-2">
            <FieldSet>
              <FieldLegend variant="label">Outgoing mail (SMTP)</FieldLegend>
              <FieldDescription>Used to send replies to customers.</FieldDescription>
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="smtp-host">SMTP host</FieldLabel>
                  <Input id="smtp-host" value={form.smtpHost} onChange={set("smtpHost")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="smtp-port">SMTP port</FieldLabel>
                  <Input id="smtp-port" inputMode="numeric" value={form.smtpPort} onChange={set("smtpPort")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="smtp-user">SMTP user</FieldLabel>
                  <Input id="smtp-user" value={form.smtpUser} onChange={set("smtpUser")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="smtp-pass">SMTP password</FieldLabel>
                  <Input id="smtp-pass" type="password" placeholder="Leave blank to keep current" value={form.smtpPass} onChange={set("smtpPass")} />
                </Field>
              </FieldGroup>
            </FieldSet>

            <FieldSet>
              <FieldLegend variant="label">Incoming mail (IMAP)</FieldLegend>
              <FieldDescription>Polled for new customer emails.</FieldDescription>
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="imap-host">IMAP host</FieldLabel>
                  <Input id="imap-host" value={form.imapHost} onChange={set("imapHost")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="imap-port">IMAP port</FieldLabel>
                  <Input id="imap-port" inputMode="numeric" value={form.imapPort} onChange={set("imapPort")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="imap-user">IMAP user</FieldLabel>
                  <Input id="imap-user" value={form.imapUser} onChange={set("imapUser")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="imap-pass">IMAP password</FieldLabel>
                  <Input id="imap-pass" type="password" placeholder="Leave blank to keep current" value={form.imapPass} onChange={set("imapPass")} />
                </Field>
              </FieldGroup>
            </FieldSet>
          </FieldGroup>

          <Field className="md:max-w-xl">
            <FieldLabel htmlFor="csat-delay">Hours after resolution before CSAT survey</FieldLabel>
            <Input id="csat-delay" type="number" min={0} value={form.csatDelayHours} onChange={set("csatDelayHours")} />
          </Field>
        </FieldGroup>
      </CardContent>
      <CardFooter className="flex-wrap gap-3">
        <Button onClick={() => save.mutate()} disabled={!form.address || save.isPending} className={cn(saved && "action-done")}>
          {save.isPending ? <Spinner data-icon="inline-start" /> : saved ? <Check data-icon="inline-start" /> : null}
          {saved ? "Saved" : "Save email settings"}
        </Button>
        {feedback && (
          <Alert variant={feedback.tone === "error" ? "destructive" : "default"}>
            {feedback.tone === "error" ? <CircleAlert /> : <CircleCheck />}
            <AlertDescription>{feedback.text}</AlertDescription>
          </Alert>
        )}
      </CardFooter>
    </Card>
  )
}
