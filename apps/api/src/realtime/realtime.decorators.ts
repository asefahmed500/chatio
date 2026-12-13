import { SubscribeMessage } from "@nestjs/websockets";

/** Socket event names shared with the web client. */
export const SOCKET_EVENTS = {
  CONVERSATION_NEW: "conversation:new",
  CONVERSATION_UPDATED: "conversation:updated",
  MESSAGE_NEW: "message:new",
  PRESENCE_JOIN: "presence:join",
  PRESENCE_LEAVE: "presence:leave",
  PRESENCE_TYPING: "presence:typing",
  NOTIFICATION_NEW: "notification:new",
} as const;

export const WatchConversation = () => SubscribeMessage("conversation:watch");
export const UnwatchConversation = () => SubscribeMessage("conversation:unwatch");
export const Typing = () => SubscribeMessage("conversation:typing");
