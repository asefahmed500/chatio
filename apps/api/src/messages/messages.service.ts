import { ConflictException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { createMessageSchema, type CreateMessageInput } from "@supportinbox/shared";
import type { Prisma } from "../generated/prisma/client.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { AuditService } from "../audit/audit.service.js";
import { MailerService } from "../email/mailer.service.js";
import { WebhooksService } from "../webhooks/webhooks.service.js";
import { actorUserId } from "../common/actor.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { RealtimeGateway } from "../realtime/realtime.gateway.js";
import { SOCKET_EVENTS } from "../realtime/realtime.decorators.js";
import { TenantContext, type TenantTx } from "../prisma/tenant-context.js";

const messageInclude = {
  author: { select: { id: true, name: true, avatarUrl: true } },
  contact: { select: { id: true, name: true, email: true } },
} satisfies Prisma.MessageInclude;

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    private readonly ctx: TenantContext,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
    private readonly mailer: MailerService,
    private readonly webhooks: WebhooksService
  ) {}

  async list(tenantId: string, conversationId: string, cursor?: string, limit = 60) {
    return this.ctx.run(tenantId, async (tx) => {
      const rows = await tx.message.findMany({
        where: { tenantId, conversationId },
        include: messageInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      const hasMore = rows.length > limit;
      const page = hasMore ? rows.slice(0, limit) : rows;
      return {
        items: page.reverse(),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      };
    });
  }

  async create(
    tenantId: string,
    conversationId: string,
    actor: JwtClaims | null,
    input: CreateMessageInput,
    authorType: "AGENT" | "CONTACT" | "SYSTEM" = "AGENT",
    externalMessageId?: string
  ) {
    const parsed = createMessageSchema.parse(input);
    const result = await this.ctx.run(tenantId, async (tx) => {
      const conversation = await tx.conversation.findFirst({
        where: { id: conversationId, tenantId },
        include: { contact: { select: { email: true } } },
      });
      if (!conversation) throw new NotFoundException("Conversation not found");

      // Collision detection: if another agent changed the thread while this
      // reply was being drafted, refuse to send and make the client review.
      if (parsed.expectedVersion !== undefined && parsed.expectedVersion !== conversation.version) {
        throw new ConflictException(
          "This conversation changed while you were writing. Review the new activity before sending."
        );
      }

      const message = await tx.message.create({
        data: {
          tenantId,
          conversationId,
          authorType,
          authorId: authorType === "AGENT" ? actorUserId(actor?.sub) : null,
          contactId: authorType === "CONTACT" ? conversation.contactId : null,
          body: parsed.body,
          isInternal: parsed.internal,
          externalMessageId: externalMessageId ?? null,
          attachments: (parsed.attachments ?? []) as Prisma.InputJsonValue,
        },
        include: messageInclude,
      });

      const now = new Date();
      const data: Prisma.ConversationUncheckedUpdateInput = {
        lastMessageAt: now,
        version: { increment: 1 },
      };
      if (authorType === "AGENT" && !parsed.internal && !conversation.firstResponseAt) {
        data.firstResponseAt = now;
      }
      if (authorType === "CONTACT" && conversation.status !== "OPEN") {
        data.status = "OPEN";
        data.reopenedAt = conversation.reopenedAt ?? now;
        data.resolvedAt = null;
        data.closedAt = null;
      }
      await tx.conversation.update({ where: { id: conversationId }, data });

      await tx.ticketEvent.create({
        data: {
          tenantId,
          conversationId,
          type: parsed.internal ? "note.added" : "message.sent",
          actorId: actorUserId(actor?.sub),
          data: { messageId: message.id, internal: parsed.internal } as Prisma.InputJsonValue,
        },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId: actorUserId(actor?.sub),
        action: parsed.internal ? "note.created" : "message.created",
        targetType: "Message",
        targetId: message.id,
      });
      const userId = actorUserId(actor?.sub);
      if (userId) {
        await tx.draft.deleteMany({ where: { tenantId, conversationId, userId } });
      }

      if (!parsed.internal) {
        await this.notifyMentions(tx, tenantId, conversationId, parsed.body, actor?.sub);
      }
      await this.webhooks.enqueue(tx, tenantId, "message.created", {
        conversationId,
        message: { id: message.id, body: message.body, internal: message.isInternal },
      });
      return {
        message,
        recipient: conversation.contact?.email ?? null,
        subject: conversation.subject,
        reference: conversation.reference,
      };
    });

    if (authorType === "AGENT" && !parsed.internal && result.recipient) {
      this.mailer
        .sendReply(
          tenantId,
          result.message.id,
          conversationId,
          result.recipient,
          result.subject,
          result.reference,
          parsed.body
        )
        .catch((error) =>
          this.logger.warn(`Could not deliver email reply: ${error instanceof Error ? error.message : String(error)}`)
        );
    }

    this.realtime.emitToTenant(tenantId, SOCKET_EVENTS.MESSAGE_NEW, {
      conversationId,
      message: result.message,
    });
    return result.message;
  }

  async saveDraft(tenantId: string, conversationId: string, userId: string, body: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.draft.upsert({
        where: { conversationId_userId: { conversationId, userId } },
        create: { tenantId, conversationId, userId, body },
        update: { body },
      })
    );
  }

  async drafts(tenantId: string, conversationId: string, userId: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.draft.findUnique({ where: { conversationId_userId: { conversationId, userId } } })
    );
  }

  private async notifyMentions(
    tx: TenantTx,
    tenantId: string,
    conversationId: string,
    body: string,
    actorId?: string
  ): Promise<void> {
    const mentions = [...body.matchAll(/@([\w.-]+@[\w.-]+|[A-Za-z][\w.-]*)/g)].map((m) => m[1]);
    if (!mentions.length) return;
    const users = await tx.user.findMany({
      where: { memberships: { some: { tenantId } } },
      select: { id: true, name: true, email: true },
    });
    const members = await tx.membership.findMany({ where: { tenantId }, select: { userId: true } });
    const memberIds = new Set(members.map((m) => m.userId));
    for (const user of users) {
      if (!memberIds.has(user.id) || user.id === actorId) continue;
      if (!mentions.some((m) => user.name.toLowerCase().includes(m.toLowerCase()) || user.email === m)) {
        continue;
      }
      await this.notifications.createInTx(tx, {
        tenantId,
        userId: user.id,
        type: "mention",
        title: "You were mentioned",
        body: body.slice(0, 200),
        data: { conversationId },
      });
    }
  }
}
