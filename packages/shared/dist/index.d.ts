import { z } from "zod";
/** Shared enums — kept identical to the Prisma schema. */
export declare const ROLES: readonly ["OWNER", "ADMIN", "AGENT"];
export declare const CONVERSATION_STATUSES: readonly ["OPEN", "PENDING", "RESOLVED", "CLOSED"];
export declare const PRIORITIES: readonly ["LOW", "NORMAL", "HIGH", "URGENT"];
export declare const CHANNELS: readonly ["EMAIL", "WIDGET", "PORTAL", "API", "MCP", "WEBHOOK"];
export declare const AUTHOR_TYPES: readonly ["AGENT", "CONTACT", "SYSTEM"];
export type Role = (typeof ROLES)[number];
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Channel = (typeof CHANNELS)[number];
export type AuthorType = (typeof AUTHOR_TYPES)[number];
/** API key scopes (least privilege — never use wildcards). */
export declare const API_SCOPES: readonly ["tickets:read", "tickets:write", "messages:write", "contacts:read", "contacts:write", "kb:read", "kb:write", "analytics:read"];
export type ApiScope = (typeof API_SCOPES)[number];
export declare const registerSchema: z.ZodObject<{
    name: z.ZodString;
    email: z.ZodEmail;
    password: z.ZodString;
    tenantName: z.ZodString;
    slug: z.ZodString;
}, z.core.$strip>;
export declare const loginSchema: z.ZodObject<{
    email: z.ZodEmail;
    password: z.ZodString;
}, z.core.$strip>;
export declare const createConversationSchema: z.ZodObject<{
    subject: z.ZodString;
    body: z.ZodString;
    contactName: z.ZodString;
    contactEmail: z.ZodOptional<z.ZodEmail>;
    contactId: z.ZodOptional<z.ZodString>;
    priority: z.ZodOptional<z.ZodEnum<{
        LOW: "LOW";
        NORMAL: "NORMAL";
        HIGH: "HIGH";
        URGENT: "URGENT";
    }>>;
    channel: z.ZodOptional<z.ZodEnum<{
        EMAIL: "EMAIL";
        WIDGET: "WIDGET";
        PORTAL: "PORTAL";
        API: "API";
        MCP: "MCP";
        WEBHOOK: "WEBHOOK";
    }>>;
    tags: z.ZodOptional<z.ZodArray<z.ZodString>>;
    externalId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const createMessageSchema: z.ZodObject<{
    body: z.ZodString;
    internal: z.ZodDefault<z.ZodBoolean>;
    expectedVersion: z.ZodOptional<z.ZodNumber>;
    attachments: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        url: z.ZodString;
        size: z.ZodNumber;
        mimeType: z.ZodString;
    }, z.core.$strip>>>;
}, z.core.$strip>;
export declare const updateConversationSchema: z.ZodObject<{
    status: z.ZodOptional<z.ZodEnum<{
        OPEN: "OPEN";
        PENDING: "PENDING";
        RESOLVED: "RESOLVED";
        CLOSED: "CLOSED";
    }>>;
    priority: z.ZodOptional<z.ZodEnum<{
        LOW: "LOW";
        NORMAL: "NORMAL";
        HIGH: "HIGH";
        URGENT: "URGENT";
    }>>;
    assigneeId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    teamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    tagIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    snoozeUntil: z.ZodOptional<z.ZodNullable<z.ZodISODateTime>>;
}, z.core.$strip>;
export declare const listConversationsSchema: z.ZodObject<{
    status: z.ZodOptional<z.ZodEnum<{
        OPEN: "OPEN";
        PENDING: "PENDING";
        RESOLVED: "RESOLVED";
        CLOSED: "CLOSED";
    }>>;
    priority: z.ZodOptional<z.ZodEnum<{
        LOW: "LOW";
        NORMAL: "NORMAL";
        HIGH: "HIGH";
        URGENT: "URGENT";
    }>>;
    assigneeId: z.ZodOptional<z.ZodString>;
    channel: z.ZodOptional<z.ZodEnum<{
        EMAIL: "EMAIL";
        WIDGET: "WIDGET";
        PORTAL: "PORTAL";
        API: "API";
        MCP: "MCP";
        WEBHOOK: "WEBHOOK";
    }>>;
    tag: z.ZodOptional<z.ZodString>;
    search: z.ZodOptional<z.ZodString>;
    cursor: z.ZodOptional<z.ZodString>;
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
}, z.core.$strip>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type ListConversationsInput = z.infer<typeof listConversationsSchema>;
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
    error: {
        message: string;
        code?: string;
    };
}
