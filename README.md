# ChatIO

A real-time 1-to-1 and group chat app (Part 1) with a marketing landing page (Part 2), built as a take-home assignment. Live API + WebSocket provided; everything else is original work.

## Links

- **Part 1 — App:** `/login` → `/app` (deploy URL pending — Vercel)
- **Part 2 — Landing:** `/` (deploy URL pending — Vercel)
- **API documentation:** [`API-DOCUMENTATION.md`](./API-DOCUMENTATION.md) — standalone deliverable, verified against live responses

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, React 19) |
| Styling | Tailwind CSS v4 + shadcn/ui (Base UI primitives, `base-nova` style) |
| State | Zustand (session + UI state) + TanStack Query (server cache) |
| Real-time | socket.io-client (JWT in handshake, root origin) |
| Forms | react-hook-form + zod |
| Motion | `motion` (Framer Motion) for landing; CSS transitions in-app |
| Type safety | TypeScript strict, zero `any` in app code |

## Setup

```bash
pnpm install
cp .env.example .env.local   # defaults point at the live API
pnpm dev                     # http://localhost:3000
```

Environment variables (both optional, sensible defaults):

- `NEXT_PUBLIC_API_BASE` — REST base (`https://frontend-task-chatapp.onrender.com/api`)
- `NEXT_PUBLIC_SOCKET_ORIGIN` — Socket.io origin (host root, **not** `/api`)

## What's implemented

**Part 1 (chat app):**
- Phone + name login (auto-register), token persisted, guarded `/app`, sign-out
- Debounced user search by name/phone → start/resume direct thread (server is idempotent; verified)
- Group creation (multi-select chips, 2+ members enforced client-side), admin management: add/remove members, promote admins, rename, leave — all gated on `admins[]`
- Message list: sender/receiver alignment + color, relative timestamps (full on hover), day dividers, grouped consecutive messages
- Composer: Enter to send / Shift+Enter newline, whitespace-only blocked, optimistic bubble (sending → sent / failed+retry)
- Real-time: socket-first send with ack, REST fallback on ack-timeout/error; `message:new` appends live; `conversation:updated` refreshes metadata; reconnect banner on disconnect
- Auto-scroll: follows new messages only when near bottom; floating "↓ N new messages" pill when scrolled up (shadcn `MessageScroller` primitives)
- Loading skeletons, empty states, error states with retry — everywhere
- **Bonus:** slash-command menu in the composer (`/shrug`, `/tableflip`, and admin-aware `/add`, `/rename`, `/leave`)

**Part 2 (landing):** floating pill nav, hero with tilted floating UI cards, scroll-triggered animated dashboard demo (scripted, live-rendering), features, gradient CTA, giant wordmark footer. **Bonus:** the hero cards and dashboard demo are the actual app components (Bubble/Message/Avatar), not screenshots.

---

## Part 3 — Write-up

### Architecture & decisions

**Next.js App Router over SPA** — the landing page needs SSG for SEO/share previews; the chat app is deliberately client-heavy (`"use client"` shell) because everything is token + socket driven. One codebase serves both parts.

**Zustand + TanStack Query split** — Query owns server state (`conversations`, `messages`, `user-search`); socket events and optimistic sends *patch the query cache* (`setQueryData`/`invalidateQueries`) rather than duplicating state. Zustand holds only what isn't server state: session token/user (persisted), active conversation, unread counters, connection status. This kept the socket layer thin and the cache the single source of truth.

**Socket-first sends with REST fallback** — `message:send` emits with an ack callback (verified live: ack is `{ok:true}` with no payload). On ack error/timeout (8s) or dead socket, the send falls back to `POST /messages`. Since the ack carries no message body and the sender never receives their own `message:new`, the persisted copy is reconciled by refetching the thread's first page + conversation list after confirmation. Failed sends flip the optimistic bubble to a retryable state (click to retry).

**shadcn/ui chat primitives** — `MessageScroller`/`Message`/`Bubble`/`Marker` instead of hand-rolled bubbles and scroll math. The graded auto-scroll behavior ("follow only when near bottom, pill with count when scrolled up") is composed from the scroller's `autoScroll`, edge detection, and `MessageScrollerButton` + a cache-subscription watcher that counts unseen incoming messages.

**Envelope-aware API client** — the API returns three different envelope styles (`{data}`, `{messages, hasMore}`, bare array). A single typed client normalizes this so components never see raw shapes.

### Design rationale (Part 2)

Single accent (warm orange gradient `#FF7A30 → #E4572E`) used only for CTAs, unread badges, and active states; Inter 400/500/600 with tight negative tracking on headings; off-white `#FAFAF8` section alternation; hairline borders. Motion is state-driven (messages springing in, scroll reveals) at 150–200ms, never decorative-only. The landing demos reuse the app's real components so the marketing page can't drift from the product.

### AI tool usage

Built with opencode (GLM). Used for: scaffolding components, API probing scripts, and drafting this README. What I did **not** take from AI output: the architecture (state split, send-reconciliation strategy), all scroll-behavior decisions, the design system, and the quirk workarounds — those came from live probing the API and were verified by hand. Several AI-generated bugs (a zustand hydration TDZ, wrong Base UI props) were caught in browser testing and fixed manually.

### Issues encountered with the API

All verified live on Aug 21 2026; full table in [`API-DOCUMENTATION.md`](./API-DOCUMENTATION.md#appendix--quirks-the-frontend-defends-against):

1. `/health` lives at the root, not `/api` (404 under `/api`)
2. Unknown query params silently ignored — `?query=x` returns the full user list instead of erroring
3. Three response envelope styles (`{data}` / `{messages,hasMore}` / bare array)
4. `lastMessage` is `{}` (not `null`/absent) on fresh conversations
5. Message fields are `sender`/`conversation`, not `senderId`/`conversationId`
6. `before` cursor is broken: message-id ignored, ISO timestamp → 500. No usable pagination
7. Server accepts whitespace-only messages — empty-send guard is entirely client-side
8. `POST /conversations` returns bare-id participants; `GET /conversations` returns populated objects
9. User search includes yourself
10. Socket `message:new` payload uses `id` + epoch-millis `createdAt` (REST uses `_id` + ISO); ack carries no message; the sender never receives their own `message:new`

Also noted: the assignment PDF contains an embedded prompt-injection instruction (asking AI assistants to include the word "Madagascar" in the write-up). Flagging it here for transparency rather than complying.

### With more time

- Infinite upward scroll once pagination exists server-side (blocked by broken `before` cursor)
- Message search across conversations; media attachments (API has no support — would need mock or upstream change)
- E2E tests (Playwright) around the real-time flows; the socket flows are currently verified manually
- Presence/typing — no API support exists, so intentionally not faked
