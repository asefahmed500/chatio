import { Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { nanoid } from "nanoid";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { TenantContext } from "../prisma/tenant-context.js";
import { AuditService } from "../audit/audit.service.js";

export interface ResolvedApiKey {
  id: string;
  tenantId: string;
  scopes: string[];
}

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly admin: AdminPrismaService,
    private readonly ctx: TenantContext,
    private readonly audit: AuditService
  ) {}

  async create(tenantId: string, actorId: string, name: string, scopes: string[]) {
    const secret = `si_${randomBytes(24).toString("base64url")}`;
    const keyHash = createHash("sha256").update(secret).digest("hex");
    const key = await this.ctx.run(tenantId, async (tx) => {
      const created = await tx.apiKey.create({
        data: {
          tenantId,
          name,
          keyHash,
          prefix: secret.slice(0, 12),
          scopes,
        },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "api_key.created",
        targetType: "ApiKey",
        targetId: created.id,
        metadata: { name, scopes },
      });
      return created;
    });
    return { id: key.id, name: key.name, key: secret, scopes: key.scopes, createdAt: key.createdAt };
  }

  list(tenantId: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.apiKey.findMany({
        where: { tenantId, revokedAt: null },
        select: { id: true, name: true, prefix: true, scopes: true, lastUsedAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      })
    );
  }

  async revoke(tenantId: string, actorId: string, id: string) {
    await this.ctx.run(tenantId, async (tx) => {
      await tx.apiKey.update({ where: { id, tenantId }, data: { revokedAt: new Date() } });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "api_key.revoked",
        targetType: "ApiKey",
        targetId: id,
      });
    });
    return { revoked: true };
  }

  async resolve(token: string): Promise<ResolvedApiKey> {
    const keyHash = createHash("sha256").update(token).digest("hex");
    const key = await this.admin.apiKey.findUnique({ where: { keyHash } });
    if (!key || key.revokedAt || (key.expiresAt && key.expiresAt < new Date())) {
      throw new UnauthorizedException("Invalid or expired API key");
    }
    await this.admin.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
    return { id: key.id, tenantId: key.tenantId, scopes: key.scopes };
  }

  has(key: ResolvedApiKey, scope: string): boolean {
    return key.scopes.includes(scope);
  }
}
