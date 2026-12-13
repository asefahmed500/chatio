"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api-client"

export default function ContactsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [form, setForm] = useState({ name: "", email: "", company: "" })
  const [show, setShow] = useState(false)
  const contacts = useQuery({
    queryKey: ["contacts", search],
    queryFn: () => api.catalog("contacts", search || undefined),
  })

  async function create() {
    if (!form.name) return
    await api.createCatalog("contacts", form)
    setForm({ name: "", email: "", company: "" })
    setShow(false)
    await queryClient.invalidateQueries({ queryKey: ["contacts"] })
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Contacts</h1>
          <p className="text-sm text-muted-foreground">Everyone who has reached out to your team.</p>
        </div>
        <Button onClick={() => setShow((v) => !v)}>{show ? "Cancel" : "Add contact"}</Button>
      </div>
      {show && (
        <div className="mb-4 flex flex-wrap gap-2 rounded-lg border bg-white p-4">
          <Input placeholder="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Input placeholder="Email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <Input placeholder="Company" value={form.company} onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))} />
          <Button onClick={create}>Save</Button>
        </div>
      )}
      <Input placeholder="Search contacts…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4 max-w-sm" />
      <div className="overflow-hidden rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Company</th></tr>
          </thead>
          <tbody>
            {(contacts.data ?? []).map((c) => (
              <tr key={String(c.id)} className="border-t">
                <td className="px-4 py-3 font-medium">{String(c.name)}</td>
                <td className="px-4 py-3 text-muted-foreground">{String(c.email ?? "—")}</td>
                <td className="px-4 py-3 text-muted-foreground">{String(c.company ?? "—")}</td>
              </tr>
            ))}
            {contacts.data?.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">No contacts yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
