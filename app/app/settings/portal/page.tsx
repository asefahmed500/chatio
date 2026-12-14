"use client"

import { useState } from "react"
import { CircleAlert, CircleCheck, Info } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { api, ApiError } from "@/lib/api-client"

const steps = [
  { title: "Enter the customer's email", detail: "Use the address they already write to you from." },
  { title: "We send a signed link", detail: "No password to remember. The link is unique to that customer." },
  { title: "They view, reply and rate", detail: "Their tickets and replies stay in this inbox." },
]

type Result =
  | { kind: "sent"; email: string }
  | { kind: "missing" }
  | { kind: "error"; message: string }

export default function PortalSettingsPage() {
  const [email, setEmail] = useState("")
  const [result, setResult] = useState<Result | null>(null)
  const [pending, setPending] = useState(false)

  async function send() {
    if (!email || pending) return
    setPending(true)
    try {
      const response = await api.portalLink(email)
      setResult(response.matches ? { kind: "sent", email } : { kind: "missing" })
    } catch (error) {
      setResult({
        kind: "error",
        message: error instanceof ApiError ? error.message : "Could not send the portal link",
      })
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Customer portal"
          description="Passwordless links that let customers follow their own tickets."
        />

        <div className="grid gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-7">
            <CardHeader>
              <CardTitle>Send a portal link</CardTitle>
              <CardDescription>
                Customers get a signed link — no password — to view their tickets, reply and rate support.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="portal-email">Customer email</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="portal-email"
                      type="email"
                      placeholder="customer@company.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton onClick={() => void send()} disabled={!email || pending}>
                        Send portal link
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                  <FieldDescription>
                    Email delivery needs SMTP configured. The signed link is also returned by the API, so you can
                    deliver it through your own system.
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </CardContent>
            {result && (
              <CardContent>
                <Alert variant={result.kind === "error" ? "destructive" : "default"}>
                  {result.kind === "sent" ? <CircleCheck /> : <Info />}
                  <AlertTitle>
                    {result.kind === "sent" && `Portal link sent to ${result.email}.`}
                    {result.kind === "missing" && "No contact found with that email."}
                    {result.kind === "error" && "Could not send the link"}
                  </AlertTitle>
                  {result.kind === "missing" && (
                    <AlertDescription>Add the customer under Contacts first, then send the link again.</AlertDescription>
                  )}
                  {result.kind === "error" && <AlertDescription>{result.message}</AlertDescription>}
                </Alert>
              </CardContent>
            )}
          </Card>

          <Card className="xl:col-span-5">
            <CardHeader>
              <CardTitle>How it works</CardTitle>
              <CardDescription>Three steps from request to resolved ticket.</CardDescription>
            </CardHeader>
            <CardContent>
              <ItemGroup>
                {steps.map((step, index) => (
                  <Item key={step.title} variant="muted" size="sm">
                    <ItemMedia variant="icon">{index + 1}</ItemMedia>
                    <ItemContent>
                      <ItemTitle>{step.title}</ItemTitle>
                      <ItemDescription>{step.detail}</ItemDescription>
                    </ItemContent>
                  </Item>
                ))}
              </ItemGroup>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
