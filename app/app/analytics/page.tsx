"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Bar, BarChart, XAxis, YAxis } from "recharts"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { api, ApiError } from "@/lib/api-client"
import type { AnalyticsOverview } from "@/lib/types"

const ranges = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
]

const chartConfig = {
  count: { label: "Conversations", color: "var(--chart-1)" },
} satisfies ChartConfig

const agingLabels: Record<string, string> = {
  d0_2: "0–2 days",
  d3_7: "3–7 days",
  d8_30: "8–30 days",
  d30plus: "30+ days",
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
        {hint && <CardDescription>{hint}</CardDescription>}
      </CardHeader>
    </Card>
  )
}

function Metrics({ data }: { data: AnalyticsOverview }) {
  const backlog = Object.values(data.backlogAging)
  const maxBacklog = Math.max(1, ...backlog)
  const channels = Object.entries(data.byChannel)

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Open conversations" value={String(data.totals.open)} hint={`${data.totals.all} total`} />
        <Metric
          label="Median first response"
          value={data.frtMedianMinutes === null ? "—" : `${Math.round(data.frtMedianMinutes)}m`}
          hint="Human reply, auto-acks excluded"
        />
        <Metric
          label="Median resolution"
          value={data.resolutionMedianMinutes === null ? "—" : `${Math.round(data.resolutionMedianMinutes)}m`}
        />
        <Metric
          label="CSAT"
          value={data.csat.score === null ? "—" : `${data.csat.score}%`}
          hint={`${data.csat.responses} responses`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle>New conversations by day</CardTitle>
            <CardDescription>Ticket volume in the selected range.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <BarChart
                accessibilityLayer
                data={Object.entries(data.volumeByDay).map(([day, count]) => ({ day: day.slice(5), count }))}
              >
                <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill="var(--color-count)" radius={2} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Backlog aging</CardTitle>
            <CardDescription>How long open tickets have been waiting.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {Object.entries(data.backlogAging).map(([key, value]) => (
              <div key={key} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{agingLabels[key] ?? key}</span>
                  <span className="font-medium tabular-nums">{value}</span>
                </div>
                <Progress value={(Number(value) / maxBacklog) * 100} aria-label={agingLabels[key] ?? key} />
              </div>
            ))}
            <div className="flex items-center justify-between border-t pt-4 text-sm">
              <span className="text-muted-foreground">Reopen rate</span>
              <span className="font-medium tabular-nums">{data.reopenRate}%</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">p90 first response</span>
              <span className="font-medium tabular-nums">
                {data.frtP90Minutes === null ? "—" : `${Math.round(data.frtP90Minutes)}m`}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {channels.length > 0 && (
        <Card size="sm">
          <CardHeader>
            <CardTitle>By channel</CardTitle>
            <CardDescription>Where conversations come from.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {channels.map(([channel, count]) => (
                <Badge key={channel} variant="outline">
                  {channel.toLowerCase()} · {count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30)
  const data = useQuery({ queryKey: ["analytics", days], queryFn: () => api.analytics(days) })

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Analytics"
          description="Operational metrics with consistent definitions."
          actions={
            <Select
              items={ranges}
              value={String(days)}
              onValueChange={(value) => value && setDays(Number(value))}
            >
              <SelectTrigger aria-label="Date range" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {ranges.map((range) => (
                    <SelectItem key={range.value} value={range.value}>
                      {range.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          }
        />

        {data.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-28" />
            ))}
          </div>
        ) : data.isError || !data.data ? (
          <Alert variant="destructive">
            <AlertDescription>
              {data.error instanceof ApiError ? data.error.message : "Could not load the analytics."}
            </AlertDescription>
          </Alert>
        ) : (
          <Metrics data={data.data} />
        )}
      </div>
    </div>
  )
}
