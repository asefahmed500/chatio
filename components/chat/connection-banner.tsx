"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { WifiOffIcon } from "lucide-react"

import { useChat } from "@/stores/chat"

export function ConnectionBanner() {
  const connection = useChat((s) => s.connection)

  if (connection !== "offline") return null

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-50 flex justify-center p-2">
      <Alert className="pointer-events-auto w-full max-w-sm py-3">
        <WifiOffIcon />
        <AlertTitle>Reconnecting…</AlertTitle>
        <AlertDescription>
          You&apos;re offline — messages will sync when the connection returns.
        </AlertDescription>
      </Alert>
    </div>
  )
}
