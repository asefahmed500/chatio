# ChatIO

A multi-tenant support inbox SaaS. One backend you own (NestJS + PostgreSQL + Prisma) and one web app (Next.js 16) for agents. Any external system or AI client can drive the inbox through a scoped REST API or an MCP server.

The old take-home chat app and its external Render API were removed. Nothing in this project depends on that deployment anymore.

## Stack

| Layer | Choice |
|---|---|
| Web | Next.js 16 App Router, React 19, Tailwind v4, shadcn/ui, TanStack Query, Zustand, Socket.io client |
| API | NestJS 12, Prisma 7, PostgreSQL 18, argon2, JWT, Socket.io, MCP SDK |
| Isolation | PostgreSQL Row Level Security — the app role can only see rows for its current tenant |
| Monorepo | pnpm workspaces (`apps/api`, `packages/shared`, root web app) |

## Quick start

PostgreSQL is already running locally with `postgres` / `asef`. The project uses its own database and a least-privilege runtime role:

```bash
# 1. database + role (already done in this environment; scripts are in apps/api/prisma)
psql -U postgres -c "CREATE DATABASE supportinbox;"
psql -U postgres -d supportinbox -f apps/api/prisma/setup-role.sql

# 2. install + generate
pnpm install
pnpm --filter @supportinbox/shared build
pnpm --filter @supportinbox/api exec prisma migrate dev
pnpm --filter @supportinbox/api exec prisma generate

# 3. run (API on :3101, web on :3000)
pnpm --filter @supportinbox/api dev
pnpm dev
```

Visit `http://localhost:3000/register`, create a workspace, and you land in the inbox.

## What works end-to-end

- **Tenancy**: signup creates tenant + owner + default SLA policies, tags and routing rules. Invites, roles, members, teams, audit log.
- **Inbox**: conversations with status/priority/assignee/tags, public replies vs private internal notes, drafts, optimistic-concurrency collision detection, real-time events, presence and typing indicators.
- **Routing**: ordered rules (conditions → actions) applied at ticket creation; round-robin/team assignment hooks and a visible fallback queue model.
- **SLA**: per-priority first-response and resolution targets; minute-level job raises at-risk (75%) and breach (100%) events and notifications, once per stage.
- **Knowledge**: articles with draft/published states and macros with variable rendering.
- **CSAT**: stateless signed survey link, one response per ticket, surfaced in analytics.
- **Analytics**: FRT (median + p90, human replies only), resolution time, reopen rate, CSAT with response rate, backlog aging, volume by day/channel.
- **Integrations**: scoped API keys, public REST API, email/webhook intake with RFC 2822 `Message-ID` / `In-Reply-To` / `References` threading, and an MCP server.
- **MCP**: single `POST /mcp` endpoint per the current spec (SSE as a response content type, stateless per request), scope-filtered tools, API-key auth, `Origin` validation.

## Verification scripts

```bash
node apps/api/mcp-test.mjs        # MCP initialize + tools/list
powershell -File apps/api/smoke-test.ps1   # register→ticket→reply→analytics
```

See [`API-DOCUMENTATION.md`](./API-DOCUMENTATION.md) for endpoints, scopes and MCP tool names.

## Email, billing and SLA clocks

- **Email**: set SMTP/IMAP in Settings → Email channel. Agent replies leave from your support address with correct `Message-ID` / `In-Reply-To` / `References` headers, and IMAP is polled every minute. Secrets are stored encrypted-at-rest by your DB and masked in the UI. An email gateway can also post parsed mail to `POST /api/public/v1/webhooks/inbound`.
- **CSAT**: after a ticket is resolved, one survey email is sent after a configurable delay (default 24h) with a signed one-time link.
- **Billing**: Stripe checkout, billing portal and signed webhook handler are wired (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`). Without keys the endpoints return a clear `503`.
- **SLA**: targets run on the tenant's business-hours calendar (timezone + working days + hours). `Pending` pauses the clock and the paused time is subtracted when the ticket resumes. Holidays are not yet modelled.
