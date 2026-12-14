import { Body, Controller, Get, Param, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import {
  bulkUpdateConversationsSchema,
  createConversationSchema,
  listConversationsSchema,
  updateConversationSchema,
  type BulkUpdateConversationsInput,
  type CreateConversationInput,
  type ListConversationsInput,
  type UpdateConversationInput,
} from "@chatio/shared";
import { CurrentUser, Roles } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import { ZodPipe } from "../common/zod.pipe.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { ConversationsService } from "./conversations.service.js";
import { MessagesService } from "../messages/messages.service.js";
import { createMessageSchema, type CreateMessageInput } from "@chatio/shared";

@Controller("conversations")
@UseGuards(JwtAuthGuard)
export class ConversationsController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService
  ) {}

  @Post("merge")
  merge(
    @CurrentUser() user: JwtClaims,
    @Body() body: { primaryId: string; duplicateIds: string[] }
  ) {
    return this.conversations.merge(user.tenantId, body.primaryId, body.duplicateIds ?? [], user);
  }

  @Post("bulk")
  bulk(
    @CurrentUser() user: JwtClaims,
    @Body(new ZodPipe(bulkUpdateConversationsSchema)) body: BulkUpdateConversationsInput
  ) {
    return this.conversations.bulk(user.tenantId, body.ids, user, body.changes);
  }

  @Get()
  list(@CurrentUser() user: JwtClaims, @Query(new ZodPipe(listConversationsSchema)) query: ListConversationsInput) {
    const assigneeId = query.assigneeId === "me" ? user.sub : query.assigneeId;
    return this.conversations.list(user.tenantId, { ...query, assigneeId });
  }

  @Post()
  create(@CurrentUser() user: JwtClaims, @Body(new ZodPipe(createConversationSchema)) body: CreateConversationInput) {
    return this.conversations.create(user.tenantId, user.sub, body, "API");
  }

  @Get(":id")
  get(@CurrentUser() user: JwtClaims, @Param("id") id: string) {
    return this.conversations.get(user.tenantId, id);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: JwtClaims,
    @Param("id") id: string,
    @Body(new ZodPipe(updateConversationSchema)) body: UpdateConversationInput
  ) {
    return this.conversations.update(user.tenantId, id, user, body);
  }

  @Post(":id/assign-me")
  assignToMe(@CurrentUser() user: JwtClaims, @Param("id") id: string) {
    return this.conversations.assignToMe(user.tenantId, id, user);
  }

  @Post(":id/resolve")
  resolve(@CurrentUser() user: JwtClaims, @Param("id") id: string) {
    return this.conversations.update(user.tenantId, id, user, { status: "RESOLVED" });
  }

  @Get(":id/messages")
  listMessages(
    @CurrentUser() user: JwtClaims,
    @Param("id") id: string,
    @Query() query: { cursor?: string; limit?: string }
  ) {
    return this.messages.list(user.tenantId, id, query.cursor, Number(query.limit ?? 60));
  }

  @Post(":id/messages")
  sendMessage(
    @CurrentUser() user: JwtClaims,
    @Param("id") id: string,
    @Body(new ZodPipe(createMessageSchema)) body: CreateMessageInput
  ) {
    return this.messages.create(user.tenantId, id, user, body, "AGENT");
  }

  @Put(":id/draft")
  saveDraft(
    @CurrentUser() user: JwtClaims,
    @Param("id") id: string,
    @Body() body: { body: string }
  ) {
    return this.messages.saveDraft(user.tenantId, id, user.sub, body?.body ?? "");
  }

  @Get(":id/draft")
  draft(@CurrentUser() user: JwtClaims, @Param("id") id: string) {
    return this.messages.drafts(user.tenantId, id, user.sub);
  }
}
