"use client"

import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { api } from "@/lib/api-client"

export default function BillingPage() {
  const billing = useQuery({ queryKey: ["billing"], queryFn: api.billing })

  function open(url: string | null) {
    if (url) window.location.href = url
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <h1 className="text-xl font-semibold">Billing</h1>
      <p className="text-sm text-muted-foreground">Manage your workspace plan and payment details.</p>
      <div className="mt-5 max-w-xl space-y-4 rounded-lg border bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Current plan</p>
            <p className="text-xs text-muted-foreground">Included with every workspace: unlimited agents, tickets and MCP access.</p>
          </div>
          <Badge variant="secondary" className="uppercase">{billing.data?.plan ?? "—"}</Badge>
        </div>
        {!billing.data?.configured && (
          <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">
            Stripe is not configured on this server. Set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and
            STRIPE_PRICE_ID to enable checkout.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => api.checkout().then((r) => open(r.url))}>Upgrade / subscribe</Button>
          <Button
            variant="outline"
            disabled={!billing.data?.stripeCustomerId}
            onClick={() => api.billingPortal().then((r) => open(r.url))}
          >
            Manage payment details
          </Button>
        </div>
      </div>
    </div>
  )
}
