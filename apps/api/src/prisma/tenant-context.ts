import { Injectable } from "@nestjs/common";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "./prisma.service.js";

export type TenantTx = Prisma.TransactionClient;

/**
 * Every tenant-scoped database operation runs inside a transaction that sets
 * the transaction-local `app.current_tenant_id`. PostgreSQL RLS then rejects
 * any row from another tenant — isolation is enforced by the database itself.
 */
@Injectable()
export class TenantContext {
  constructor(private readonly prisma: PrismaService) {}

  async run<T>(tenantId: string, work: (tx: TenantTx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      return work(tx);
    });
  }
}
