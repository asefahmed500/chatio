"use client"

import { useEffect, useState } from "react"

/**
 * True on Apple devices, where the Command key stands in for Ctrl.
 * Starts as `false` so the first client render matches the server markup.
 */
export function useIsMac() {
  const [isMac, setIsMac] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the platform is only known in the browser
    setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent))
  }, [])

  return isMac
}

/** Label for the Command/Ctrl + K shortcut, e.g. "⌘K" or "Ctrl K". */
export function commandKeyLabel(isMac: boolean) {
  return isMac ? "⌘K" : "Ctrl K"
}
