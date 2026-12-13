import { Injectable } from "@nestjs/common";
import { ConversationsService } from "../conversations/conversations.service.js";
import { MessagesService } from "../messages/messages.service.js";
import { TenantContext } from "../prisma/tenant-context.js";

export interface InboundPayload {
  subject: string;
  body: string;
  contactName: string;
  contactEmail?: string;
  externalId?: string;
  /** RFC 2822 threading headers from an email gateway. */
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  channel?: "EMAIL" | "WEBHOOK" | "API" | "MCP";
  attachments?: Array<{ name: string; url: string; size: number; mimeType: string }>;
}

@Injectable()
export class InboundService {
  constructor(
    private readonly ctx: TenantContext,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService
  ) {}

  /**
   * Single intake pipeline for email gateways, webhooks and external systems.
   * Threading order: externalId → our own Message-ID chain → ticket ID in subject → new ticket.
   */
  async ingest(tenantId: string, payload: InboundPayload) {
    // Idempotency: an email gateway may redeliver the same Message-ID.
    const messageId = payload.messageId;
    if (messageId) {
      const delivered = await this.ctx.run(tenantId, (tx) =>
        tx.message.findUnique({
          where: {
            tenantId_externalMessageId: { tenantId, externalMessageId: messageId },
          },
          select: { conversationId: true },
        })
      );
      if (delivered) {
        return {
          conversation: await this.conversations.get(tenantId, delivered.conversationId),
          message: null,
          threaded: true,
          duplicate: true,
        };
      }
    }

    const ids = [payload.messageId, payload.inReplyTo, ...(payload.references ?? [])].filter(
      (v): v is string => Boolean(v)
    );

    const existing = await this.ctx.run(tenantId, async (tx) => {
      if (payload.externalId) {
        const byExternal = await tx.conversation.findFirst({
          where: { tenantId, externalId: payload.externalId },
        });
        if (byExternal) return byExternal;
      }
      if (ids.length) {
        const message = await tx.message.findFirst({
          where: { tenantId, externalMessageId: { in: ids } },
          select: { conversationId: true },
        });
        if (message) {
          return tx.conversation.findFirst({
            where: { id: message.conversationId, tenantId },
          });
        }
      }
      const match = payload.subject.match(/#TK-(\d+)/);
      if (match) {
        return tx.conversation.findFirst({
          where: { tenantId, number: Number(match[1]) },
        });
      }
      return null;
    });

    if (existing) {
      const message = await this.messages.create(
        tenantId,
        existing.id,
        null,
        {
          body: payload.body,
          internal: false,
          ...(payload.attachments?.length ? { attachments: payload.attachments } : {}),
        },
        "CONTACT",
        payload.messageId
      );
      const updated = await this.conversations.get(tenantId, existing.id);
      return { conversation: updated, message, threaded: true };
    }

    const conversation = await this.conversations.create(
      tenantId,
      null,
      {
        subject: payload.subject,
        body: payload.body,
        contactName: payload.contactName,
        contactEmail: payload.contactEmail,
        externalId: payload.externalId,
      },
      payload.channel ?? "WEBHOOK"
    );
    const last = await this.ctx.run(tenantId, (tx) =>
      tx.message.findFirst({
        where: { tenantId, conversationId: conversation.id },
        orderBy: { createdAt: "desc" },
      })
    );
    if (last && (payload.messageId || payload.attachments?.length)) {
      await this.ctx.run(tenantId, (tx) =>
        tx.message.update({
          where: { id: last.id },
          data: {
            ...(payload.messageId ? { externalMessageId: payload.messageId } : {}),
            ...(payload.attachments?.length
              ? { attachments: payload.attachments as never }
              : {}),
          },
        })
      );
    }
    return { conversation, message: last, threaded: false };
  }
}
