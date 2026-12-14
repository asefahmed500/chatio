"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { Check } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { api } from "@/lib/api-client"

export default function GettingStartedPage() {
  const email = useQuery({ queryKey: ["tenantEmail"], queryFn: api.tenantEmail })
  const members = useQuery({ queryKey: ["members"], queryFn: api.members })
  const keys = useQuery({ queryKey: ["apiKeys"], queryFn: api.apiKeys })
  const hooks = useQuery({ queryKey: ["webhooks"], queryFn: api.webhooks })
  const articles = useQuery({ queryKey: ["articles"], queryFn: () => api.catalog("articles") })
  const tenant = useQuery({ queryKey: ["tenant"], queryFn: api.tenant })

  const steps = [
    {
      title: "Connect your support email",
      detail: "Customers email you; replies leave with proper threading.",
      done: Boolean(email.data?.address),
      href: "/app/settings/email",
    },
    {
      title: "Invite your team",
      detail: "Add agents and assign roles so tickets have owners.",
      done: (members.data?.length ?? 0) > 1,
      href: "/app/team",
    },
    {
      title: "Set working hours and assignment",
      detail: "Teach SLA clocks your calendar and auto-assign new tickets.",
      done: Boolean(tenant.data?.settings && (tenant.data.settings as Record<string, unknown>).assignment),
      href: "/app/settings",
    },
    {
      title: "Create an API key for integrations",
      detail: "Use REST or MCP to connect any external system or AI agent.",
      done: (keys.data?.length ?? 0) > 0,
      href: "/app/settings/api-keys",
    },
    {
      title: "Subscribe to outbound webhooks",
      detail: "Push ticket events into your own systems with signed requests.",
      done: (hooks.data?.length ?? 0) > 0,
      href: "/app/settings/webhooks",
    },
    {
      title: "Write your first help article",
      detail: "Save time with reusable answers customers can self-serve.",
      done: (articles.data?.length ?? 0) > 0,
      href: "/app/knowledge",
    },
  ]
  const completed = steps.filter((step) => step.done).length
  const percent = Math.round((completed / steps.length) * 100)

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Getting started"
          description={`Set up your ChatIO workspace. ${completed} of ${steps.length} steps complete.`}
        />

        <Progress value={percent} aria-label="Setup progress">
          <ProgressLabel>Setup progress</ProgressLabel>
          <ProgressValue>{() => `${percent}%`}</ProgressValue>
        </Progress>

        {/* Steps flow into 2 then 3 columns, so the whole checklist is visible at once. */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {steps.map((step, index) => (
            <Item key={step.href} variant="outline" render={<Link href={step.href} />} className="h-full">
              <ItemMedia variant="icon">{step.done ? <Check /> : index + 1}</ItemMedia>
              <ItemContent>
                <ItemTitle>{step.title}</ItemTitle>
                <ItemDescription>{step.detail}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Badge variant={step.done ? "secondary" : "outline"}>{step.done ? "Done" : "To do"}</Badge>
              </ItemActions>
            </Item>
          ))}
        </div>

        <Card size="sm">
          <CardHeader>
            <CardTitle>Connect an AI client</CardTitle>
            <CardDescription>After creating an API key, point any MCP client at the endpoint below.</CardDescription>
          </CardHeader>
          <CardContent>
            <code className="block rounded-md bg-muted p-3 text-xs">
              {process.env.NEXT_PUBLIC_SOCKET_ORIGIN ?? "http://localhost:3101"}/mcp
            </code>
          </CardContent>
          <CardFooter>
            <Button variant="link" render={<Link href="/app/settings/api-keys" />}>
              Explore integrations
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
