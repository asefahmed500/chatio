import { io, type Socket } from "socket.io-client"

import { api, SOCKET_ORIGIN } from "@/lib/api"

let socket: Socket | null = null

export function connectSocket(token: string): Socket {
  if (socket?.connected) return socket
  disconnectSocket()
  socket = io(SOCKET_ORIGIN, {
    auth: { token },
    // Render free tier cold-boots can be slow; be patient on the first connect.
    timeout: 20000,
  })
  return socket
}

export function getSocket(): Socket | null {
  return socket
}

export function disconnectSocket() {
  socket?.removeAllListeners()
  socket?.disconnect()
  socket = null
}

const ACK_TIMEOUT_MS = 8000

/**
 * Send a message over the socket with an ack callback; fall back to REST when
 * the socket is down, the ack errors, or it times out. Resolves with the
 * server-confirmed message (REST path) or with a minimal confirmation
 * (socket path — the persisted copy arrives via the first-page refetch).
 */
export function sendMessage(
  conversationId: string,
  text: string
): Promise<{ via: "socket" | "rest" }> {
  return new Promise((resolve, reject) => {
    const active = getSocket()
    if (!active?.connected) {
      resolveViaRest()
      return
    }

    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      resolveViaRest()
    }, ACK_TIMEOUT_MS)

    active.emit("message:send", { conversationId, text }, (ack: unknown) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      const ok =
        typeof ack === "object" && ack !== null && (ack as { ok?: boolean }).ok === true
      if (ok) resolve({ via: "socket" })
      else resolveViaRest()
    })

    function resolveViaRest() {
      clearTimeout(timer)
      api
        .sendMessage(conversationId, text)
        .then(() => resolve({ via: "rest" }))
        .catch((error) => {
          settled = true
          reject(error)
        })
    }
  })
}
