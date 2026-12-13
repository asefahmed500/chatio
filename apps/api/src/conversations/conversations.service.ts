import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  Channel,
  CreateConversationInput,
  ListConversationsInput,
  Priority,
  UpdateConversationInput,
} from "@supportinbox/shared";
import type { Prisma } from "../generated/prisma/client.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { AuditService } from "../audit/audit.service.js";
import { RulesEngine } from "../automation/rules.engine.js";
import { RealtimeGateway } from "../realtime/realtime.gateway.js";
import { SOCKET_EVENTS } from "../realtime/realtime.decorators.js";
import { TenantContext, type TenantTx } from "../prisma/tenant-context.js";
import { WebhooksService } from "../webhooks/webhooks.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { actorUserId } from "../common/actor.js";

const include = {
  contact: true,
  assignee: { select: { id: true, name: true, avatarUrl: true } },
  team: { select: { id: true, name: true } },
  tags: true,
  _count: { select: { messages: true } },
} satisfies Prisma.ConversationInclude;

type ConversationRecord = Prisma.ConversationGetPayload<{ include: typeof include }>;

@Injectable()
export class ConversationsService {
  constructor(
    private readonly ctx: TenantContext,
    private readonly rules: RulesEngine,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeGateway,
    private readonly webhooks: WebhooksService,
    private readonly notifications: NotificationsService
  ) {}

  private async load(tx: TenantTx, tenantId: string, id: string): Promise<ConversationRecord> {
    const conversation = await tx.conversation.findFirst({ where: { id, tenantId }, include });
    if (!conversation) throw new NotFoundException("Conversation not found");
    return conversation;
  }

  async list(tenantId: string, filters: ListConversationsInput) {
    return this.ctx.run(tenantId, async (tx) => {
      const where: Prisma.ConversationWhereInput = { tenantId };
      if (filters.status) where.status = filters.status;
      if (filters.priority) where.priority = filters.priority;
      if (filters.assigneeId) where.assigneeId = filters.assigneeId;
      if (filters.channel) where.channel = filters.channel;
      if (filters.tag) where.tags = { some: { name: filters.tag } };
      if (!filters.status) {
        where.OR = [{ snoozeUntil: null }, { snoozeUntil: { lte: new Date() } }];
      }
      if (filters.search) {
        where.AND = [
          {
            OR: [
              { subject: { contains: filters.search, mode: "insensitive" } },
              { reference: { contains: filters.search, mode: "insensitive" } },
              { contact: { name: { contains: filters.search, mode: "insensitive" } } },
              { contact: { email: { contains: filters.search, mode: "insensitive" } } },
            ],
          },
        ];
      }

      const rows = await tx.conversation.findMany({
        where,
        include,
        orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
        take: filters.limit + 1,
        ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
      });
      const hasMore = rows.length > filters.limit;
      const items = hasMore ? rows.slice(0, filters.limit) : rows;
      return { items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null };
    });
  }

  async get(tenantId: string, id: string): Promise<ConversationRecord> {
    return this.ctx.run(tenantId, (tx) => this.load(tx, tenantId, id));
  }

