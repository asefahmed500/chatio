# PulseChat API — Documentation

> Verified against the live deployment on **Aug 21, 2026** with real requests.
> The source Swagger spec documents request shapes only; every response below was
> confirmed (or corrected) by probing the running server. Deviations from the
> assumed REST conventions are marked **⚠ quirk** and listed in the appendix.

**Base URL (REST):** `https://frontend-task-chatapp.onrender.com/api`
**Socket.io origin:** `https://frontend-task-chatapp.onrender.com` (root — **not** `/api`)
**Auth:** JWT. REST: `Authorization: Bearer <token>` on every protected call.
Socket.io: `{ auth: { token } }` in the handshake; invalid/missing tokens are
rejected at handshake (`connect_error`).

All IDs are 24-char hex Mongo ObjectIds. All timestamps are ISO-8601 UTC strings.

---

## Auth

### `POST /auth/login`
Log in or auto-register. There is no separate signup — a new phone number
creates a user; an existing one logs in.

**Request**
```json
{ "phone": "+15551234567", "name": "Ada Lovelace" }
```

**Response `200`** *(verified)*
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "_id": "6a8829dfe5d6aac97521e64d",
    "name": "Ada Lovelace",
    "phone": "+15551234567",
    "createdAt": "2026-08-21T10:35:11.580Z"
  }
}
```

### `GET /auth/me`
Current user.

**Response `200`** *(verified)*
```json
{ "_id": "...", "name": "...", "phone": "...", "createdAt": "..." }
```

---

## Users

### `GET /users/search?q=<term>`
Search users by name or phone.

- Query param is **`q`** *(verified)*. ⚠ **quirk:** unknown params are silently
  ignored and the request succeeds — `?query=ada` returns the *entire* user
  list, not an error.

**Response `200`** *(verified)* — bare array, no envelope:
```json
[
  { "_id": "6a8829ece5d6aac97521e652", "name": "Probe Two", "phone": "+15559990002" }
]
```

⚠ **quirk:** results **include the current user** — filter self out client-side.
Results are substring matches over name and phone.

---

## Conversations

### `GET /conversations`
List the current user's conversations (direct + group).

**Response `200`** *(verified)* — wrapped in `{ "data": [...] }`, newest `updatedAt` first:

**Direct item:**
```json
{
  "_id": "6a882a03e5d6aac97521e666",
  "type": "direct",
  "lastMessage": {
    "text": "probe message two",
    "sender": "6a8829dfe5d6aac97521e64d",
    "createdAt": "2026-08-21T10:36:06.602Z"
  },
  "updatedAt": "2026-08-21T10:36:06.836Z",
  "participant": { "_id": "...", "name": "Probe Two", "phone": "+15559990002" }
}
```
- The other user is a single **`participant`** object (populated).
- ⚠ **quirk:** `lastMessage` is **`{}`** (empty object) on a fresh conversation —
  not `null` and not absent. Guard with `lastMessage?.text`.

**Group item:**
```json
{
  "_id": "6a882a2fe5d6aac97521e68e",
  "type": "group",
  "name": "Probe Group",
  "createdBy": "6a8829dfe5d6aac97521e64d",
  "admins": ["6a8829dfe5d6aac97521e64d"],
  "participants": [
    { "_id": "...", "name": "Probe One", "phone": "+15559990001" },
    { "_id": "...", "name": "Probe Two", "phone": "+15559990002" }
  ],
  "lastMessage": {},
  "updatedAt": "..."
}
```

### `POST /conversations`
Start (or resume) a direct conversation.

**Request**
```json
{ "userId": "6a8829ece5d6aac97521e652" }
```

**Response `201`** *(verified)*
```json
{
  "_id": "6a882a03e5d6aac97521e666",
  "participants": ["6a8829dfe5d6aac97521e64d", "6a8829ece5d6aac97521e652"],
  "createdAt": "2026-08-21T10:35:47.934Z"
}
```
- **Idempotent** *(verified)*: repeating the call with the same `userId` returns
  the same `_id` — no duplicate threads.
- ⚠ **quirk:** the response's `participants` are **bare id strings**, while
  `GET /conversations` returns populated objects. Don't share one type for both.

### `GET /conversations/{id}/messages?limit=<n>`
Message history. **Newest first** (render reversed).

**Response `200`** *(verified)*
```json
{
  "messages": [
    {
      "_id": "6a882a16e5d6aac97521e679",
      "conversation": "6a882a03e5d6aac97521e666",
      "sender": "6a8829dfe5d6aac97521e64d",
      "text": "probe message two",
      "createdAt": "2026-08-21T10:36:06.602Z"
    }
  ],
  "hasMore": false
}
```
- `limit` works (`?limit=1` → 1 message, `hasMore: true`).
- ⚠ **quirk:** the `before` cursor is **broken** — a message-id is ignored
  (returns the full first page) and an ISO timestamp causes a **500**. There is
  currently no usable server-side pagination; the client loads one page and
  appends live.

---

## Groups

### `POST /conversations/group`
Create a group. **3+ total members** required (you + ≥2 `participantIds`).

**Request**
```json
{
  "name": "Project Team",
  "participantIds": ["6a8829ece5d6aac97521e652", "6a8826e7e5d6aac97521e2de"]
}
```

**Response `201`** *(verified)* — creator is auto-admin:
```json
{
  "_id": "6a882a2fe5d6aac97521e68e",
  "type": "group",
  "name": "Project Team",
  "createdBy": "6a8829dfe5d6aac97521e64d",
  "admins": ["6a8829dfe5d6aac97521e64d"],
  "participants": [ { "_id": "...", "name": "...", "phone": "..." } ],
  "createdAt": "...",
  "updatedAt": "..."
}
```

### `POST /conversations/{id}/participants` — admin only
```json
{ "userIds": ["6a8829ece5d6aac97521e652"] }
```

### `DELETE /conversations/{id}/participants/{userId}`
Remove a member (admin) or leave the group (self-removal, any member).

### `POST /conversations/{id}/admins` — admin only
```json
{ "userId": "6a8829ece5d6aac97521e652" }
```

### `PATCH /conversations/{id}` — admin only
```json
{ "name": "Renamed Team" }
```

---

## Messages

### `POST /messages`
```json
{ "conversationId": "6a882a03e5d6aac97521e666", "text": "Hello!" }
```

**Response `201`** *(verified)*
```json
{
  "_id": "6a882a15e5d6aac97521e674",
  "conversation": "6a882a03e5d6aac97521e666",
  "sender": "6a8829dfe5d6aac97521e64d",
  "text": "Hello!",
  "createdAt": "2026-08-21T10:36:05.409Z"
}
```

⚠ **quirk:** the field names are **`sender`** and **`conversation`** — not
`senderId` / `conversationId` as convention would suggest.

⚠ **quirk:** the server **accepts whitespace-only text** (`"  "` is stored and
returned). Empty-message validation is entirely client-side.

---

## System

### `GET /health`
⚠ **quirk:** health check lives at the **root**, not under `/api` —
`GET /health` → `{"status":"ok"}` (200); `GET /api/health` → 404.

---

## WebSocket (Socket.io)

Connect at the **root origin** with the JWT in the handshake:

```ts
import { io } from "socket.io-client"

