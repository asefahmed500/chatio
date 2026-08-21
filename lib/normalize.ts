import type { Message, OptimisticMessage } from "@/lib/types"

/** `message:new` payloads use `id` + epoch-millis; normalize to the REST shape. */
export function normalizeIncoming(raw: {
  id?: string
  _id?: string
  conversation: string
  sender: string
  text: string
  createdAt: string | number
}): Message {
  return {
    _id: raw.id ?? raw._id ?? crypto.randomUUID(),
    conversation: raw.conversation,
    sender: raw.sender,
    text: raw.text,
    createdAt:
      typeof raw.createdAt === "number"
        ? new Date(raw.createdAt).toISOString()
        : raw.createdAt,
  }
}

export function makeOptimistic(
  conversationId: string,
  senderId: string,
  text: string
): OptimisticMessage {
  return {
    _id: `temp-${crypto.randomUUID()}`,
    conversation: conversationId,
    sender: senderId,
    text,
    createdAt: new Date().toISOString(),
    pending: "sending",
  }
}
