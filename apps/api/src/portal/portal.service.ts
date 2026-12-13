import { BadRequestException, Injectable } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { loadEnv } from "../config/env.js";
import { ConversationsService } from "../conversations/conversations.service.js";
import { MailerService } from "../email/mailer.service.js";
import { MessagesService } from "../messages/messages.service.js";
import { AdminPrismaService } from "../prisma/prisma.service.js";

const env = loadEnv();

interface PortalClaims {
  tenantId: string;
  contactId: string;
}

@Injectable()
export class PortalService {
  constructor(
    private readonly admin: AdminPrismaService,
    private readonly mailer: MailerService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService
  ) {}

  private sign(payload: string): string {
    return createHmac("sha256", env.JWT_SECRET).update(payload).digest("base64url");
  }

  createToken(tenantId: string, contactId: string): string {
    const payload = `${tenantId}:${contactId}`;
    return `${Buffer.from(payload).toString("base64url")}.${this.sign(payload)}`;
  }

  private verify(token: string): PortalClaims {
    const [encoded, signature] = token.split(".");
    if (!encoded || !signature) throw new BadRequestException("Invalid portal link");
    const payload = Buffer.from(encoded, "base64url").toString("utf8");
    const expected = this.sign(payload);
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new BadRequestException("Invalid portal link");
    }
    const [tenantId, contactId] = payload.split(":");
    if (!tenantId || !contactId) throw new BadRequestException("Invalid portal link");
    return { tenantId, contactId };
  }

  async requestLink(email: string) {
    const matches = await this.admin.contact.findMany({
      where: { email },
      select: { id: true, tenantId: true, name: true },
      take: 20,
    });
    for (const contact of matches) {
      const token = this.createToken(contact.tenantId, contact.id);
      const path = `/portal/${token}`;
      try {
        await this.mailer.send({
          tenantId: contact.tenantId,
          to: email,
          subject: "Your support portal link",
          text: `Hi ${contact.name},\n\nOpen your tickets here: ${env.CORS_ORIGIN}${path}\n\nYou can reply and track status without signing in.`,
          messageId: `<portal-${contact.id}@chatio.local>`,
        });
      } catch {
        // Mail is optional; the link is still returned for gateways that deliver it themselves.
      }
    }
    return { sent: true, matches: matches.length };
  }

  async overview(token: string) {
    const { tenantId, contactId } = this.verify(token);
    const contact = await this.admin.contact.findFirst({
      where: { id: contactId, tenantId },
      select: { name: true, email: true },
    });
    if (!contact) throw new BadRequestException("Invalid portal link");
    const conversations = await this.admin.conversation.findMany({
      where: { tenantId, contactId },
      orderBy: { lastMessageAt: "desc" },
      select: {
        id: true, reference: true, subject: true, status: true, priority: true,
        createdAt: true, resolvedAt: true,
      },
      take: 100,
    });
    return { contact, conversations };
  }

  async conversation(token: string, conversationId: string) {
    const { tenantId, contactId } = this.verify(token);
    const conversation = await this.admin.conversation.findFirst({
      where: { id: conversationId, tenantId, contactId },
      include: {
        messages: {
          where: { isInternal: false },
          orderBy: { createdAt: "asc" },
          select: { id: true, body: true, authorType: true, createdAt: true },
        },
      },
    });
    if (!conversation) throw new BadRequestException("Ticket not found");
    return conversation;
  }

  reply(token: string, conversationId: string, body: string) {
    const { tenantId } = this.verify(token);
    return this.messages.create(tenantId, conversationId, null, { body, internal: false }, "CONTACT");
  }

  async create(token: string, subject: string, body: string) {
    const { tenantId, contactId } = this.verify(token);
    const contact = await this.admin.contact.findFirst({
      where: { id: contactId, tenantId },
      select: { name: true, email: true },
    });
    if (!contact) throw new BadRequestException("Invalid portal link");
    return this.conversations.create(
      tenantId,
      null,
      {
        subject,
        body,
        contactId,
        contactName: contact.name,
        ...(contact.email ? { contactEmail: contact.email } : {}),
      },
      "PORTAL"
    );
  }
}
