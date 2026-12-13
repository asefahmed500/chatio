import { z } from "zod";
/** Shared enums — kept identical to the Prisma schema. */
export const ROLES = ["OWNER", "ADMIN", "AGENT"];
export const CONVERSATION_STATUSES = ["OPEN", "PENDING", "RESOLVED", "CLOSED"];
export const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"];
export const CHANNELS = ["EMAIL", "WIDGET", "PORTAL", "API", "MCP", "WEBHOOK"];
export const AUTHOR_TYPES = ["AGENT", "CONTACT", "SYSTEM"];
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
];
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
        .array(z.object({
        name: z.string().max(255),
        url: z.string().max(2000),
        size: z.number().int().nonnegative(),
        mimeType: z.string().max(120),
    }))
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
