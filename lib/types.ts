export interface User {
  _id: string
  name: string
  phone: string
  createdAt?: string
}

export interface LoginResponse {
  token: string
  user: User
}

export interface ConversationLastMessage {
  text?: string
  sender?: string
  createdAt?: string
}

interface ConversationBase {
  _id: string
  type: "direct" | "group"
  lastMessage: ConversationLastMessage
  updatedAt: string
}

export interface DirectConversation extends ConversationBase {
  type: "direct"
  participant: User
}

export interface GroupConversation extends ConversationBase {
  type: "group"
  name: string
  createdBy: string
  admins: string[]
  participants: User[]
}

export type Conversation = DirectConversation | GroupConversation

export interface DirectConversationCreated {
  _id: string
  participants: string[]
  createdAt: string
}

export interface Message {
  _id: string
  conversation: string
  sender: string
  text: string
  createdAt: string
}

export interface MessagesPage {
  messages: Message[]
  hasMore: boolean
}

export type DeliveryStatus = "sending" | "sent" | "failed"

export interface OptimisticMessage {
  _id: string
  conversation: string
  sender: string
  text: string
  createdAt: string
  pending?: DeliveryStatus
}

export type ChatMessage = Message | OptimisticMessage

export function isFailed(message: ChatMessage): boolean {
  return "pending" in message && message.pending === "failed"
}
