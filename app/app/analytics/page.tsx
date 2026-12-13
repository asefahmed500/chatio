"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { api } from "@/lib/api-client"

function Card({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30)
  const data = useQuery({ queryKey: ["analytics", days], queryFn: () => api.analytics(days) })
  const o = data.data
  const volume = Object.entries(o?.volumeByDay ?? {}).map(([day, count]) => ({ day: day.slice(5), count }))

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Analytics</h1>
          <p className="text-sm text-muted-foreground">Operational metrics with consistent definitions.</p>
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-md border bg-white px-3 py-2 text-sm">
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>
      {!o ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="Open conversations" value={String(o.totals.open)} hint={`${o.totals.all} total`} />
            <Card label="Median first response" value={o.frtMedianMinutes === null ? "—" : `${Math.round(o.frtMedianMinutes)}m`} hint="Human reply, auto-acks excluded" />
            <Card label="Median resolution" value={o.resolutionMedianMinutes === null ? "—" : `${Math.round(o.resolutionMedianMinutes)}m`} />
            <Card label="CSAT" value={o.csat.score === null ? "—" : `${o.csat.score}%`} hint={`${o.csat.responses} responses`} />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border bg-white p-4">
              <h2 className="mb-4 text-sm font-medium">New conversations by day</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={volume}>
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#FF7A30" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <h2 className="mb-4 text-sm font-medium">Backlog aging</h2>
              <div className="space-y-3">
                {Object.entries(o.backlogAging).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{key.replace("d", "").replace("_", "–").replace("plus", "+")} days</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
                <div className="border-t pt-3 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Reopen rate</span><span className="font-medium">{o.reopenRate}%</span></div>
                  <div className="mt-2 flex justify-between"><span className="text-muted-foreground">p90 first response</span><span className="font-medium">{o.frtP90Minutes === null ? "—" : `${Math.round(o.frtP90Minutes)}m`}</span></div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
