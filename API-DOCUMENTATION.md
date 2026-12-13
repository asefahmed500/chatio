# ChatIO API

Base URL: `http://localhost:3101/api` · MCP endpoint: `http://localhost:3101/mcp` · Socket.io origin: `http://localhost:3101`

All responses are JSON. Errors: `{ "error": { "message": "..." } }`.

## Agent session (JWT)

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | `{name,email,password,tenantName,slug}` → tokens + session |
| POST | `/auth/login` | `{email,password}` |
| POST | `/auth/refresh` | `{refreshToken}` |
| GET | `/auth/me` | current user + tenant |
| GET | `/tenant` / PATCH `/tenant` | workspace settings, timezone, business hours |
| GET | `/tenant/members` | memberships |
| POST | `/tenant/invitations` | OWNER/ADMIN → invite link |
| POST | `/invitations/:token/accept` | public → accepts invite, creates user if needed |
| PATCH | `/tenant/members/:userId` | change role |
| POST | `/tenant/members/:userId/remove` | reassigns their open tickets first |
| GET | `/tenant/teams` · POST | teams for routing |
| GET | `/tenant/notifications` · POST `/:id/read` | in-app notifications |
| GET | `/tenant/audit` | OWNER/ADMIN → append-only audit log |

## Inbox

| Method | Path | Notes |
|---|---|---|
| GET | `/conversations` | filters: `status`, `priority`, `assigneeId` (`me` supported), `channel`, `tag`, `search`, `cursor`, `limit`; cursor-paginated |
| POST | `/conversations` | `{subject,body,contactName,contactEmail?,priority?,channel?}` |
| GET | `/conversations/:id` | with contact, assignee, tags |
| PATCH | `/conversations/:id` | status, priority, assignee, team, tags, snooze |
| POST | `/conversations/:id/assign-me` | claim ownership |
| POST | `/conversations/:id/resolve` | records `resolvedAt` |
| POST | `/conversations/merge` | `{primaryId,duplicateIds[]}` — merges messages/events/history |
| POST | `/conversations/bulk` | `{ids[],changes}` |
| GET | `/conversations/:id/messages` | oldest→newest, cursor-paginated |
| POST | `/conversations/:id/messages` | `{body,internal,expectedVersion?}` — **409 on version mismatch** (collision detection) |
| GET / PUT | `/conversations/:id/draft` | per-agent saved draft |

## Catalog, analytics, CSAT

| Method | Path |
|---|---|
| GET / POST | `/catalog/contacts` · `/catalog/tags` · `/catalog/macros` · `/catalog/articles` |
| GET / PATCH / DELETE | `/catalog/:kind/:id` |
| GET | `/tenant/email` · PATCH `/tenant/email` | masked SMTP/IMAP config, CSAT delay |
| GET | `/billing/subscription` · POST `/billing/checkout` · POST `/billing/portal` | OWNER for checkout/portal |
| POST | `/billing/webhook` | Stripe signature verified against raw request body |
| GET | `/analytics/overview?days=30` |
| POST | `/csat/request` → `{token,path}`; GET `/csat/:token`; POST `/csat/:token` `{rating,comment?}` |

## External integrations (API key)

Create keys at `POST /api/api-keys` with exactly the scopes you need. Send `Authorization: Bearer si_…`.

| Method | Path | Required scope |
|---|---|---|
| POST | `/public/v1/conversations` | `tickets:write` |
| GET | `/public/v1/conversations/:id` | `tickets:read` |
| POST | `/public/v1/conversations/:id/messages` | `messages:write` |
| POST | `/public/v1/webhooks/inbound` | `tickets:write` |

Inbound webhook body: `{subject,body,contactName,contactEmail?,externalId?,messageId?,inReplyTo?,references?,channel?}`. Threading order: `externalId` → stored Message-ID chain → `#TK-<number>` in subject → new ticket. A customer reply on a resolved ticket reopens it.

## MCP (current spec)

`POST /mcp` only. Stateless: a fresh server per request, no protocol-level sessions, no separate GET SSE stream. Send `Accept: application/json, text/event-stream`, `Authorization: Bearer <api-key>`, and the `Mcp-Method` / `Mcp-Name` headers. Invalid `Origin` → 403.

Tools are filtered by key scopes:

| Scope | Tools |
|---|---|
| `tickets:read` | `list_conversations`, `get_conversation` |
| `tickets:write` | `create_conversation`, `update_conversation` |
| `messages:write` | `reply_to_conversation`, `add_internal_note` |
| `contacts:read` | `search_contacts` |
| `kb:read` | `search_articles` |
| `analytics:read` | `get_analytics` |

All MCP calls run through the same services as REST, so audit events and realtime broadcasts happen identically.

## Socket.io

Connect at the origin root with `{ auth: { token } }`. Rooms: `tenant:<id>`, `user:<id>`, `conv:<id>`.

Client → server: `conversation:watch`, `conversation:unwatch`, `conversation:typing` `{conversationId,isTyping}`.
Server → client: `conversation:new`, `conversation:updated`, `message:new`, `presence:join/leave/typing`, `notification:new`, `csat:received`.

## Tenant isolation

Runtime queries use the `supportinbox_app` PostgreSQL role. Every tenant table has `FORCE ROW LEVEL SECURITY` with a policy on `tenantId = current_setting('app.current_tenant_id', true)::uuid`. The API sets that setting transaction-locally through `TenantContext.run(tenantId, …)`. The `postgres` role is used only by migrations and cross-tenant auth lookups.
