import { z } from "zod";

/** Shared enums — kept identical to the Prisma schema. */
export const ROLES = ["OWNER", "ADMIN", "AGENT"] as const;
export const CONVERSATION_STATUSES = ["OPEN", "PENDING", "RESOLVED", "CLOSED"] as const;
export const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export const CHANNELS = ["EMAIL", "WIDGET", "PORTAL", "API", "MCP", "WEBHOOK"] as const;
export const AUTHOR_TYPES = ["AGENT", "CONTACT", "SYSTEM"] as const;

export type Role = (typeof ROLES)[number];
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Channel = (typeof CHANNELS)[number];
export type AuthorType = (typeof AUTHOR_TYPES)[number];

/** API key scopes (least privilege — never use wildcards). */
export const API_SCOPES = [
  "tickets:read",
  "tickets:write",
  "messages:write",
  "contacts:read",
  "contacts:write",
  "kb:read",
  "kb:write",
  "analytics:read",
] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(200),
  password: z.string().min(8).max(128),
  tenantName: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, "Use lowercase letters, numbers and hyphens"),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const createConversationSchema = z.object({
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1),
  contactName: z.string().trim().min(1).max(120),
  contactEmail: z.email().optional(),
  contactId: z.string().uuid().optional(),
  priority: z.enum(PRIORITIES).optional(),
  channel: z.enum(CHANNELS).optional(),
  tags: z.array(z.string()).max(20).optional(),
  externalId: z.string().max(200).optional(),
});

export const createMessageSchema = z.object({
  body: z.string().trim().min(1).max(20_000),
  internal: z.boolean().default(false),
  /** Opt-in optimistic concurrency token from the thread. */
  expectedVersion: z.number().int().nonnegative().optional(),
  attachments: z
    .array(
      z.object({
        name: z.string().max(255),
        url: z.string().max(2000),
        size: z.number().int().nonnegative(),
        mimeType: z.string().max(120),
      })
    )
    .max(20)
    .optional(),
});

export const updateConversationSchema = z.object({
  status: z.enum(CONVERSATION_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  teamId: z.string().uuid().nullable().optional(),
  tagIds: z.array(z.string().uuid()).max(30).optional(),
  snoozeUntil: z.iso.datetime().nullable().optional(),
});

export const listConversationsSchema = z.object({
  status: z.enum(CONVERSATION_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  assigneeId: z.string().optional(),
  channel: z.enum(CHANNELS).optional(),
  tag: z.string().optional(),
  search: z.string().max(200).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type ListConversationsInput = z.infer<typeof listConversationsSchema>;

/**
 * Bulk update payload. `changes` goes through the same schema as a single
 * update, so an invalid status or priority is rejected instead of silently
 * skipped, and unknown keys are stripped.
 */
export const bulkUpdateConversationsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  changes: updateConversationSchema.refine(
    (changes) => Object.keys(changes).length > 0,
    { message: "Provide at least one change" }
  ),
});
export type BulkUpdateConversationsInput = z.infer<typeof bulkUpdateConversationsSchema>;

/** Shape returned by the API for an agent session. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  role: Role;
  avatarUrl: string | null;
}

export interface ApiErrorBody {
  error: { message: string; code?: string };
}
