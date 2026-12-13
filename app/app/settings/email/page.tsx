"use client"

import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api-client"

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

const empty: Form = {
  address: "", smtpHost: "", smtpPort: "587", smtpUser: "", smtpPass: "",
  imapHost: "", imapPort: "993", imapUser: "", imapPass: "", csatDelayHours: "24",
}

export default function EmailSettingsPage() {
  const queryClient = useQueryClient()
  const current = useQuery({ queryKey: ["tenantEmail"], queryFn: api.tenantEmail })
  const [form, setForm] = useState<Form>(empty)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const data = current.data
    if (!data) return
    const smtp = (data.smtp ?? {}) as Record<string, string>
    const imap = (data.imap ?? {}) as Record<string, string>
    setForm({
      address: String(data.address ?? ""),
      smtpHost: String(smtp.host ?? ""),
      smtpPort: String(smtp.port ?? "587"),
      smtpUser: String(smtp.user ?? ""),
      smtpPass: "",
      imapHost: String(imap.host ?? ""),
      imapPort: String(imap.port ?? "993"),
      imapUser: String(imap.user ?? ""),
      imapPass: "",
      csatDelayHours: String(data.csatDelayHours ?? 24),
    })
  }, [current.data])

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
      setMessage("Saved. Replies will now be emailed and new mail will be polled every minute.")
      setForm((f) => ({ ...f, smtpPass: "", imapPass: "" }))
      await queryClient.invalidateQueries({ queryKey: ["tenantEmail"] })
    },
    onError: () => setMessage("Could not save the email settings"),
  })

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  return (
    <div className="h-full overflow-y-auto p-6">
      <h1 className="text-xl font-semibold">Email channel</h1>
      <p className="text-sm text-muted-foreground">
        Customers email your support address; replies leave from it with proper threading.
      </p>
      <div className="mt-5 max-w-2xl space-y-5 rounded-lg border bg-white p-5">
        <div className="space-y-2">
          <label className="text-sm font-medium">Support address</label>
          <Input placeholder="support@yourcompany.com" value={form.address} onChange={set("address")} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2"><label className="text-sm font-medium">SMTP host</label><Input value={form.smtpHost} onChange={set("smtpHost")} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">SMTP port</label><Input value={form.smtpPort} onChange={set("smtpPort")} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">SMTP user</label><Input value={form.smtpUser} onChange={set("smtpUser")} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">SMTP password</label><Input type="password" placeholder="Leave blank to keep current" value={form.smtpPass} onChange={set("smtpPass")} /></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2"><label className="text-sm font-medium">IMAP host</label><Input value={form.imapHost} onChange={set("imapHost")} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">IMAP port</label><Input value={form.imapPort} onChange={set("imapPort")} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">IMAP user</label><Input value={form.imapUser} onChange={set("imapUser")} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">IMAP password</label><Input type="password" placeholder="Leave blank to keep current" value={form.imapPass} onChange={set("imapPass")} /></div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Hours after resolution before CSAT survey</label>
          <Input type="number" min={0} value={form.csatDelayHours} onChange={set("csatDelayHours")} />
        </div>
        <Button onClick={() => save.mutate()} disabled={!form.address}>Save email settings</Button>
        {message && <p className="text-sm text-emerald-700">{message}</p>}
      </div>
    </div>
  )
}
