"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Copy, KeyRound } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useCopy } from "@/hooks/use-copy"
import { api, ApiError } from "@/lib/api-client"
import type { ApiKey } from "@/lib/types"

const scopes = [
  "tickets:read",
  "tickets:write",
  "messages:write",
  "contacts:read",
  "contacts:write",
  "kb:read",
  "kb:write",
  "analytics:read",
]

const mcpEndpoint = `${process.env.NEXT_PUBLIC_SOCKET_ORIGIN ?? "http://localhost:3101"}/mcp`

export default function ApiKeysPage() {
  const queryClient = useQueryClient()
  const keys = useQuery({ queryKey: ["apiKeys"], queryFn: api.apiKeys })
  const [name, setName] = useState("")
  const [selected, setSelected] = useState<string[]>(["tickets:read", "tickets:write"])
  const [created, setCreated] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const { copied, copy } = useCopy()

  const create = useMutation({
    mutationFn: () => api.createApiKey(name, selected),
    onSuccess: async (result) => {
      setCreated(result.key)
      setError(null)
      setName("")
      await queryClient.invalidateQueries({ queryKey: ["apiKeys"] })
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not create the key"),
  })

  const revoke = useMutation({
    mutationFn: (id: string) => api.revokeApiKey(id),
    onSuccess: async () => {
      setRevokeTarget(null)
      setRevokeError(null)
      await queryClient.invalidateQueries({ queryKey: ["apiKeys"] })
    },
    // Keep the dialog open with the server's message so the user can retry.
    onError: (err) => setRevokeError(err instanceof ApiError ? err.message : "Could not revoke the key"),
  })

  const items = keys.data ?? []

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="API keys & MCP"
          description="Scoped credentials for external systems and AI clients."
        />

        <div className="grid gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-5">
            <CardHeader>
              <CardTitle>Create a key</CardTitle>
              <CardDescription>Give each integration its own key with only the scopes it needs.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="key-name">Name</FieldLabel>
                  <Input
                    id="key-name"
                    placeholder="Key name, e.g. Zapier"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>
                <FieldSet>
                  <FieldLegend variant="label">Scopes</FieldLegend>
                  <FieldDescription>What this key is allowed to do.</FieldDescription>
                  <ToggleGroup
                    variant="outline"
                    spacing={1}
                    multiple
                    aria-label="Scopes"
                    className="flex-wrap"
                    value={selected}
                    onValueChange={(next) => setSelected([...next])}
                  >
                    {scopes.map((scope) => (
                      <ToggleGroupItem key={scope} value={scope} size="sm">
                        {scope}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </FieldSet>
              </FieldGroup>
            </CardContent>
            <CardFooter className="flex-wrap gap-3">
              <Button onClick={() => create.mutate()} disabled={!name || selected.length === 0 || create.isPending}>
                {create.isPending && <Spinner data-icon="inline-start" />}
                Create key
              </Button>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </CardFooter>

            {created && (
              <CardContent>
                <Alert>
                  <KeyRound />
                  <AlertTitle>Copy this key now — it won&apos;t be shown again.</AlertTitle>
                  <AlertDescription className="flex flex-col gap-2">
                    <code className="block rounded-md bg-muted p-3 break-all text-xs">{created}</code>
                    <span>
                      MCP endpoint: <code className="font-mono">{mcpEndpoint}</code>
                    </span>
                  </AlertDescription>
                  <AlertAction>
                    <Button variant="outline" size="sm" onClick={() => void copy(created)}>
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
              <CardTitle>API keys</CardTitle>
              <CardDescription>
                {keys.isLoading ? "Loading…" : `${items.length} ${items.length === 1 ? "key" : "keys"}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {keys.isLoading ? (
                <div className="flex flex-col gap-2">
                  {[0, 1, 2].map((index) => (
                    <Skeleton key={index} className="h-10" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <Empty className="py-10">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <KeyRound />
                    </EmptyMedia>
                    <EmptyTitle>No API keys yet</EmptyTitle>
                    <EmptyDescription>Create one to connect an integration or an AI client.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Scopes</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((key: ApiKey) => (
                      <TableRow key={key.id}>
                        <TableCell className="font-medium">
                          {key.name}
                          <span className="ml-2 font-mono text-xs text-muted-foreground">{key.prefix}…</span>
                        </TableCell>
                        <TableCell>
                          <span className="flex flex-wrap gap-1">
                            {key.scopes.map((scope) => (
                              <Badge key={scope} variant="secondary">
                                {scope}
                              </Badge>
                            ))}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(key.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setRevokeError(null)
                              setRevokeTarget(key)
                            }}
                          >
                            Revoke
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

      {/* Revoking is irreversible, so it always asks first. */}
      <ConfirmDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRevokeTarget(null)
            setRevokeError(null)
          }
        }}
        title={`Revoke “${revokeTarget?.name ?? "this key"}”?`}
        description={
          <>
            Anything using <code className="font-mono">{revokeTarget?.prefix}…</code> loses access immediately.
            This cannot be undone; create a new key if you need access again.
          </>
        }
        confirmLabel="Revoke key"
        variant="destructive"
        pending={revoke.isPending}
        error={revokeError}
        onConfirm={() => revokeTarget && revoke.mutate(revokeTarget.id)}
      />
    </div>
  )
}