  async create(
    tenantId: string,
    actorId: string | null,
    input: CreateConversationInput,
    channel: Channel = "API"
  ): Promise<ConversationRecord> {
    const created = await this.ctx.run(tenantId, async (tx) => {
      if (input.externalId) {
        const existing = await tx.conversation.findFirst({
          where: { tenantId, externalId: input.externalId },
        });
        if (existing) return this.load(tx, tenantId, existing.id);
      }

      let contact = input.contactId
        ? await tx.contact.findFirst({ where: { id: input.contactId, tenantId } })
        : null;
      if (!contact && input.contactEmail) {
        contact = await tx.contact.findFirst({ where: { tenantId, email: input.contactEmail } });
      }
      if (!contact) {
        const existingByName = await tx.contact.findFirst({
          where: { tenantId, name: input.contactName, email: null },
        });
        contact =
          existingByName ??
          (await tx.contact.create({
            data: {
              tenantId,
              name: input.contactName,
              email: input.contactEmail ?? null,
            },
          }));
      }

      const ruleResult = await this.rules.apply(tx, tenantId, "conversation.created", {
        channel,
        priority: input.priority ?? "NORMAL",
        subject: input.subject,
        body: input.body,
        contactEmail: input.contactEmail ?? "",
        contactCompany: contact.company ?? "",
      });

      const tenantBefore = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { settings: true },
      });
      const settings = (tenantBefore.settings ?? {}) as Record<string, unknown>;
      const assignment = (settings.assignment ?? {}) as {
        mode?: "none" | "round_robin" | "load_balanced";
        teamId?: string;
        cursor?: number;
      };
      let assigneeId: string | null = null;
      let assignmentReason = "unassigned";

      if (assignment.mode === "round_robin" || assignment.mode === "load_balanced") {
        const members = await tx.membership.findMany({
          where: { tenantId, availability: "ACTIVE" },
          select: { userId: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        });
        if (members.length) {
          if (assignment.mode === "round_robin") {
            const cursor = Number(assignment.cursor ?? 0);
            assigneeId = members[cursor % members.length].userId;
            assignment.cursor = cursor + 1;
          } else {
            const counts = await tx.conversation.groupBy({
              by: ["assigneeId"],
              where: {
                tenantId,
                status: { in: ["OPEN", "PENDING"] },
                assigneeId: { not: null },
              },
              _count: { _all: true },
            });
            const loads = new Map(counts.map((c) => [c.assigneeId, c._count._all]));
            const sorted = [...members].sort(
              (a, b) => (loads.get(a.userId) ?? 0) - (loads.get(b.userId) ?? 0)
            );
            assigneeId = sorted[0].userId;
          }
          assignmentReason = assignment.mode;
          await tx.tenant.update({
            where: { id: tenantId },
            data: { settings: { ...settings, assignment } as never },
          });
        } else {
          assignmentReason = "fallback_queue";
          const leads = await tx.membership.findMany({
            where: { tenantId, role: { in: ["OWNER", "ADMIN"] } },
            select: { userId: true },
          });
          for (const lead of leads) {
            await this.notifications.createInTx(tx, {
              tenantId,
              userId: lead.userId,
              type: "fallback_queue",
              title: "Ticket is waiting in the fallback queue",
              body: input.subject,
              data: { externalId: input.externalId ?? null },
            });
          }
        }
      }

      const tenant = await tx.tenant.update({
        where: { id: tenantId },
        data: { nextTicketNumber: { increment: 1 } },
      });
      const number = tenant.nextTicketNumber - 1;

      const conversation = await tx.conversation.create({
        data: {
          tenantId,
          number,
          reference: `TK-${number}`,
          subject: input.subject,
          contactId: contact.id,
          priority: (ruleResult.priority as Priority | undefined) ?? input.priority ?? "NORMAL",
          channel,
          status: (ruleResult.status as UpdateConversationInput["status"]) ?? "OPEN",
          assigneeId,
          teamId: ruleResult.teamId ?? assignment.teamId ?? null,
          slaPolicyId: ruleResult.slaPolicyId ?? null,
          externalId: input.externalId ?? null,
          idempotencyKey: input.externalId ? `ext:${input.externalId}` : null,
          tags: ruleResult.tagIds?.length
            ? { connect: ruleResult.tagIds.map((id) => ({ id })) }
            : undefined,
        },
        include,
      });

      await tx.message.create({
        data: {
          tenantId,
          conversationId: conversation.id,
          authorType: "CONTACT",
          contactId: contact.id,
          body: input.body,
        },
      });
      await tx.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: new Date(), version: { increment: 1 } },
      });
      await tx.ticketEvent.create({
        data: {
          tenantId,
          conversationId: conversation.id,
          type: "conversation.created",
          actorId,
          data: {
            channel,
            rules: ruleResult.applied,
            assigneeId,
            assignmentReason,
          } as Prisma.InputJsonValue,
        },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "conversation.created",
        targetType: "Conversation",
        targetId: conversation.id,
      });
      await this.webhooks.enqueue(tx, tenantId, "conversation.created", { conversation });
      return conversation;
    });

    this.realtime.emitToTenant(tenantId, SOCKET_EVENTS.CONVERSATION_NEW, created);
    return created;
  }

  async update(
    tenantId: string,
    id: string,
    actor: JwtClaims,
    input: UpdateConversationInput
  ): Promise<ConversationRecord> {
    const updated = await this.ctx.run(tenantId, async (tx) => {
      const before = await this.load(tx, tenantId, id);
      const now = new Date();
      const data: Prisma.ConversationUncheckedUpdateInput = { version: { increment: 1 } };
      const metadata = { ...((before.metadata as Record<string, unknown> | null) ?? {}) };
      if (input.status === "PENDING" && before.status !== "PENDING") {
        metadata.slaPausedAt = now.toISOString();
      } else if (input.status && input.status !== "PENDING" && before.status === "PENDING") {
        const pauseMs = metadata.slaPausedAt
          ? now.getTime() - new Date(String(metadata.slaPausedAt)).getTime()
          : 0;
        metadata.slaPausedTotalMs = Number(metadata.slaPausedTotalMs ?? 0) + Math.max(0, pauseMs);
        delete metadata.slaPausedAt;
      }
      data.metadata = metadata as Prisma.InputJsonValue;

      if (input.priority) data.priority = input.priority;
      if (input.assigneeId !== undefined) data.assigneeId = input.assigneeId;
      if (input.teamId !== undefined) data.teamId = input.teamId;
      if (input.snoozeUntil !== undefined) {
        data.snoozeUntil = input.snoozeUntil ? new Date(input.snoozeUntil) : null;
      }

      if (input.status) {
        data.status = input.status;
        if (input.status === "RESOLVED") {
          data.resolvedAt = now;
          data.closedAt = null;
        } else if (input.status === "CLOSED") {
          data.closedAt = now;
          data.resolvedAt = before.resolvedAt ?? now;
        } else {
          if (before.resolvedAt && !before.reopenedAt) data.reopenedAt = now;
          data.resolvedAt = null;
          data.closedAt = null;
        }
      }

      if (input.tagIds) {
        await tx.conversation.update({
          where: { id },
          data: { tags: { set: input.tagIds.map((tagId) => ({ id: tagId })) } },
        });
      }

      const conversation = await tx.conversation.update({ where: { id }, data, include });

      await tx.ticketEvent.create({
        data: {
          tenantId,
          conversationId: id,
          type: input.status ? `status.${input.status.toLowerCase()}` : "conversation.updated",
          actorId: actorUserId(actor.sub),
          data: { changes: input } as Prisma.InputJsonValue,
        },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId: actorUserId(actor.sub),
        action: "conversation.updated",
        targetType: "Conversation",
        targetId: id,
        metadata: input as Record<string, unknown>,
      });
      await this.webhooks.enqueue(tx, tenantId, "conversation.updated", { conversation });
      return conversation;
    });

    this.realtime.emitToTenant(tenantId, SOCKET_EVENTS.CONVERSATION_UPDATED, updated);
    return updated;
  }

  async assignToMe(tenantId: string, id: string, actor: JwtClaims): Promise<ConversationRecord> {
    return this.update(tenantId, id, actor, { assigneeId: actor.sub });
  }

  async merge(tenantId: string, primaryId: string, duplicateIds: string[], actor: JwtClaims) {
    if (!duplicateIds.length || duplicateIds.includes(primaryId)) {
      throw new BadRequestException("Choose at least one different duplicate");
    }
    return this.ctx.run(tenantId, async (tx) => {
      const primary = await this.load(tx, tenantId, primaryId);
      for (const id of duplicateIds) {
        const duplicate = await this.load(tx, tenantId, id);
        await tx.message.updateMany({
          where: { tenantId, conversationId: id },
          data: { conversationId: primaryId },
        });
        await tx.ticketEvent.updateMany({
          where: { tenantId, conversationId: id },
          data: { conversationId: primaryId },
        });
        await tx.draft.deleteMany({ where: { tenantId, conversationId: id } });
        await this.audit.record(tx, {
          tenantId,
          actorId: actorUserId(actor.sub),
          action: "conversation.merged",
          targetType: "Conversation",
          targetId: primaryId,
          metadata: { merged: id, reference: duplicate.reference },
        });
        await tx.conversation.delete({ where: { id } });
      }
      const result = await this.load(tx, tenantId, primaryId);
      await this.audit.record(tx, {
        tenantId,
        actorId: actorUserId(actor.sub),
        action: "conversation.merge.completed",
        targetType: "Conversation",
        targetId: primaryId,
        metadata: { primary: primary.reference, duplicates: duplicateIds },
      });
      return result;
    });
  }

  async bulk(
    tenantId: string,
    ids: string[],
    actor: JwtClaims,
    input: UpdateConversationInput
  ): Promise<number> {
    return this.ctx.run(tenantId, async (tx) => {
      let count = 0;
      for (const id of ids) {
        try {
          await this.updateInTx(tx, tenantId, id, actor, input);
          count += 1;
        } catch {
          // skip rows the actor cannot access
        }
      }
      return count;
    });
  }

  /** Used by bulk operations that already own a transaction. */
  private async updateInTx(
    tx: TenantTx,
    tenantId: string,
    id: string,
    actor: JwtClaims,
    input: UpdateConversationInput
  ): Promise<void> {
    const data: Prisma.ConversationUncheckedUpdateInput = { version: { increment: 1 } };
    if (input.status) data.status = input.status;
    if (input.priority) data.priority = input.priority;
    if (input.assigneeId !== undefined) data.assigneeId = input.assigneeId;
    const exists = await tx.conversation.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!exists) throw new NotFoundException();
    await tx.conversation.update({ where: { id }, data });
    await this.audit.record(tx, {
      tenantId,
      actorId: actorUserId(actor.sub),
      action: "conversation.bulk_updated",
      targetType: "Conversation",
      targetId: id,
      metadata: input as Record<string, unknown>,
    });
  }
}
