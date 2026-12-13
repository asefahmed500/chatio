import { Injectable } from "@nestjs/common";
import type { Prisma } from "../generated/prisma/client.js";
import { RealtimeGateway } from "../realtime/realtime.gateway.js";
import { SOCKET_EVENTS } from "../realtime/realtime.decorators.js";
import { TenantContext, type TenantTx } from "../prisma/tenant-context.js";

@Injectable()
export class NotificationsService {
  constructor(
    private readonly ctx: TenantContext,
    private readonly realtime: RealtimeGateway
  ) {}

  async createInTx(
    tx: TenantTx,
    data: {
      tenantId: string;
      userId: string;
      type: string;
      title: string;
      body?: string;
      data?: Record<string, unknown>;
    }
  ): Promise<void> {
    const notification = await tx.notification.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        type: data.type,
        title: data.title,
        body: data.body ?? null,
        data: (data.data ?? {}) as Prisma.InputJsonValue,
      },
    });
    this.realtime.emitToUser(data.tenantId, data.userId, SOCKET_EVENTS.NOTIFICATION_NEW, notification);
  }

  async list(tenantId: string, userId: string, limit = 30) {
    return this.ctx.run(tenantId, (tx) =>
      tx.notification.findMany({
        where: { tenantId, userId },
        orderBy: { createdAt: "desc" },
        take: limit,
      })
    );
  }

  async markRead(tenantId: string, userId: string, id: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.notification.updateMany({
        where: { tenantId, userId, id, readAt: null },
        data: { readAt: new Date() },
      })
    );
  }
}
