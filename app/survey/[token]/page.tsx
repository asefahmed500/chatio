"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { API_BASE } from "@/lib/api-client"

export default function SurveyPage() {
  const { token } = useParams<{ token: string }>()
  const [info, setInfo] = useState<{ subject: string; company: string; contact: string } | null>(null)
  const [rating, setRating] = useState<number | null>(null)
  const [comment, setComment] = useState("")
  const [state, setState] = useState<"loading" | "ready" | "done" | "error">("loading")

  useEffect(() => {
    fetch(`${API_BASE}/csat/${token}`)
      .then((r) => r.json())
      .then((data) => {
        setInfo(data)
        setState(data.alreadyAnswered ? "done" : "ready")
      })
      .catch(() => setState("error"))
  }, [token])

  async function submit() {
    if (!rating) return
    const response = await fetch(`${API_BASE}/csat/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, comment: comment || undefined }),
    })
    setState(response.ok ? "done" : "error")
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>How did we do?</CardTitle>
          <CardDescription>
            {info ? `${info.company} · ${info.subject}` : "Loading your feedback form…"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {state === "loading" && <p className="text-sm text-muted-foreground">Loading…</p>}
          {state === "error" && <p className="text-sm text-red-600">This survey link is invalid or was already answered.</p>}
          {state === "done" && <p className="text-sm text-emerald-700">Thank you — your feedback has been recorded.</p>}
          {state === "ready" && (
            <div className="space-y-5">
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    onClick={() => setRating(n)}
                    className={`size-11 rounded-lg border text-sm font-medium transition-colors ${
                      rating === n ? "border-orange-500 bg-orange-500 text-white" : "bg-white hover:bg-muted"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Anything else you'd like us to know? (optional)"
                className="w-full rounded-md border bg-white p-3 text-sm"
                rows={3}
              />
              <Button className="w-full" disabled={!rating} onClick={submit}>Submit feedback</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