const socket = io("https://frontend-task-chatapp.onrender.com", {
  auth: { token },
})
```

| Direction | Event | Payload |
|---|---|---|
| client → server | `message:send` | `{ conversationId, text }` (optional ack callback) |
| server → client | `message:new` | Message object (see below) |
| server → client | `conversation:updated` | Group changed (created / renamed / membership / admin) |

**Verified live** (probe, Aug 21 2026):

- The `message:send` **ack callback fires with `{"ok":true}`** — it carries no
  message payload. The sender does **not** receive their own `message:new`;
  only other participants do. So the client reconciles its optimistic message
  by refetching the thread's first page after the ack.
- ⚠ **quirk:** the `message:new` payload uses **`id`** (not `_id`) and a
  **numeric epoch-millis `createdAt`** — different field name *and* type from
  the REST response (`_id` / ISO string):

```json
{ "id": "6a882c48e5d6aac97521e787", "conversation": "...", "sender": "...", "text": "...", "createdAt": 1787309128378 }
```

**Client policy (what PulseChat does):** send via `message:send` with an ack
callback for delivery confirmation; fall back to `POST /messages` if the ack
errors or times out. `message:new` is the sole append trigger after initial
load — no polling. `conversation:updated` refreshes conversation metadata.
Socket.io auto-reconnects; the UI surfaces a "Reconnecting…" banner on
`disconnect` and clears it on `connect`.

---

## Error shape

```json
{ "error": { "message": "Human-readable reason", "code": "NOT_FOUND | SERVER_ERROR | ..." } }
```

Observed: 404 `NOT_FOUND` (unknown route/conversation), 500 `SERVER_ERROR`
(malformed JSON body, broken `before` cursor). **Not** observed: a 400 with a
validation message — the server does not validate message text at all.

---

## Appendix — quirks the frontend defends against

| # | Quirk | Client defense |
|---|---|---|
| 1 | `/health` at root, not `/api` | documented; not called by the app |
| 2 | Unknown query params silently ignored (`?query=` → full list) | always send `q` |
| 3 | Three envelope styles: `{data}`, `{messages, hasMore}`, bare array | envelope-aware API client |
| 4 | `lastMessage` is `{}` when empty | `lastMessage?.text` guards |
| 5 | `sender` / `conversation` field names (not `*Id`) | typed to actual shape |
| 6 | `before` cursor broken (ignored id / 500 on ISO) | single-page load + live append |
| 7 | Whitespace-only messages accepted | hard client-side guard in composer |
| 8 | `POST /conversations` returns bare-id participants vs populated in list | two distinct types |
| 9 | Search results include self | filter by current user id |
| 10 | Socket `message:new` uses `id` + epoch-millis `createdAt`; ack is `{ok:true}` with no message; sender never receives own `message:new` | normalize payloads; reconcile optimistic sends by refetching first page |
