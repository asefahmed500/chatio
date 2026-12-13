import { Injectable } from "@nestjs/common";
import type { Prisma } from "../generated/prisma/client.js";
import { TenantContext } from "../prisma/tenant-context.js";

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function minutes(a: Date, b: Date): number {
  return Math.max(0, (b.getTime() - a.getTime()) / 60_000);
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly ctx: TenantContext) {}

  async overview(tenantId: string, days = 30) {
    return this.ctx.run(tenantId, async (tx) => {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const [all, recent, csat] = await Promise.all([
        tx.conversation.findMany({
          where: { tenantId },
          select: {
            id: true,
            status: true,
            priority: true,
            channel: true,
            createdAt: true,
            firstResponseAt: true,
            resolvedAt: true,
            closedAt: true,
            reopenedAt: true,
            assigneeId: true,
            slaPolicyId: true,
          },
        }),
        tx.conversation.findMany({
          where: { tenantId, createdAt: { gte: since } },
          select: { id: true, createdAt: true, channel: true, status: true },
        }),
        tx.csatResponse.findMany({
          where: { tenantId, createdAt: { gte: since } },
          select: { rating: true },
        }),
      ]);

      const open = all.filter((c) => c.status === "OPEN" || c.status === "PENDING");
      const resolved = all.filter((c) => c.resolvedAt);
      const frt = all
        .filter((c) => c.firstResponseAt)
        .map((c) => minutes(c.createdAt, c.firstResponseAt!));
      const resolution = resolved.map((c) => minutes(c.createdAt, c.resolvedAt!));
      const csatPositive = csat.filter((r) => r.rating >= 4).length;

      const aging = { d0_2: 0, d3_7: 0, d8_30: 0, d30plus: 0 };
      for (const c of open) {
        const ageDays = (Date.now() - c.createdAt.getTime()) / 86_400_000;
        if (ageDays <= 2) aging.d0_2 += 1;
        else if (ageDays <= 7) aging.d3_7 += 1;
        else if (ageDays <= 30) aging.d8_30 += 1;
        else aging.d30plus += 1;
      }

      const byDay: Record<string, number> = {};
      for (const c of recent) {
        const key = c.createdAt.toISOString().slice(0, 10);
        byDay[key] = (byDay[key] ?? 0) + 1;
      }

      const byStatus = {
        OPEN: all.filter((c) => c.status === "OPEN").length,
        PENDING: all.filter((c) => c.status === "PENDING").length,
        RESOLVED: all.filter((c) => c.status === "RESOLVED").length,
        CLOSED: all.filter((c) => c.status === "CLOSED").length,
      };
      const byChannel = recent.reduce<Record<string, number>>((acc, c) => {
        acc[c.channel] = (acc[c.channel] ?? 0) + 1;
        return acc;
      }, {});

      return {
        totals: { all: all.length, open: open.length, resolved: resolved.length },
        byStatus,
        byChannel,
        frtMedianMinutes: median(frt),
        frtP90Minutes: percentile(frt, 0.9),
        resolutionMedianMinutes: median(resolution),
        resolutionP90Minutes: percentile(resolution, 0.9),
        reopenRate: resolved.length
          ? Math.round((all.filter((c) => c.reopenedAt).length / resolved.length) * 1000) / 10
          : 0,
        csat: {
          score: csat.length ? Math.round((csatPositive / csat.length) * 100) : null,
          responses: csat.length,
        },
        backlogAging: aging,
        volumeByDay: byDay,
        periodDays: days,
      };
    });
  }
}

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)];
}
