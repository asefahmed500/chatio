import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.js";
import { loadEnv } from "../config/env.js";
import { MailerService } from "../email/mailer.service.js";
import { WebhooksService } from "../webhooks/webhooks.service.js";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { TenantContext } from "../prisma/tenant-context.js";
import { RealtimeGateway } from "../realtime/realtime.gateway.js";

const env = loadEnv();

@Injectable()
export class CsatService {
  private readonly logger = new Logger(CsatService.name);
  private sending = false;

  constructor(
    private readonly admin: AdminPrismaService,
    private readonly ctx: TenantContext,
    private readonly realtime: RealtimeGateway,
    private readonly mailer: MailerService,
    private readonly webhooks: WebhooksService
  ) {}

  private sign(payload: string): string {
    return createHmac("sha256", env.JWT_SECRET).update(payload).digest("base64url");
  }

  /** Stateless, one-time-per-ticket survey link — no customer login required. */
  createToken(tenantId: string, conversationId: string): string {
    return `${conversationId}.${this.sign(`${tenantId}:${conversationId}`)}`;
  }

  private async resolve(token: string) {
    const [conversationId, signature] = token.split(".");
    if (!conversationId || !signature) throw new BadRequestException("Invalid survey link");
    const conversation = await this.admin.conversation.findUnique({
      where: { id: conversationId },
      include: { tenant: { select: { name: true } }, contact: { select: { name: true } } },
    });
    if (!conversation) throw new BadRequestException("Invalid survey link");
    const expected = this.sign(`${conversation.tenantId}:${conversationId}`);
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new BadRequestException("Invalid survey link");
    }
    return conversation;
  }

  async survey(token: string) {
    const conversation = await this.resolve(token);
    const existing = await this.admin.csatResponse.findUnique({
      where: {
        tenantId_conversationId: {
          tenantId: conversation.tenantId,
          conversationId: conversation.id,
        },
      },
    });
    return {
      subject: conversation.subject,
      company: conversation.tenant.name,
      contact: conversation.contact.name,
      alreadyAnswered: Boolean(existing),
      rating: existing?.rating ?? null,
      comment: existing?.comment ?? null,
    };
  }

  async submit(token: string, rating: number, comment?: string) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException("Rating must be between 1 and 5");
    }
    const conversation = await this.resolve(token);
    const tenantId = conversation.tenantId;
    await this.ctx.run(tenantId, async (tx) => {
      const existing = await tx.csatResponse.findUnique({
        where: { tenantId_conversationId: { tenantId, conversationId: conversation.id } },
      });
      if (existing) throw new BadRequestException("This survey was already answered");
      await tx.csatResponse.create({
        data: {
          tenantId,
          conversationId: conversation.id,
          contactId: conversation.contactId,
          rating,
          comment: comment ?? null,
        },
      });
      await tx.ticketEvent.create({
        data: {
          tenantId,
          conversationId: conversation.id,
          type: "csat.received",
          data: { rating } as Prisma.InputJsonValue,
        },
      });
      await this.webhooks.enqueue(tx, tenantId, "csat.received", {
        conversationId: conversation.id,
        rating,
      });
    });
    this.realtime.emitToTenant(tenantId, "csat:received", {
      conversationId: conversation.id,
      rating,
    });
    return { saved: true };
  }

  /** Emails one survey after resolution, with a configurable delay (default 24h). */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async sendSurveys(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    try {
      const candidates = await this.admin.conversation.findMany({
        where: { status: { in: ["RESOLVED", "CLOSED"] }, resolvedAt: { not: null } },
        include: {
          contact: { select: { email: true, name: true } },
          tenant: { select: { settings: true } },
        },
        take: 500,
      });
      for (const conversation of candidates) {
        const delayHours =
          (conversation.tenant.settings as Record<string, unknown>).csatDelayHours ??
          env.CSAT_DELAY_HOURS;
        const due = conversation.resolvedAt!.getTime() + Number(delayHours) * 3_600_000;
        if (Date.now() < due || !conversation.contact.email) continue;

        const alreadySent = await this.admin.ticketEvent.findFirst({
          where: {
            tenantId: conversation.tenantId,
            conversationId: conversation.id,
            type: "csat.sent",
          },
          select: { id: true },
        });
        if (alreadySent) continue;

        const token = this.createToken(conversation.tenantId, conversation.id);
        const url = `${env.CORS_ORIGIN}/survey/${token}`;
        try {
          const sent = await this.mailer.send({
            tenantId: conversation.tenantId,
            to: conversation.contact.email,
            subject: `How did we do with ${conversation.reference}?`,
            text: `Hi ${conversation.contact.name},\n\nPlease rate your support experience: ${url}\n\nThank you.`,
            messageId: `<csat-${conversation.id}@chatio.local>`,
          });
          if (!sent) continue;
        } catch (error) {
          this.logger.warn(`CSAT email failed: ${error instanceof Error ? error.message : String(error)}`);
          continue;
        }
        await this.ctx.run(conversation.tenantId, (tx) =>
          tx.ticketEvent.create({
            data: {
              tenantId: conversation.tenantId,
              conversationId: conversation.id,
              type: "csat.sent",
              data: { url } as Prisma.InputJsonValue,
            },
          })
        );
      }
    } finally {
      this.sending = false;
    }
  }
}
