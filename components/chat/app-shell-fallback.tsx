import { LogoMark } from "@/components/logo"

export function AppShellFallback() {
  return (
    <div className="bg-section flex h-svh items-center justify-center">
      <div className="text-muted-foreground flex items-center gap-2.5 text-sm">
        <LogoMark size={22} className="animate-pulse" />
        Connecting to ChatIO…
      </div>
    </div>
  )
}
