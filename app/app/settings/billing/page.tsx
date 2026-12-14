"use client"

import { useQuery } from "@tanstack/react-query"
import { Inbox, KeyRound, TriangleAlert, Users } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api-client"

const included = [
  { icon: Users, title: "Unlimited agents", detail: "Invite your whole team and assign roles." },
  { icon: Inbox, title: "Unlimited tickets", detail: "Every channel — email, portal, API and MCP." },
  { icon: KeyRound, title: "MCP access", detail: "Connect any external system or AI client." },
]

export default function BillingPage() {
  const billing = useQuery({ queryKey: ["billing"], queryFn: api.billing })

  function open(url: string | null) {
    if (url) window.location.href = url
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader title="Billing" description="Manage your workspace plan and payment details." />

        <div className="grid gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-7">
            <CardHeader>
              <CardTitle>Current plan</CardTitle>
              <CardDescription>You can change or cancel your plan at any time.</CardDescription>
              <CardAction>
                {billing.isLoading ? <Skeleton className="h-5 w-16" /> : <Badge variant="secondary">{billing.data?.plan ?? "—"}</Badge>}
              </CardAction>
            </CardHeader>
            <CardContent>
              {!billing.isLoading && !billing.data?.configured && (
                <Alert>
                  <TriangleAlert />
                  <AlertTitle>Stripe is not configured on this server.</AlertTitle>
                  <AlertDescription>
                    Set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and STRIPE_PRICE_ID to enable checkout.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
            <CardFooter className="justify-end gap-2">
              <Button onClick={() => api.checkout().then((response) => open(response.url))}>
                Upgrade / subscribe
              </Button>
              <Button
                variant="outline"
                disabled={!billing.data?.stripeCustomerId}
                onClick={() => api.billingPortal().then((response) => open(response.url))}
              >
                Manage payment details
              </Button>
            </CardFooter>
          </Card>

          <Card className="xl:col-span-5">
            <CardHeader>
              <CardTitle>Included with every workspace</CardTitle>
              <CardDescription>No per-seat charges and no ticket limits.</CardDescription>
            </CardHeader>
            <CardContent>
              <ItemGroup>
                {included.map(({ icon: Icon, title, detail }) => (
                  <Item key={title} variant="muted" size="sm">
                    <ItemMedia variant="icon">
                      <Icon />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{title}</ItemTitle>
                      <ItemDescription>{detail}</ItemDescription>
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
