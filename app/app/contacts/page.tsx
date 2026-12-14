"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { BookUser, Plus, Search, X } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, ApiError } from "@/lib/api-client"

const emptyForm = { name: "", email: "", company: "" }

export default function ContactsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [show, setShow] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const contacts = useQuery({
    queryKey: ["contacts", search],
    queryFn: () => api.catalog("contacts", search || undefined),
  })

  async function create() {
    if (!form.name) return
    setSaving(true)
    setError(null)
    try {
      await api.createCatalog("contacts", form)
      setForm(emptyForm)
      setShow(false)
      await queryClient.invalidateQueries({ queryKey: ["contacts"] })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save the contact")
    } finally {
      setSaving(false)
    }
  }

  const items = contacts.data ?? []
  const set = (key: keyof typeof emptyForm) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }))

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Contacts"
          description="Everyone who has reached out to your team."
          actions={
            <>
              <InputGroup className="w-full sm:w-72">
                <InputGroupInput
                  placeholder="Search contacts…"
                  aria-label="Search contacts"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
              </InputGroup>
              <Button onClick={() => setShow((visible) => !visible)}>
                {show ? <X data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                {show ? "Cancel" : "Add contact"}
              </Button>
            </>
          }
        />

        {show && (
          <Card>
            <CardHeader>
              <CardTitle>New contact</CardTitle>
              <CardDescription>Add someone your team has been talking to.</CardDescription>
            </CardHeader>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void create()
              }}
            >
              <CardContent>
                <FieldGroup className="grid gap-4 md:grid-cols-3">
                  <Field>
                    <FieldLabel htmlFor="contact-name">Name</FieldLabel>
                    <Input id="contact-name" placeholder="Name" value={form.name} onChange={set("name")} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="contact-email">Email</FieldLabel>
                    <Input id="contact-email" type="email" placeholder="Email" value={form.email} onChange={set("email")} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="contact-company">Company</FieldLabel>
                    <Input id="contact-company" placeholder="Company" value={form.company} onChange={set("company")} />
                  </Field>
                </FieldGroup>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button type="submit" disabled={!form.name || saving}>
                  {saving && <Spinner data-icon="inline-start" />}
                  Save
                </Button>
              </CardFooter>
            </form>
            {error && (
              <CardContent>
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              </CardContent>
            )}
          </Card>
        )}

        <Card size="sm">
          <CardHeader>
            <CardTitle>All contacts</CardTitle>
            <CardDescription>
              {contacts.isLoading ? "Loading…" : `${items.length} ${items.length === 1 ? "contact" : "contacts"}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {contacts.isLoading ? (
              <div className="flex flex-col gap-2">
                {[0, 1, 2, 3, 4].map((index) => (
                  <Skeleton key={index} className="h-10" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <BookUser />
                  </EmptyMedia>
                  <EmptyTitle>{search ? "No contacts found" : "No contacts yet"}</EmptyTitle>
                  <EmptyDescription>
                    {search
                      ? `Nothing matches “${search}”. Try a different name or email.`
                      : "Add the people your team supports to keep their history in one place."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Added</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((contact) => (
                    <TableRow key={String(contact.id)}>
                      <TableCell className="font-medium">{String(contact.name)}</TableCell>
                      <TableCell className="text-muted-foreground">{String(contact.email ?? "—")}</TableCell>
                      <TableCell className="text-muted-foreground">{String(contact.company ?? "—")}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {contact.createdAt ? new Date(String(contact.createdAt)).toLocaleDateString() : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
