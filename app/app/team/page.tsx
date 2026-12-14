"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CircleAlert, Info } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api } from "@/lib/api-client"

export default function TeamPage() {
  const queryClient = useQueryClient()
  const members = useQuery({ queryKey: ["members"], queryFn: api.members })
  const [email, setEmail] = useState("")
  const [role, setRole] = useState("AGENT")
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null)
  const [pending, setPending] = useState(false)

  async function invite() {
    if (!email || pending) return
    setPending(true)
    setMessage(null)
    try {
      const result = await api.invite(email, role)
      setMessage({ tone: "success", text: `Invite link: /${String(result.inviteUrl)}` })
      setEmail("")
      await queryClient.invalidateQueries({ queryKey: ["members"] })
    } catch {
      setMessage({ tone: "error", text: "Could not send the invitation. Check the email address and your role." })
    } finally {
      setPending(false)
    }
  }

  const initials = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("")

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader title="Team" description="Invite teammates and manage their roles." />

        <Card>
          <CardHeader>
            <CardTitle>Invite a teammate</CardTitle>
            <CardDescription>Agents answer tickets. Admins manage the workspace and its integrations.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4 md:grid-cols-[minmax(0,1fr)_10rem]">
              <Field>
                <FieldLabel htmlFor="invite-email">Email address</FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="invite-email"
                    type="email"
                    placeholder="colleague@company.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton onClick={() => void invite()} disabled={!email || pending}>
                      Invite
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>
              <Field>
                <FieldLabel htmlFor="invite-role">Role</FieldLabel>
                <NativeSelect id="invite-role" value={role} onChange={(event) => setRole(event.target.value)}>
                  <NativeSelectOption value="AGENT">Agent</NativeSelectOption>
                  <NativeSelectOption value="ADMIN">Admin</NativeSelectOption>
                  <NativeSelectOption value="OWNER">Owner</NativeSelectOption>
                </NativeSelect>
              </Field>
            </FieldGroup>
          </CardContent>
          {message && (
            <CardFooter>
              <Alert variant={message.tone === "error" ? "destructive" : "default"}>
                {message.tone === "error" ? <CircleAlert /> : <Info />}
                <AlertDescription className="break-all">{message.text}</AlertDescription>
              </Alert>
            </CardFooter>
          )}
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardTitle>Members</CardTitle>
            <CardDescription>
              {members.isLoading ? "Loading…" : `${members.data?.length ?? 0} ${members.data?.length === 1 ? "person" : "people"}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {members.isLoading ? (
              <div className="flex flex-col gap-2">
                {[0, 1, 2].map((index) => (
                  <Skeleton key={index} className="h-10" />
                ))}
              </div>
            ) : (members.data ?? []).length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyTitle>No members yet</EmptyTitle>
                  <EmptyDescription>Invite a teammate to start sharing the inbox.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(members.data ?? []).map((member) => {
                    const user = member.user as { name: string; email: string; avatarUrl?: string | null }
                    const memberRole = String(member.role)
                    return (
                      <TableRow key={String(member.id)}>
                        <TableCell>
                          <span className="flex items-center gap-3 font-medium">
                            <Avatar className="size-7">
                              <AvatarFallback>{initials(user.name) || "?"}</AvatarFallback>
                            </Avatar>
                            {user.name}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{user.email}</TableCell>
                        <TableCell>
                          <Badge variant={memberRole === "OWNER" ? "secondary" : "outline"}>
                            {memberRole.charAt(0) + memberRole.slice(1).toLowerCase()}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
