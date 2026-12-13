import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import type { Prisma } from "../generated/prisma/client.js";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { TenantContext, type TenantTx } from "../prisma/tenant-context.js";
import { businessMinutesBetween, type BusinessHours } from "./business-time.js";
import { RealtimeGateway } from "../realtime/realtime.gateway.js";

@Injectable()
export class SlaService {
  private readonly logger = new Logger(SlaService.name);
  private running = false;

  constructor(
    private readonly admin: AdminPrismaService,
    private readonly ctx: TenantContext,
    private readonly realtime: RealtimeGateway
  ) {}

  /** Minute-level scan: 75% = at risk, 100% = breached. One alert per stage. */
  @Cron(CronExpression.EVERY_MINUTE)
  async scan(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const tenants = await this.admin.tenant.findMany({ select: { id: true } });
      for (const tenant of tenants) {
        await this.ctx.run(tenant.id, (tx) => this.scanTenant(tx, tenant.id));
      }
    } catch (error) {
      this.logger.error("SLA scan failed", error instanceof Error ? error.stack : String(error));
    } finally {
      this.running = false;
    }
  }

  private async scanTenant(tx: TenantTx, tenantId: string): Promise<void> {
    const conversations = await tx.conversation.findMany({
      where: {
        tenantId,
        status: { in: ["OPEN", "PENDING"] },
        slaPolicyId: { not: null },
      },
      include: {
        slaPolicy: true,
        tenant: { select: { timezone: true, settings: true } },
      },
    });
    const now = new Date();

    for (const conversation of conversations) {
      const policy = conversation.slaPolicy;
      if (!policy) continue;
      const started = conversation.firstResponseAt ?? conversation.createdAt;
      const targetMinutes = conversation.firstResponseAt
        ? policy.resolutionMinutes
        : policy.firstResponseMinutes;
      const tenantSettings = conversation.tenant.settings as Record<string, unknown>;
      const hours = (tenantSettings.businessHours ?? {
        days: [1, 2, 3, 4, 5],
        start: "09:00",
        end: "17:00",
      }) as BusinessHours;
      const elapsedMinutes = policy.businessHoursOnly
        ? businessMinutesBetween(started, now, conversation.tenant.timezone, hours)
        : (now.getTime() - started.getTime()) / 60_000;
      const metadata = conversation.metadata as Record<string, unknown>;
      const pausedMs =
        Number(metadata.slaPausedTotalMs ?? 0) +
        (metadata.slaPausedAt ? now.getTime() - new Date(String(metadata.slaPausedAt)).getTime() : 0);
      const progress = (elapsedMinutes * 60_000 - pausedMs) / (targetMinutes * 60_000);
      const stage = progress >= 1 ? "breached" : progress >= 0.75 ? "at_risk" : null;
      if (!stage) continue;

      const eventType = `sla.${stage}`;
      const existing = await tx.ticketEvent.findFirst({
        where: { tenantId, conversationId: conversation.id, type: eventType },
        select: { id: true },
      });
      if (existing) continue;

      await tx.ticketEvent.create({
        data: {
          tenantId,
          conversationId: conversation.id,
          type: eventType,
          data: { progress: Math.round(progress * 100), targetMinutes } as Prisma.InputJsonValue,
        },
      });

      const recipients: string[] = [];
      if (conversation.assigneeId) recipients.push(conversation.assigneeId);
      const admins = await tx.membership.findMany({
        where: { tenantId, role: { in: ["OWNER", "ADMIN"] } },
        select: { userId: true },
      });
      for (const admin of admins) if (!recipients.includes(admin.userId)) recipients.push(admin.userId);

      for (const userId of recipients) {
        await tx.notification.create({
          data: {
            tenantId,
            userId,
            type: eventType,
            title: stage === "breached" ? "SLA breached" : "SLA at risk",
            body: `${conversation.reference} — ${conversation.subject}`,
            data: { conversationId: conversation.id },
          },
        });
        this.realtime.emitToUser(tenantId, userId, "notification:new", {
          type: eventType,
          conversationId: conversation.id,
        });
      }
    }
  }
}
