"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { BookOpen, Plus, X } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api-client"

const emptyForm = { title: "", body: "" }

export default function KnowledgePage() {
  const queryClient = useQueryClient()
  const [show, setShow] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null)
  const articles = useQuery({ queryKey: ["articles"], queryFn: () => api.catalog("articles") })

  async function create(publish: boolean) {
    if (!form.title || !form.body || saving) return
    setSaving(publish ? "publish" : "draft")
    try {
      const slug = form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      await api.createCatalog("articles", {
        ...form,
        slug,
        status: publish ? "PUBLISHED" : "DRAFT",
        publishedAt: publish ? new Date().toISOString() : null,
      })
      setForm(emptyForm)
      setShow(false)
      await queryClient.invalidateQueries({ queryKey: ["articles"] })
    } finally {
      setSaving(null)
    }
  }

  const items = articles.data ?? []

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Knowledge base"
          description="Articles your agents can reuse and customers can self-serve."
          actions={
            <Button onClick={() => setShow((visible) => !visible)}>
              {show ? <X data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
              {show ? "Cancel" : "New article"}
            </Button>
          }
        />

        {show && (
          <Card>
            <CardHeader>
              <CardTitle>New article</CardTitle>
              <CardDescription>Write it once; every agent can reuse it in a reply.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="article-title">Title</FieldLabel>
                  <Input
                    id="article-title"
                    placeholder="Article title"
                    value={form.title}
                    onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="article-body">Article</FieldLabel>
                  <Textarea
                    id="article-body"
                    placeholder="Write the article…"
                    rows={8}
                    value={form.body}
                    onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
                  />
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="justify-end gap-2">
              <Button variant="outline" disabled={!form.title || !form.body || saving !== null} onClick={() => create(false)}>
                {saving === "draft" && <Spinner data-icon="inline-start" />}
                Save draft
              </Button>
              <Button disabled={!form.title || !form.body || saving !== null} onClick={() => create(true)}>
                {saving === "publish" && <Spinner data-icon="inline-start" />}
                Publish
              </Button>
            </CardFooter>
          </Card>
        )}

        {articles.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-40" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card size="sm">
            <CardContent>
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <BookOpen />
                  </EmptyMedia>
                  <EmptyTitle>No articles yet</EmptyTitle>
                  <EmptyDescription>
                    Save your first answer once, then drop it into any reply from “Saved replies”.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {items.map((article) => {
              const published = String(article.status) === "PUBLISHED"
              return (
                <Card key={String(article.id)} size="sm" className="flex flex-col">
                  <CardHeader>
                    <CardTitle className="line-clamp-2">{String(article.title)}</CardTitle>
                    <CardDescription className="line-clamp-3">{String(article.body)}</CardDescription>
                    <CardAction>
                      <Badge variant={published ? "secondary" : "outline"}>{published ? "Published" : "Draft"}</Badge>
                    </CardAction>
                  </CardHeader>
                  <CardFooter className="mt-auto">
                    <span className="text-xs text-muted-foreground">
                      Updated {new Date(String(article.updatedAt)).toLocaleDateString()}
                    </span>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
