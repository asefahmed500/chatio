"use client"

import { useEffect, useState } from "react"

/**
 * True for a short time after an action succeeds, so a button can confirm the
 * result ("Saved") and then return to its normal label.
 *
 * `key` must change on every attempt (for React Query pass `mutation.submittedAt`),
 * otherwise a second successful run would not re-trigger the feedback.
 */
export function useActionDone(isDone: boolean, key: number, duration = 2000) {
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!isDone || !key) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a transient timer-driven flag
    setDone(true)
    const timer = window.setTimeout(() => setDone(false), duration)
    return () => window.clearTimeout(timer)
  }, [isDone, key, duration])

  return done
}
