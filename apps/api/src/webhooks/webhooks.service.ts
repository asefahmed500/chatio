import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { createHmac, randomBytes } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.js";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { TenantContext, type TenantTx } from "../prisma/tenant-context.js";

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  private running = false;

  constructor(
    private readonly admin: AdminPrismaService,
    private readonly ctx: TenantContext
  ) {}

  async create(tenantId: string, url: string, events: string[]) {
    const secret = `whsec_${randomBytes(24).toString("hex")}`;
    const endpoint = await this.ctx.run(tenantId, (tx) =>
      tx.webhookEndpoint.create({ data: { tenantId, url, secret, events } })
    );
    return { id: endpoint.id, url: endpoint.url, events: endpoint.events, secret };
  }

  list(tenantId: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.webhookEndpoint.findMany({
        where: { tenantId, active: true },
        select: { id: true, url: true, events: true, active: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      })
    );
  }

  async remove(tenantId: string, id: string) {
    await this.ctx.run(tenantId, (tx) =>
      tx.webhookEndpoint.delete({ where: { id, tenantId } })
    );
    return { removed: true };
  }

  /** Called inside the same transaction as the originating event — no lost deliveries. */
  async enqueue(tx: TenantTx, tenantId: string, event: string, payload: unknown): Promise<void> {
    const endpoints = await tx.webhookEndpoint.findMany({
      where: { tenantId, active: true, events: { has: event } },
      select: { id: true },
    });
    if (!endpoints.length) return;
    const body = JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue;
    await tx.webhookDelivery.createMany({
      data: endpoints.map((endpoint) => ({
        tenantId,
        endpointId: endpoint.id,
        event,
        payload: body,
        nextAttemptAt: new Date(),
      })),
    });
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  async deliver(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const due = await this.admin.webhookDelivery.findMany({
        where: { status: "PENDING", nextAttemptAt: { lte: new Date() } },
        take: 100,
        include: { endpoint: { select: { tenantId: true, url: true, secret: true } } },
      });
      for (const delivery of due) {
        await this.attempt(delivery.id, delivery.tenantId, delivery.endpoint.url, delivery.endpoint.secret, delivery.event, delivery.payload, delivery.attempts);
      }
    } finally {
      this.running = false;
    }
  }

  private async attempt(
    id: string,
    tenantId: string,
    url: string,
    secret: string,
    event: string,
    payload: unknown,
    attempts: number
  ): Promise<void> {
    const body = JSON.stringify(payload);
    const signature = createHmac("sha256", secret).update(body).digest("hex");
    let statusCode = 0;
    let success = false;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-ChatIO-Event": event,
          "X-ChatIO-Signature": `sha256=${signature}`,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      statusCode = response.status;
      success = response.ok;
    } catch (error) {
      this.logger.warn(`Webhook ${id} failed: ${error instanceof Error ? error.message : String(error)}`);
    }

    await this.ctx.run(tenantId, (tx) =>
      tx.webhookDelivery.update({
        where: { id },
        data: {
          attempts: { increment: 1 },
          responseCode: statusCode || null,
          status: success ? "DELIVERED" : attempts + 1 >= 5 ? "FAILED" : "PENDING",
          nextAttemptAt: success || attempts + 1 >= 5 ? null : new Date(Date.now() + 2 ** (attempts + 1) * 30_000),
        },
      })
    );
  }
}
