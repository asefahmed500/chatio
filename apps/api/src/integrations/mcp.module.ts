import { Injectable, Module, type OnModuleInit } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { loadEnv } from "../config/env.js";
import { AnalyticsModule } from "../analytics/analytics.module.js";
import { AnalyticsService } from "../analytics/analytics.service.js";
import { AuditModule } from "../audit/audit.module.js";
import { AuditService } from "../audit/audit.service.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { CatalogService } from "../catalog/catalog.service.js";
import { ConversationsModule } from "../conversations/conversations.module.js";
import { ConversationsService } from "../conversations/conversations.service.js";
import { MessagesService } from "../messages/messages.service.js";
import { ApiKeysModule } from "./api-keys.module.js";
import type { ResolvedApiKey } from "./api-keys.service.js";
import { ApiKeysService } from "./api-keys.service.js";

type McpRequest = IncomingMessage & { body?: unknown };
const env = loadEnv();
const text = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });

@Injectable()
export class McpBootstrap implements OnModuleInit {
  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly keys: ApiKeysService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly catalog: CatalogService,
    private readonly analytics: AnalyticsService,
    private readonly audit: AuditService
  ) {}

  onModuleInit(): void {
    const instance = this.adapterHost.httpAdapter.getInstance() as {
      all: (
        path: string,
        parser: express.RequestHandler,
        handler: (req: McpRequest, res: ServerResponse) => Promise<void>
      ) => void;
    };

    // Current MCP spec (2026-07-28): one POST endpoint, stateless by default,
    // SSE only as a response content-type. No separate GET /sse route.
    instance.all("/mcp", express.json(), async (req, res) => {
      const origin = req.headers.origin;
      if (origin && origin !== env.CORS_ORIGIN) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "origin_not_allowed" }));
        return;
      }

      let key: ResolvedApiKey;
      try {
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, "") ?? "";
        key = await this.keys.resolve(token);
      } catch {
        res.writeHead(401, {
          "Content-Type": "application/json",
          "WWW-Authenticate": `Bearer resource_metadata="${env.CORS_ORIGIN}/.well-known/oauth-protected-resource", scope="tickets:read"`,
        });
        res.end(JSON.stringify({ error: "invalid_api_key" }));
        return;
      }

      const server = this.buildServer(key);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    });
  }

  private buildServer(key: ResolvedApiKey): McpServer {
    const server = new McpServer({ name: "chatio", version: "0.1.0" });
    const can = (scope: string) => key.scopes.includes(scope);

    if (can("tickets:read")) {
      server.registerTool(
        "list_conversations",
        {
          description: "List support conversations with optional filters. Returns newest first.",
          inputSchema: z.object({
            status: z.enum(["OPEN", "PENDING", "RESOLVED", "CLOSED"]).optional(),
            priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
            search: z.string().optional(),
            limit: z.number().int().min(1).max(100).optional(),
          }),
        },
        async ({ status, priority, search, limit }) =>
          text(
            await this.conversations.list(key.tenantId, {
              status,
              priority,
              search,
              limit: limit ?? 30,
            })
          )
      );

      server.registerTool(
        "get_conversation",
        {
          description: "Get one conversation including its contact, assignee, tags and message count.",
          inputSchema: z.object({ id: z.uuid() }),
        },
        async ({ id }) => text(await this.conversations.get(key.tenantId, id))
      );
    }

    if (can("tickets:write")) {
      server.registerTool(
        "create_conversation",
        {
          description: "Open a new support ticket from an external system. Idempotent when externalId is supplied.",
          inputSchema: z.object({
            subject: z.string().min(1),
            body: z.string().min(1),
            contactName: z.string().min(1),
            contactEmail: z.email().optional(),
            priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
            externalId: z.string().optional(),
          }),
        },
        async (args) =>
          text(await this.conversations.create(key.tenantId, null, args, "MCP"))
      );

      server.registerTool(
        "update_conversation",
        {
          description: "Change status, priority, assignee, tags or snooze a conversation.",
          inputSchema: z.object({
            id: z.uuid(),
            status: z.enum(["OPEN", "PENDING", "RESOLVED", "CLOSED"]).optional(),
            priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
            snoozeUntil: z.string().optional(),
          }),
        },
        async ({ id, ...changes }) =>
          text(
            await this.conversations.update(key.tenantId, id, this.systemActor(key), {
              ...changes,
              ...(changes.snoozeUntil ? { snoozeUntil: changes.snoozeUntil } : {}),
            })
          )
      );
    }

    if (can("messages:write")) {
      server.registerTool(
        "reply_to_conversation",
        {
          description: "Send a customer-visible reply on a conversation.",
          inputSchema: z.object({ id: z.uuid(), body: z.string().min(1) }),
        },
        async ({ id, body }) =>
          text(await this.messages.create(key.tenantId, id, this.systemActor(key), { body, internal: false }))
      );

      server.registerTool(
        "add_internal_note",
        {
          description: "Add a private internal note. Never visible to the customer.",
          inputSchema: z.object({ id: z.uuid(), body: z.string().min(1) }),
        },
        async ({ id, body }) =>
          text(await this.messages.create(key.tenantId, id, this.systemActor(key), { body, internal: true }))
      );
    }

    if (can("contacts:read") || can("contacts:write")) {
      server.registerTool(
        "search_contacts",
        {
          description: "Search tenant contacts by name or email.",
          inputSchema: z.object({ search: z.string().optional() }),
        },
        async ({ search }) => text(await this.catalog.list(key.tenantId, "contact", search))
      );
    }

    if (can("kb:read")) {
      server.registerTool(
        "search_articles",
        {
          description: "Search published help articles.",
          inputSchema: z.object({ search: z.string().optional() }),
        },
        async ({ search }) => text(await this.catalog.list(key.tenantId, "article", search))
      );
    }

    if (can("analytics:read")) {
      server.registerTool(
        "get_analytics",
        {
          description: "Support KPIs: first response time, resolution, CSAT, SLA and backlog aging.",
          inputSchema: z.object({ days: z.number().int().min(1).max(365).optional() }),
        },
        async ({ days }) => text(await this.analytics.overview(key.tenantId, days ?? 30))
      );
    }

    return server;
  }

  /** MCP actions are attributed to the API key, not to a human agent. */
  private systemActor(key: ResolvedApiKey) {
    return {
      sub: `apikey:${key.id}`,
      tenantId: key.tenantId,
      role: "AGENT" as const,
      email: `apikey:${key.id}`,
      type: "access" as const,
    };
  }
}

@Module({
  imports: [ApiKeysModule, ConversationsModule, CatalogModule, AnalyticsModule, AuditModule],
  providers: [McpBootstrap],
})
export class McpModule {}
