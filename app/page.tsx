"use client"

import * as React from "react"
import Link from "next/link"
import { motion, useInView } from "motion/react"
import {
  ArrowDownIcon,
  BellIcon,
  CheckCheckIcon,
  CompassIcon,
  InboxIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PhoneIcon,
  SearchIcon,
  SendIcon,
  SettingsIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react"

import { Logo, LogoMark } from "@/components/logo"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Marker, MarkerContent } from "@/components/ui/marker"
import { Message, MessageContent } from "@/components/ui/message"
import { Separator } from "@/components/ui/separator"

const easeOutExpo = [0.23, 1, 0.32, 1] as const

const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.5, ease: easeOutExpo },
}

export default function LandingPage() {
  return (
    <div className="bg-background text-foreground overflow-x-clip">
      <PillNav />
      <main>
        <Hero />
        <DashboardShowcase />
        <Features />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}

/* ---------------------------------- Nav ---------------------------------- */

function PillNav() {
  return (
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <nav className="bg-background/80 border-hairline flex items-center gap-1.5 rounded-full border py-1.5 pr-1.5 pl-4 shadow-[0_8px_30px_-6px_rgba(26,26,30,0.12)] backdrop-blur-md">
        <Link href="/" aria-label="ChatIO home" className="mr-2">
          <Logo size={26} />
        </Link>
        <div className="hidden items-center gap-1 text-sm sm:flex">
          <NavLink href="#demo">Demo</NavLink>
          <NavLink href="#features">Features</NavLink>
        </div>
        <Button
          className="btn-brand rounded-full"
          size="sm"
          nativeButton={false}
          render={<Link href="/login" />}
        >
          Login
        </Button>
      </nav>
    </header>
  )
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="text-muted-foreground hover:bg-secondary hover:text-foreground rounded-full px-3.5 py-1.5 transition-colors"
    >
      {children}
    </a>
  )
}

/* ---------------------------------- Hero ---------------------------------- */

