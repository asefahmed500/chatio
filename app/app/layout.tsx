import type { Metadata } from "next"
import { AppShell } from "@/components/app-shell"

export const metadata: Metadata = {
  title: "Inbox — ChatIO",
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>
}
