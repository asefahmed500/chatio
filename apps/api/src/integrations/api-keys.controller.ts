import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import type { CreateConversationInput } from "@supportinbox/shared";
import { MessagesService } from "../messages/messages.service.js";
import { ConversationsService } from "../conversations/conversations.service.js";
import { CurrentUser, RequiresScopes } from "../common/decorators.js";
import { ApiKeyGuard, JwtAuthGuard } from "../common/guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { ApiKeysService } from "./api-keys.service.js";
import { ExternalApiKeyGuard } from "./external-api-key.guard.js";
import { InboundService, type InboundPayload } from "./inbound.service.js";

@Controller("api-keys")
@UseGuards(JwtAuthGuard)
export class ApiKeysController {
  constructor(private readonly keys: ApiKeysService) {}

  @Get()
  list(@CurrentUser() user: JwtClaims) {
    return this.keys.list(user.tenantId);
  }

  @Post()
  create(
    @CurrentUser() user: JwtClaims,
    @Body() body: { name: string; scopes: string[] }
  ) {
    return this.keys.create(user.tenantId, user.sub, body.name, body.scopes ?? []);
  }

  @Delete(":id")
  revoke(@CurrentUser() user: JwtClaims, @Param("id") id: string) {
    return this.keys.revoke(user.tenantId, user.sub, id);
  }
}

@Controller("public/v1")
@UseGuards(ExternalApiKeyGuard, ApiKeyGuard)
export class PublicApiController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly inbound: InboundService
  ) {}

  /** Email-gateway / external-system intake with RFC 2822 thread matching. */
  @Post("webhooks/inbound")
  @RequiresScopes("tickets:write")
  inboundWebhook(@Req() request: { apiKey: { tenantId: string } }, @Body() body: InboundPayload) {
    return this.inbound.ingest(request.apiKey.tenantId, body);
  }

  @Post("conversations")
  @RequiresScopes("tickets:write")
  create(@Req() request: { apiKey: { tenantId: string } }, @Body() body: Record<string, unknown>) {
    return this.conversations.create(
      request.apiKey.tenantId,
      null,
      body as CreateConversationInput,
      "API"
    );
  }

  @Get("conversations/:id")
  @RequiresScopes("tickets:read")
  get(@Req() request: { apiKey: { tenantId: string } }, @Param("id") id: string) {
    return this.conversations.get(request.apiKey.tenantId, id);
  }

  @Post("conversations/:id/messages")
  @RequiresScopes("messages:write")
  reply(
    @Req() request: { apiKey: { tenantId: string } },
    @Param("id") id: string,
    @Body() body: { body: string; internal?: boolean }
  ) {
    return this.messages.create(request.apiKey.tenantId, id, null, {
      body: body.body,
      internal: body.internal ?? false,
    });
  }
}