function Hero() {
  return (
    <section className="bg-section relative isolate min-h-[100svh] overflow-hidden">
      {/* ambient gradient wash */}
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--brand-from)_0%,transparent_70%)] opacity-[0.08]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-background" />

      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col items-center justify-center px-6 pt-28 pb-20">
        {/* center content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: easeOutExpo }}
          className="relative z-10 flex max-w-2xl flex-col items-center text-center"
        >
          <Badge variant="secondary" className="mb-5 gap-1.5 px-2.5 py-1">
            <ZapIcon className="size-3 text-primary" />
            Real-time over Socket.io — no refresh, ever
          </Badge>
          <h1 className="text-4xl leading-[1.05] font-semibold tracking-[-0.02em] sm:text-6xl">
            Conversations that keep up{" "}
            <span className="text-brand-gradient">with you</span>
          </h1>
          <p className="text-muted-foreground mt-5 max-w-lg text-base leading-relaxed sm:text-lg">
            ChatIO delivers messages instantly, guards your scroll position, and
            makes groups feel effortless. Log in with a phone number — you&apos;re
            talking in seconds.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              className="btn-brand rounded-full"
              size="lg"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Try it live
              <SendIcon data-icon="inline-end" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="rounded-full"
              nativeButton={false}
              render={<a href="#demo" />}
            >
              See it in motion
            </Button>
          </div>
          <p className="text-muted-foreground mt-5 flex items-center gap-1.5 text-xs">
            <CheckCheckIcon className="size-3.5" />
            No signup flow — your number is your account
          </p>
        </motion.div>

        {/* floating tilted UI cards (desktop) */}
        <FloatCard
          className="absolute top-[16%] left-[2%] hidden w-72 lg:block"
          rotate={-7}
          delay={0.35}
          duration={7}
        >
          <MiniConversationList />
        </FloatCard>
        <FloatCard
          className="absolute top-[14%] right-[2%] hidden w-80 lg:block"
          rotate={6}
          delay={0.5}
          duration={8}
        >
          <MiniThread />
        </FloatCard>
        <FloatCard
          className="absolute bottom-[12%] left-[9%] hidden w-56 lg:block"
          rotate={4}
          delay={0.65}
          duration={6}
        >
          <div className="bg-card border-hairline flex items-center gap-2.5 rounded-xl border px-3.5 py-3 shadow-lg">
            <span className="bg-brand-gradient flex size-8 items-center justify-center rounded-full text-white">
              <ZapIcon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium">delivered in 42ms</p>
              <p className="text-muted-foreground text-[11px]">socket ack confirmed</p>
            </div>
          </div>
        </FloatCard>
        <FloatCard
          className="absolute right-[12%] bottom-[14%] hidden w-52 lg:block"
          rotate={-5}
          delay={0.8}
          duration={7.5}
        >
          <div className="bg-card border-hairline flex items-center gap-2.5 rounded-xl border px-3.5 py-3 shadow-lg">
            <span className="relative flex size-2.5">
              <span className="bg-primary absolute inline-flex size-full animate-ping rounded-full opacity-30" />
              <span className="bg-primary relative inline-flex size-2.5 rounded-full" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium">Maya is online</p>
              <p className="text-muted-foreground text-[11px]">typing…</p>
            </div>
          </div>
        </FloatCard>

        {/* single stacked card on mobile/tablet */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3, ease: easeOutExpo }}
          className="relative z-10 mt-12 w-full max-w-sm lg:hidden"
        >
          <div className="[transform:rotate(1.5deg)]">
            <MiniThread />
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function FloatCard({
  className,
  rotate,
  delay,
  duration,
  children,
}: {
  className?: string
  rotate: number
  delay: number
  duration: number
  children: React.ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotate }}
      animate={{ opacity: 1, y: [0, -10, 0], rotate }}
      transition={{
        opacity: { duration: 0.7, delay },
        y: { repeat: Infinity, duration, ease: "easeInOut", delay },
        rotate: { duration: 0.7, delay },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function MiniConversationList() {
  const rows = [
    { initials: "MR", name: "Maya Reyes", preview: "Signups doubled 📈", unread: 2, active: false },
    { initials: "PT", name: "Product Team", preview: "Priya: shipped the fix", unread: 0, active: true },
    { initials: "JD", name: "Jamal D.", preview: "call in 5?", unread: 0, active: false },
  ]
  return (
    <div className="bg-card border-hairline overflow-hidden rounded-2xl border shadow-[0_24px_50px_-20px_rgba(26,26,30,0.28)]">
      <div className="border-hairline flex items-center gap-2 border-b px-3.5 py-3">
        <LogoMark size={18} />
        <span className="text-xs font-semibold tracking-[-0.01em]">ChatIO</span>
        <SearchIcon className="text-muted-foreground ml-auto size-3.5" />
      </div>
      <ul className="bg-section flex flex-col gap-0.5 p-2">
        {rows.map((row) => (
          <li
            key={row.name}
            className={`flex items-center gap-2.5 rounded-xl px-2 py-2 ${row.active ? "bg-accent" : ""}`}
          >
            <Avatar className="size-8">
              <AvatarFallback
                className={
                  row.active
                    ? "bg-brand-gradient text-[10px] text-white"
                    : "bg-background text-[10px]"
                }
              >
                {row.initials}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium">{row.name}</span>
              <span className="text-muted-foreground block truncate text-[11px]">
                {row.preview}
              </span>
            </span>
            {row.unread > 0 && (
              <Badge className="h-4.5 min-w-4.5 rounded-full px-1 text-[10px]">
                {row.unread}
              </Badge>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function MiniThread() {
  return (
    <div className="bg-card border-hairline overflow-hidden rounded-2xl border shadow-[0_24px_50px_-20px_rgba(26,26,30,0.28)]">
      <div className="border-hairline flex items-center gap-2.5 border-b px-4 py-3">
        <Avatar className="size-8">
          <AvatarFallback className="bg-secondary text-xs">MR</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">Maya Reyes</p>
          <p className="text-primary text-[11px]">online</p>
        </div>
        <PhoneIcon className="text-muted-foreground size-3.5" />
      </div>
      <div className="bg-section flex min-h-[190px] flex-col justify-end gap-1 p-3.5">
        <Marker variant="separator" className="mb-1.5">
          <MarkerContent>Today</MarkerContent>
        </Marker>
        <Message align="start">
          <MessageContent>
            <Bubble variant="secondary" align="start">
              <BubbleContent>Did you see the launch numbers?</BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <Bubble variant="default" align="end">
              <BubbleContent>Checking now 🔍</BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
        <Message align="start">
          <MessageContent>
            <Bubble variant="secondary" align="start">
              <BubbleContent>Signups doubled overnight 📈</BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
      </div>
    </div>
  )
}

/* ---------------------------- Dashboard showcase --------------------------- */

const DASHBOARD_SCRIPT: Array<{ from: "them" | "me"; text: string }> = [
  { from: "them", text: "Sprint review in 10 — everyone ready?" },
  { from: "me", text: "Slides are done, running through them now" },
  { from: "them", text: "Perfect. I'll grab the recording link" },
  { from: "me", text: "Added the new dashboard shots to deck 4" },
  { from: "them", text: "Looks sharp — ship it 🚀" },
]

function DashboardShowcase() {
  const sectionRef = React.useRef<HTMLElement>(null)
  const inView = useInView(sectionRef, { once: true, margin: "-200px" })

  return (
    <section id="demo" ref={sectionRef} className="bg-background relative">
      <div className="mx-auto w-full max-w-6xl px-6 py-24">
        <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary" className="gap-1.5 px-2.5 py-1">
            <InboxIcon className="size-3" />
            The real product, in motion
          </Badge>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
            A workspace built for conversation
          </h2>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            Threads on the left, the conversation front and center, groups one
            click away. This is the actual ChatIO interface — animated live
            below.
          </p>
        </motion.div>

        <motion.div
          {...reveal}
          transition={{ ...reveal.transition, delay: 0.12 }}
          className="relative mx-auto mt-14 max-w-5xl"
        >
          <DashboardFrame>{inView ? <DashboardChat /> : null}</DashboardFrame>
        </motion.div>
      </div>
    </section>
  )
}

function DashboardFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-hairline bg-card relative grid overflow-hidden rounded-2xl border shadow-[0_32px_80px_-32px_rgba(26,26,30,0.35)] sm:grid-cols-[220px_1fr]">
      {/* sidebar */}
      <aside className="bg-section border-hairline hidden flex-col border-r p-3 sm:flex">
        <div className="flex items-center px-1.5 py-2">
          <Logo size={24} />
        </div>
        <Separator className="my-2" />
        <nav className="flex flex-col gap-0.5">
          {[
            { icon: MessageSquareTextIcon, label: "Chats", active: true, badge: "3" },
            { icon: UsersIcon, label: "Groups", active: false },
            { icon: CompassIcon, label: "Discover", active: false },
            { icon: BellIcon, label: "Activity", active: false, dot: true },
            { icon: SettingsIcon, label: "Settings", active: false },
          ].map((item) => (
            <span
              key={item.label}
              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] ${
                item.active ? "bg-accent text-accent-foreground font-medium" : "text-muted-foreground"
              }`}
            >
              <item.icon className="size-4" />
              {item.label}
              {item.badge && (
                <Badge className="ml-auto h-4.5 min-w-4.5 rounded-full px-1 text-[10px]">
                  {item.badge}
                </Badge>
              )}
              {item.dot && (
                <span className="bg-primary ml-auto size-1.5 rounded-full" />
              )}
            </span>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 rounded-xl px-2.5 py-2">
          <Avatar className="size-8">
            <AvatarFallback className="bg-brand-gradient text-[10px] text-white">TA</AvatarFallback>
          </Avatar>
          <span className="min-w-0">
            <span className="block truncate text-xs font-medium">Test Alice</span>
            <span className="text-muted-foreground block truncate text-[11px] tabular-nums">
              +1 555 999 0101
            </span>
          </span>
        </div>
      </aside>

      {/* main panel */}
      <div className="bg-background flex min-h-[480px] flex-col">
        <div className="border-hairline flex items-center gap-2.5 border-b px-4 py-3">
          <Avatar className="size-8 sm:hidden">
            <AvatarFallback className="bg-secondary text-xs">PT</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">Product Team</p>
            <p className="text-muted-foreground text-[11px]">5 members · 2 admins · live</p>
          </div>
          <Badge variant="secondary" className="gap-1 text-[10px]">
            <span className="bg-primary size-1.5 animate-pulse rounded-full" />
            socket connected
          </Badge>
        </div>
        {children}
      </div>
    </div>
  )
}

function DashboardChat() {
  const [shown, setShown] = React.useState(0)
  const [typing, setTyping] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>

    const step = (index: number) => {
      if (cancelled) return
      if (index >= DASHBOARD_SCRIPT.length) {
        timer = setTimeout(() => {
          if (cancelled) return
          setShown(0)
          step(0)
        }, 4500)
        return
      }
      setTyping(true)
      timer = setTimeout(() => {
        if (cancelled) return
        setTyping(false)
        setShown(index + 1)
        timer = setTimeout(() => step(index + 1), 950)
      }, 1050)
    }

    step(0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  return (
    <div className="bg-section relative flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-[380px] flex-col justify-end gap-1 p-5">
        <Marker variant="separator" className="mb-2">
          <MarkerContent>Today</MarkerContent>
        </Marker>
        {DASHBOARD_SCRIPT.slice(0, shown).map((line, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 480, damping: 32 }}
          >
            <Message align={line.from === "me" ? "end" : "start"} className="mt-1">
              {line.from === "them" && (
                <Avatar className="size-8">
                  <AvatarFallback className="bg-secondary text-[10px]">MR</AvatarFallback>
                </Avatar>
              )}
              <MessageContent>
                <Bubble
                  variant={line.from === "me" ? "default" : "secondary"}
                  align={line.from === "me" ? "end" : "start"}
                >
                  <BubbleContent>{line.text}</BubbleContent>
                </Bubble>
              </MessageContent>
            </Message>
          </motion.div>
        ))}
        {typing && (
          <Message align="start" className="mt-1">
            <Avatar className="size-8">
              <AvatarFallback className="bg-secondary text-[10px]">MR</AvatarFallback>
            </Avatar>
            <MessageContent>
              <Bubble variant="secondary" align="start">
                <BubbleContent>
                  <span className="flex gap-1 py-0.5" aria-label="typing">
                    <span className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full [animation-delay:0ms]" />
                    <span className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full [animation-delay:150ms]" />
                    <span className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full [animation-delay:300ms]" />
                  </span>
                </BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
        )}
      </div>
      {/* composer mock */}
      <div className="border-hairline flex items-center gap-2 border-t px-4 py-3">
        <div className="bg-secondary flex h-10 flex-1 items-center rounded-xl px-3.5 text-sm">
          <span className="text-muted-foreground">Message the group — type / for actions</span>
        </div>
        <span className="btn-brand flex size-9 items-center justify-center rounded-lg text-white">
          <SendIcon className="size-4" />
        </span>
      </div>
      {/* new-messages pill */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 3.2, type: "spring", stiffness: 380, damping: 30 }}
        className="absolute inset-x-0 bottom-[70px] flex justify-center"
      >
        <span className="bg-background border-hairline flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg">
          <ArrowDownIcon className="size-3.5 text-primary" />
          {shown > 0 ? `${shown} new ${shown === 1 ? "message" : "messages"}` : "1 new message"}
        </span>
      </motion.div>
    </div>
  )
}

/* -------------------------------- Features -------------------------------- */

const FEATURES = [
  {
    icon: ZapIcon,
    title: "Instant, socket-first",
    body: "Messages ride a live Socket.io connection with an optimistic bubble the instant you hit Enter — REST is only the fallback.",
  },
  {
    icon: UsersIcon,
    title: "Groups that behave",
    body: "Create groups, add or remove members, promote admins, rename on the fly — everyone's UI updates the moment it happens.",
  },
  {
    icon: ArrowDownIcon,
    title: "Scroll with respect",
    body: "New messages auto-scroll only when you're at the bottom. Reading history? A quiet pill counts what's new — never a yank.",
  },
]

function Features() {
  return (
    <section id="features" className="bg-section border-hairline border-t">
      <div className="mx-auto w-full max-w-6xl px-6 py-24">
        <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
            Built for the way people actually chat
          </h2>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            Every detail earns its place — no polling, no jank, no fighting the
            scrollbar.
          </p>
        </motion.div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <motion.div
              key={feature.title}
              {...reveal}
              transition={{ ...reveal.transition, delay: index * 0.08 }}
            >
              <Card className="h-full">
                <CardHeader>
                  <span className="bg-accent text-accent-foreground mb-3 flex size-10 items-center justify-center rounded-xl">
                    <feature.icon className="size-5" />
                  </span>
                  <CardTitle className="text-lg tracking-[-0.01em]">
                    {feature.title}
                  </CardTitle>
                  <CardDescription className="leading-relaxed">
                    {feature.body}
                  </CardDescription>
                </CardHeader>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------- Final CTA -------------------------------- */

function FinalCta() {
  return (
    <section className="bg-background">
      <div className="mx-auto w-full max-w-6xl px-6 py-24">
        <motion.div
          {...reveal}
          className="bg-brand-gradient relative overflow-hidden rounded-3xl px-8 py-16 text-center text-white"
        >
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[480px] -translate-x-1/2 rounded-full bg-white/20 blur-3xl" />
          <h2 className="relative text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
            Your next conversation starts in 10 seconds
          </h2>
          <p className="relative mx-auto mt-4 max-w-md text-white/85 leading-relaxed">
            Enter a phone number and a name. That&apos;s the whole onboarding.
          </p>
          <div className="relative mt-8 flex justify-center">
            <Button
              size="lg"
              variant="secondary"
              className="rounded-full bg-white text-foreground hover:bg-white/90"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Open ChatIO
              <SendIcon data-icon="inline-end" />
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

/* --------------------------------- Footer --------------------------------- */

function Footer() {
  return (
    <footer className="bg-section border-hairline relative overflow-hidden border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-6 pt-16 pb-10">
        {/* huge wordmark centerpiece */}
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.7, ease: easeOutExpo }}
          className="text-brand-gradient pointer-events-none w-full text-center text-[clamp(4.5rem,18vw,13rem)] leading-[0.85] font-semibold tracking-[-0.04em] select-none"
          aria-label="ChatIO"
        >
          ChatIO
        </motion.h2>

        <div className="mt-10 flex w-full flex-col items-center justify-between gap-6 sm:flex-row">
          <Logo size={24} />
          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
            <FooterLink href="#demo">Demo</FooterLink>
            <FooterLink href="#features">Features</FooterLink>
            <FooterLink href="/login">Open app</FooterLink>
            <FooterLink href="/app">Go to chats</FooterLink>
          </nav>
        </div>

        <Separator className="my-6" />

        <div className="text-muted-foreground flex w-full flex-col items-center justify-between gap-3 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} ChatIO. Built for real-time conversation.</p>
          <p className="flex items-center gap-1.5">
            <MessageCircleIcon className="size-3.5" />
            Next.js · Socket.io · a lot of care about scroll positions
          </p>
        </div>
      </div>
    </footer>
  )
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  const className =
    "text-muted-foreground hover:text-foreground transition-colors"
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    )
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  )
}
