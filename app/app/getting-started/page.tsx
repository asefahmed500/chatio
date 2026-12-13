"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { Check, Circle, ArrowRight } from "lucide-react"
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
  const completed = steps.filter((s) => s.done).length

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mb-5">
        <h1 className="text-xl font-semibold">Getting started</h1>
        <p className="text-sm text-muted-foreground">
          Set up your ChatIO workspace. {completed} of {steps.length} steps complete.
        </p>
        <div className="mt-3 h-2 w-full max-w-xl overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF7A30] to-[#E4572E] transition-all"
            style={{ width: `${(completed / steps.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="max-w-2xl space-y-3">
        {steps.map((step) => (
          <Link
            key={step.href}
            href={step.href}
            className="flex items-center gap-4 rounded-lg border bg-white p-4 transition-colors hover:bg-muted/40"
          >
            <span className={step.done ? "text-emerald-600" : "text-muted-foreground"}>
              {step.done ? <Check className="size-5" /> : <Circle className="size-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${step.done ? "text-muted-foreground line-through" : ""}`}>{step.title}</p>
              <p className="text-xs text-muted-foreground">{step.detail}</p>
            </div>
            <ArrowRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </div>

      <div className="mt-6 max-w-2xl rounded-lg border bg-white p-5">
        <h2 className="text-sm font-medium">Connect an AI client</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          After creating an API key, point any MCP client at the endpoint below.
        </p>
        <code className="mt-3 block rounded-md bg-muted p-3 text-xs">
          {process.env.NEXT_PUBLIC_SOCKET_ORIGIN ?? "http://localhost:3101"}/mcp
        </code>
        <Link href="/app/settings/api-keys" className="mt-3 inline-block text-xs font-medium text-orange-600 hover:underline">
          Create an API key →
        </Link>
      </div>
    </div>
  )
}
