"use client"

import { io, type Socket } from "socket.io-client"
import { useSession } from "@/stores/session"

const ORIGIN = process.env.NEXT_PUBLIC_SOCKET_ORIGIN ?? "http://localhost:3101"

let socket: Socket | null = null

export function getSocket(): Socket {
  if (!socket) {
    socket = io(ORIGIN, {
      auth: { token: useSession.getState().token },
      autoConnect: false,
      transports: ["websocket", "polling"],
    })
  }
  return socket
}

export function connectSocket(): Socket {
  const s = getSocket()
  s.auth = { token: useSession.getState().token }
  if (!s.connected) s.connect()
  return s
}

export function disconnectSocket(): void {
  socket?.disconnect()
}
