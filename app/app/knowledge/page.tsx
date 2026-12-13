"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { api } from "@/lib/api-client"

export default function KnowledgePage() {
  const queryClient = useQueryClient()
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({ title: "", body: "" })
  const articles = useQuery({ queryKey: ["articles"], queryFn: () => api.catalog("articles") })

  async function create(publish: boolean) {
    if (!form.title || !form.body) return
    const slug = form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    await api.createCatalog("articles", { ...form, slug, status: publish ? "PUBLISHED" : "DRAFT", publishedAt: publish ? new Date().toISOString() : null })
    setForm({ title: "", body: "" })
    setShow(false)
    await queryClient.invalidateQueries({ queryKey: ["articles"] })
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Knowledge base</h1>
          <p className="text-sm text-muted-foreground">Articles your agents can reuse and customers can self-serve.</p>
        </div>
        <Button onClick={() => setShow((v) => !v)}>{show ? "Cancel" : "New article"}</Button>
      </div>
      {show && (
        <div className="mb-4 space-y-2 rounded-lg border bg-white p-4">
          <Input placeholder="Article title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          <Textarea placeholder="Write the article…" rows={5} value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} />
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => create(false)}>Save draft</Button>
            <Button onClick={() => create(true)}>Publish</Button>
          </div>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {(articles.data ?? []).map((a) => (
          <div key={String(a.id)} className="rounded-lg border bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-medium">{String(a.title)}</h2>
              <Badge variant="secondary" className="text-[10px]">{String(a.status)}</Badge>
            </div>
            <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{String(a.body)}</p>
            <p className="mt-3 text-xs text-muted-foreground">Updated {new Date(String(a.updatedAt)).toLocaleDateString()}</p>
          </div>
        ))}
        {articles.data?.length === 0 && <p className="text-sm text-muted-foreground">No articles yet.</p>}
      </div>
    </div>
  )
}
