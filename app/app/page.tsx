"use client"

import Link from "next/link"
import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export default function AppIndexPage() {
  return (
    <div className="bg-section relative flex h-full items-center justify-center p-6">
      <Link
        href="/app"
        className="text-muted-foreground hover:text-foreground absolute left-4 top-4 flex items-center gap-1.5 text-sm transition-colors md:hidden"
      >
        <ArrowLeftIcon className="size-4" />
        Back
      </Link>
      <Empty className="max-w-sm">
        <EmptyMedia variant="icon">
          <MessageCircleIcon />
        </EmptyMedia>
        <EmptyTitle>Pick a conversation</EmptyTitle>
        <EmptyDescription>
          Choose a thread on the left, or start a new chat — messages appear here
          in real time.
        </EmptyDescription>
        <EmptyContent>
          <Button nativeButton={false} render={<Link href="/app/new" />}>Start a chat</Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
