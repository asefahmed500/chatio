"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * Copies text to the clipboard and reports success for a short time, so a
 * button can confirm with "Copied". Returns false when the clipboard is
 * unavailable (for example on an insecure origin).
 */
export function useCopy(timeout = 2000) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), timeout)
    return () => window.clearTimeout(timer)
  }, [copied, timeout])

  const copy = useCallback(async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      return true
    } catch {
      return false
    }
  }, [])

  return { copied, copy }
}
