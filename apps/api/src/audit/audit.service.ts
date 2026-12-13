import { Injectable } from "@nestjs/common";
import type { Prisma } from "../generated/prisma/client.js";
import type { TenantTx } from "../prisma/tenant-context.js";

@Injectable()
export class AuditService {
  async record(
    tx: TenantTx,
    data: {
      tenantId: string;
      actorId?: string | null;
      action: string;
      targetType?: string;
      targetId?: string;
      metadata?: Record<string, unknown>;
      ip?: string;
    }
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        tenantId: data.tenantId,
        actorId: data.actorId ?? null,
        action: data.action,
        targetType: data.targetType ?? null,
        targetId: data.targetId ?? null,
        metadata: (data.metadata ?? {}) as Prisma.InputJsonValue,
        ip: data.ip ?? null,
      },
    });
  }
}
