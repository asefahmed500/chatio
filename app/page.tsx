"use client"

import * as React from "react"
import Link from "next/link"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  ChevronRight,
  CircleDot,
  Clock3,
  Inbox,
  KeyRound,
  LockKeyhole,
  MessageSquare,
  Plug,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Users,
  Webhook,
  Zap,
} from "lucide-react"

import { LogoMark } from "@/components/logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const EASE = [0.22, 1, 0.36, 1] as const

function useReveal() {
  const reduced = useReducedMotion()
  return {
    initial: reduced ? { opacity: 1 } : { opacity: 0, y: 22 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-70px" },
    transition: { duration: reduced ? 0 : 0.55, ease: EASE },
  }
}

export default function LandingPage() {
  return (
    <div className="bg-background text-foreground overflow-x-clip">
      <PillNav />
      <main>
        <Hero />
        <ProductDemo />
        <Features />
        <Integrations />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}

/* ------------------------------------------------------------------ nav */

function PillNav() {
  const [scrolled, setScrolled] = React.useState(false)
  const [active, setActive] = React.useState("#top")

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  React.useEffect(() => {
    const ids = ["top", "demo", "features", "integrations"]
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (visible) setActive(`#${visible.target.id}`)
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.2, 0.6] }
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  return (
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <motion.nav
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className={`flex items-center gap-1 rounded-full border py-1.5 pr-1.5 pl-3 backdrop-blur-xl transition-shadow duration-300 ${
          scrolled
            ? "border-hairline bg-background/90 shadow-[0_12px_40px_-12px_rgba(26,26,30,0.18)]"
            : "border-transparent bg-background/60"
        }`}
      >
        <Link href="#top" className="mr-1 flex items-center gap-2 pl-1 text-sm font-semibold tracking-tight">
          <LogoMark size={24} />
          <span>ChatIO</span>
        </Link>
        <span className="mx-1 hidden h-4 w-px bg-border sm:block" />
        <div className="hidden items-center gap-0.5 text-[13px] sm:flex">
          <NavPill href="#demo" label="Demo" active={active === "#demo"} />
          <NavPill href="#features" label="Features" active={active === "#features"} />
          <NavPill href="#integrations" label="Integrations" active={active === "#integrations"} />
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="ml-1 hidden rounded-full text-[13px] sm:inline-flex"
          nativeButton={false}
          render={<Link href="/login" />}
        >
          Sign in
        </Button>
        <Button
          className="btn-brand rounded-full px-4 text-[13px]"
          size="sm"
          nativeButton={false}
          render={<Link href="/register" />}
        >
          Get started
        </Button>
      </motion.nav>
    </header>
  )
}

function NavPill({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <a
      href={href}
      className={`relative rounded-full px-3.5 py-1.5 transition-colors ${
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {active && (
        <motion.span
          layoutId="nav-pill"
          className="bg-secondary absolute inset-0 rounded-full"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      <span className="relative z-10">{label}</span>
    </a>
  )
}

/* ----------------------------------------------------------------- hero */

function Hero() {
  const reveal = useReveal()
  const reduced = useReducedMotion()

  return (
    <section id="top" className="bg-section relative isolate overflow-hidden">
      {/* soft ambient light + fine grid */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--hairline)_1px,transparent_1px),linear-gradient(to_bottom,var(--hairline)_1px,transparent_1px)] bg-[size:64px_64px] opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[620px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--brand-from)_0%,transparent_70%)] opacity-[0.10]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-background" />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pt-36 pb-24 lg:grid-cols-[1.05fr_1fr] lg:pt-40 lg:pb-28">
        <motion.div {...reveal} className="max-w-[640px]">
          <Badge variant="secondary" className="mb-6 gap-2 rounded-full border-border/60 bg-white/70 px-3 py-1.5 backdrop-blur">
            <Sparkles className="size-3.5 text-primary" />
            One inbox for every customer conversation
          </Badge>

          <h1 className="text-[2.65rem] leading-[1.06] font-semibold tracking-[-0.035em] sm:text-[3.6rem] lg:text-[3.9rem]">
            Support that feels{" "}
            <span className="bg-gradient-to-r from-[var(--brand-from)] to-[var(--brand-to)] bg-clip-text text-transparent">
              human
            </span>
            .
          </h1>

          <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-muted-foreground">
            ChatIO brings email, web, chat and API requests into one calm, shared inbox. Assign owners,
            keep notes private, track every promise — and let any system or AI agent plug in through MCP.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button className="btn-brand h-11 rounded-full px-6" nativeButton={false} render={<Link href="/register" />}>
              Start for free <ArrowRight className="ml-1.5 size-4" />
            </Button>
            <Button variant="outline" className="h-11 rounded-full px-6" nativeButton={false} render={<a href="#demo" />}>
              <Play className="mr-1.5 size-3.5" /> See the demo
            </Button>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            {["No credit card", "Multi-tenant from day one", "MCP + REST API"].map((item) => (
              <span key={item} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> {item}
              </span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.75, delay: 0.12, ease: EASE }}
          className="relative mx-auto w-full max-w-[520px]"
        >
          <HeroPreview />
        </motion.div>
      </div>
    </section>
  )
}

function HeroPreview() {
  const reduced = useReducedMotion()
  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[36px] bg-gradient-to-br from-[var(--brand-from)]/15 to-transparent blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-hairline bg-white shadow-[0_30px_80px_-30px_rgba(26,26,30,0.28)]">
        <div className="flex h-11 items-center gap-2 border-b border-hairline px-4">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 text-[11px] text-muted-foreground">app.chatio.com/inbox</span>
        </div>
        <div className="grid grid-cols-[150px_1fr]">
          <div className="border-r border-hairline bg-[#fbfbfa] p-2.5">
            <div className="mb-2 flex items-center gap-1.5 rounded-md bg-white px-2 py-1.5 text-[10px] text-muted-foreground shadow-sm">
              <span className="size-2 rounded-full bg-border" /> Search tickets…
            </div>
            {[
              { name: "Avery Stone", subject: "Cannot sign in", tone: "bg-orange-100 text-orange-700" },
              { name: "Maya Patel", subject: "Invoice question", tone: "bg-amber-100 text-amber-700" },
              { name: "Jon Lee", subject: "Feature request", tone: "bg-sky-100 text-sky-700" },
            ].map((row, i) => (
              <motion.div
                key={row.name}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35 + i * 0.1, duration: 0.4 }}
                className={`mb-1.5 rounded-lg p-2 ${i === 0 ? "bg-white shadow-sm" : ""}`}
              >
                <p className="text-[11px] font-medium">{row.name}</p>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{row.subject}</p>
                <span className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-[9px] ${row.tone}`}>
                  {i === 0 ? "OPEN" : i === 1 ? "PENDING" : "LOW"}
                </span>
              </motion.div>
            ))}
          </div>
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold">Cannot sign in</p>
                <p className="text-[9px] text-muted-foreground">TK-128 · Avery Stone</p>
              </div>
              <span className="flex size-6 items-center justify-center rounded-full bg-orange-100 text-[9px] font-medium text-orange-700">AS</span>
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="max-w-[82%] rounded-xl rounded-tl-sm bg-[#f4f4f2] p-2.5 text-[11px] leading-relaxed">
                Hi, I get an error when I try to log in this morning.
              </div>
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9, duration: 0.45, ease: EASE }}
                className="ml-auto max-w-[82%] rounded-xl rounded-tr-sm bg-gradient-to-br from-[var(--brand-from)] to-[var(--brand-to)] p-2.5 text-[11px] leading-relaxed text-white"
              >
                Thanks for flagging this — we&apos;re resetting your session now.
              </motion.div>
              <div className="ml-auto w-fit rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[9px] text-amber-700">
                <LockKeyhole className="mr-1 inline size-2.5" /> Internal note: escalate to auth team
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-hairline px-3 py-2 text-[10px] text-muted-foreground">
              <span className="flex-1">Write a reply…</span>
              <Send className="size-3 text-primary" />
            </div>
          </div>
        </div>
      </div>

      <motion.div
        animate={reduced ? undefined : { y: [0, -8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -right-3 -bottom-5 flex items-center gap-2 rounded-xl border border-hairline bg-white px-3.5 py-2.5 shadow-lg"
      >
        <Zap className="size-4 text-primary" />
        <div>
          <p className="text-[11px] font-medium">SLA on track</p>
          <p className="text-[9px] text-muted-foreground">First reply in 4m</p>
        </div>
      </motion.div>
    </div>
  )
}

/* ------------------------------------------------------------------ demo */

const SCRIPT = [
  { from: "them" as const, text: "Our billing page is showing the wrong plan after upgrade.", delay: 0.4 },
  { from: "agent" as const, text: "Thanks for the detail — checking your account right now.", delay: 1.6 },
  { from: "note" as const, text: "Internal note · plan mismatch after webhook retry", delay: 2.8 },
  { from: "agent" as const, text: "Found it. I've synced the subscription — it should refresh in a minute.", delay: 4.1 },
]

function ProductDemo() {
  const reveal = useReveal()
  const [step, setStep] = React.useState(0)
  const [running, setRunning] = React.useState(true)

  React.useEffect(() => {
    if (!running) return
    if (step >= SCRIPT.length) {
      const timer = window.setTimeout(() => {
        setStep(0)
      }, 2600)
      return () => window.clearTimeout(timer)
    }
    const timer = window.setTimeout(() => setStep((s) => s + 1), 1100)
    return () => window.clearTimeout(timer)
  }, [step, running])

  return (
    <section id="demo" className="border-hairline bg-background border-t py-24 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-6">
        <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary" className="mb-4 rounded-full">Live product demo</Badge>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">See a real conversation flow</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            One customer, one thread, the right context. Watch a ticket move from first message to resolved —
            with private collaboration along the way.
          </p>
        </motion.div>

        <motion.div
          {...reveal}
          className="mt-12 overflow-hidden rounded-2xl border border-hairline bg-white shadow-[0_24px_70px_-30px_rgba(26,26,30,0.22)]"
        >
          <div className="flex items-center justify-between border-b border-hairline bg-[#fbfbfa] px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-medium">
              <Inbox className="size-4 text-primary" /> Shared inbox
              <ChevronRight className="size-3 text-muted-foreground" />
              <span className="text-muted-foreground">TK-244 · Billing</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
                <CircleDot className="size-3 text-emerald-500" /> 3 agents online
              </span>
              <button
                onClick={() => {
                  setRunning((r) => !r)
                  if (!running) setStep(0)
                }}
                className="flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1.5 text-[11px] transition-colors hover:bg-secondary"
              >
                {running ? <RotateCcw className="size-3" /> : <Play className="size-3" />}
                {running ? "Restart" : "Play"}
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-[220px_1fr]">
            <div className="hidden border-r border-hairline bg-[#fbfbfa] p-3 md:block">
              {["All open", "Assigned to me", "At risk", "Resolved"].map((label, i) => (
                <div key={label} className={`mb-1 rounded-lg px-3 py-2 text-[11px] ${i === 0 ? "bg-white font-medium shadow-sm" : "text-muted-foreground"}`}>
                  {label}
                </div>
              ))}
              <div className="mt-5 px-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Channels</div>
              {["Email", "Web chat", "API", "MCP"].map((label) => (
                <div key={label} className="mt-2 flex items-center gap-2 px-3 text-[11px] text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-primary/60" /> {label}
                </div>
              ))}
            </div>

            <div className="min-h-[360px] p-5 sm:p-7">
              <div className="flex items-center justify-between border-b border-hairline pb-4">
                <div>
                  <p className="text-sm font-semibold">Wrong plan after upgrade</p>
                  <p className="text-[11px] text-muted-foreground">Maya Patel · maya@company.com</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700">OPEN</span>
              </div>

              <div className="flex min-h-[248px] flex-col justify-end gap-3 py-5">
                <AnimatePresence initial={false}>
                  {SCRIPT.slice(0, step).map((line, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 12, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.4, ease: EASE }}
                      className={
                        line.from === "note"
                          ? "mx-auto w-fit rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800"
                          : line.from === "agent"
                            ? "ml-auto max-w-[78%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-[var(--brand-from)] to-[var(--brand-to)] px-4 py-2.5 text-[12px] leading-relaxed text-white"
                            : "max-w-[78%] rounded-2xl rounded-tl-sm bg-[#f4f4f2] px-4 py-2.5 text-[12px] leading-relaxed"
                      }
                    >
                      {line.from === "note" && <LockKeyhole className="mr-1.5 inline size-3" />}
                      {line.text}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {step < SCRIPT.length && (
                  <div className="flex gap-1 px-2">
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={{ opacity: [0.25, 1, 0.25] }}
                        transition={{ duration: 1, repeat: Infinity, delay: dot * 0.15 }}
                        className="size-1.5 rounded-full bg-muted-foreground"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-hairline px-4 py-3 text-[12px] text-muted-foreground">
                <MessageSquare className="size-4" />
                <span className="flex-1">Reply to Maya…</span>
                <span className="rounded-md bg-secondary px-2 py-1 text-[10px]">⌘ ↵</span>
                <Send className="size-4 text-primary" />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------- features */

const FEATURES = [
  {
    icon: Inbox,
    title: "One calm inbox",
    body: "Email, web, chat and API requests land in a single queue with filters, owners and saved views.",
  },
  {
    icon: LockKeyhole,
    title: "Private by default",
    body: "Internal notes and @mentions keep your team in sync without leaking a word to the customer.",
  },
  {
    icon: Clock3,
    title: "SLAs that actually run",
    body: "Response and resolution clocks follow your business hours and holidays, with at-risk alerts.",
  },
  {
    icon: BookOpen,
    title: "Answers on repeat",
    body: "Saved replies and a searchable knowledge base turn solved tickets into reusable answers.",
  },
  {
    icon: KeyRound,
    title: "Built to connect",
    body: "Scoped API keys, signed webhooks and an MCP server let any system or AI agent join the workflow.",
  },
  {
    icon: BarChart3,
    title: "Numbers you trust",
    body: "First response, resolution, reopen rate and CSAT — measured with definitions you can reconcile.",
  },
]

function Features() {
  const reveal = useReveal()

  return (
    <section id="features" className="bg-section border-hairline border-t py-24 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-6">
        <motion.div {...reveal} className="max-w-2xl">
          <Badge variant="secondary" className="mb-4 rounded-full">Everything you need</Badge>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">A support system, not a pile of tools</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            Built for teams who care about the details — and for builders who need an API they can actually use.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, i) => {
            const Icon = feature.icon
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: (i % 3) * 0.08, ease: EASE }}
                className="group rounded-2xl border border-hairline bg-white p-6 transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-24px_rgba(26,26,30,0.3)]"
              >
                <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent)] text-primary">
                  <Icon className="size-[18px]" />
                </div>
                <h3 className="mt-5 text-[15px] font-semibold">{feature.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{feature.body}</p>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ----------------------------------------------------------- integrations */

function Integrations() {
  const reveal = useReveal()
  const items = [
    { icon: Inbox, label: "Email" },
    { icon: MessageSquare, label: "Web & chat" },
    { icon: Plug, label: "REST API" },
    { icon: Webhook, label: "Webhooks" },
    { icon: Zap, label: "MCP" },
    { icon: Users, label: "Customer portal" },
  ]

  return (
    <section id="integrations" className="bg-background py-20">
      <div className="mx-auto w-full max-w-6xl px-6">
        <motion.div {...reveal} className="rounded-3xl border border-hairline bg-section px-6 py-12 sm:px-12">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-lg">
              <Badge variant="secondary" className="mb-4 rounded-full">Fits your stack</Badge>
              <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Your support inbox, reachable from anywhere</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Connect the channels your customers use, and let your own systems read and write through one
                scoped API. No rip-and-replace.
              </p>
            </div>
            <Button className="btn-brand shrink-0 rounded-full" nativeButton={false} render={<Link href="/app/settings/api-keys" />}>
              Explore integrations <ArrowRight className="ml-1.5 size-4" />
            </Button>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {items.map((item, i) => {
              const Icon = item.icon
              return (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, scale: 0.96 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.05 }}
                  className="flex items-center gap-2.5 rounded-xl border border-hairline bg-white px-3 py-3"
                >
                  <Icon className="size-4 text-primary" />
                  <span className="text-[12px] font-medium">{item.label}</span>
                </motion.div>
              )
            })}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------- cta */

function FinalCta() {
  const reveal = useReveal()

  return (
    <section className="bg-background pb-24">
      <div className="mx-auto w-full max-w-6xl px-6">
        <motion.div {...reveal} className="relative overflow-hidden rounded-3xl bg-[#1a1a1e] px-6 py-16 text-center sm:px-12">
          <div className="pointer-events-none absolute -top-28 left-1/2 h-72 w-[600px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--brand-from)_0%,transparent_70%)] opacity-25" />
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">Make every conversation count</h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-white/60">
              Start with one inbox. Add your team, your channels and your AI agents when you&apos;re ready.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button className="btn-brand rounded-full px-6" nativeButton={false} render={<Link href="/register" />}>
                Create your workspace <ArrowRight className="ml-1.5 size-4" />
              </Button>
              <Button variant="outline" className="rounded-full border-white/20 bg-transparent px-6 text-white hover:bg-white/10" nativeButton={false} render={<Link href="/login" />}>
                Sign in
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

/* ----------------------------------------------------------------- footer */

function Footer() {
  return (
    <footer className="border-hairline border-t bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-xs text-muted-foreground sm:flex-row">
        <Link href="#top" className="flex items-center gap-2 font-medium text-foreground">
          <LogoMark size={20} /> ChatIO
        </Link>
        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <a href="#demo" className="hover:text-foreground">Demo</a>
          <a href="#features" className="hover:text-foreground">Features</a>
          <a href="#integrations" className="hover:text-foreground">Integrations</a>
          <Link href="/login" className="hover:text-foreground">Sign in</Link>
        </nav>
        <p>© {new Date().getFullYear()} ChatIO</p>
      </div>
    </footer>
  )
}
