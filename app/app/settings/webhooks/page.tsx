"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Copy, Webhook } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useCopy } from "@/hooks/use-copy"
import { api, ApiError } from "@/lib/api-client"

const events = ["conversation.created", "conversation.updated", "message.created", "csat.received"]

export default function WebhooksPage() {
  const queryClient = useQueryClient()
  const hooks = useQuery({ queryKey: ["webhooks"], queryFn: api.webhooks })
  const [url, setUrl] = useState("")
  const [selected, setSelected] = useState<string[]>(["conversation.created"])
  const [secret, setSecret] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removeTarget, setRemoveTarget] = useState<{ id: string; url: string } | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const { copied, copy } = useCopy()

  const create = useMutation({
    mutationFn: () => api.createWebhook({ url, events: selected }),
    onSuccess: async (result) => {
      setSecret(result.secret)
      setUrl("")
      setError(null)
      await queryClient.invalidateQueries({ queryKey: ["webhooks"] })
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not add the endpoint"),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteWebhook(id),
    onSuccess: async () => {
      setRemoveTarget(null)
      setRemoveError(null)
      await queryClient.invalidateQueries({ queryKey: ["webhooks"] })
    },
    onError: (err) => setRemoveError(err instanceof ApiError ? err.message : "Could not remove the endpoint"),
  })

  const items = hooks.data ?? []

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Outbound webhooks"
          description="Signed POST requests to any external system, retried up to five times."
        />

        <div className="grid gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-5">
            <CardHeader>
              <CardTitle>Add an endpoint</CardTitle>
              <CardDescription>We POST JSON with an HMAC signature header you can verify.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="webhook-url">Endpoint URL</FieldLabel>
                  <InputGroup>
                    <InputGroupAddon>
                      <InputGroupText>https://</InputGroupText>
                    </InputGroupAddon>
                    <InputGroupInput
                      id="webhook-url"
                      placeholder="your-system.com/hooks/support"
                      value={url.replace(/^https?:\/\//, "")}
                      onChange={(event) => setUrl(event.target.value)}
                    />
                  </InputGroup>
                  <FieldDescription>Must be publicly reachable over HTTPS.</FieldDescription>
                </Field>
                <FieldSet>
                  <FieldLegend variant="label">Events</FieldLegend>
                  <FieldDescription>Only the events you pick are delivered.</FieldDescription>
                  <ToggleGroup
                    variant="outline"
                    spacing={1}
                    multiple
                    aria-label="Events"
                    className="flex-wrap"
                    value={selected}
                    onValueChange={(next) => setSelected([...next])}
                  >
                    {events.map((event) => (
                      <ToggleGroupItem key={event} value={event} size="sm">
                        {event}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </FieldSet>
              </FieldGroup>
            </CardContent>
            <CardFooter className="flex-wrap gap-3">
              <Button
                onClick={() => create.mutate()}
                disabled={!url || selected.length === 0 || create.isPending}
              >
                {create.isPending && <Spinner data-icon="inline-start" />}
                Add endpoint
              </Button>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </CardFooter>

            {secret && (
              <CardContent>
                <Alert>
                  <Webhook />
                  <AlertTitle>Signing secret — copy it now.</AlertTitle>
                  <AlertDescription className="flex flex-col gap-2">
                    <code className="block rounded-md bg-muted p-3 break-all text-xs">{secret}</code>
                    <span>Verify each request with this secret before trusting it.</span>
                  </AlertDescription>
                  <AlertAction>
                    <Button variant="outline" size="sm" onClick={() => void copy(secret)}>
                      {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </AlertAction>
                </Alert>
              </CardContent>
            )}
          </Card>

          <Card className="xl:col-span-7">
            <CardHeader>
              <CardTitle>Endpoints</CardTitle>
              <CardDescription>
                {hooks.isLoading ? "Loading…" : `${items.length} ${items.length === 1 ? "endpoint" : "endpoints"}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {hooks.isLoading ? (
                <div className="flex flex-col gap-2">
                  {[0, 1].map((index) => (
                    <Skeleton key={index} className="h-10" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <Empty className="py-10">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Webhook />
                    </EmptyMedia>
                    <EmptyTitle>No endpoints yet</EmptyTitle>
                    <EmptyDescription>Add one to push ticket events into your own systems.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>URL</TableHead>
                      <TableHead>Events</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((hook) => (
                      <TableRow key={String(hook.id)}>
                        <TableCell className="max-w-72 truncate font-medium">{String(hook.url)}</TableCell>
                        <TableCell>
                          <span className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                            {(hook.events as string[]).join(", ")}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setRemoveError(null)
                              setRemoveTarget({ id: String(hook.id), url: String(hook.url) })
                            }}
                          >
                            Remove
                          </Button>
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

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveTarget(null)
            setRemoveError(null)
          }
        }}
        title="Remove this endpoint?"
        description={
          <>
            <span className="font-mono">{removeTarget?.url}</span> stops receiving events immediately and its
            signing secret is discarded.
          </>
        }
        confirmLabel="Remove endpoint"
        variant="destructive"
        pending={remove.isPending}
        error={removeError}
        onConfirm={() => removeTarget && remove.mutate(removeTarget.id)}
      />
    </div>
  )
}
