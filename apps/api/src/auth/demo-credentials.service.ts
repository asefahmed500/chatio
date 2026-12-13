import { Injectable, OnModuleInit, NotFoundException } from "@nestjs/common";
import * as argon2 from "argon2";
import { loadEnv } from "../config/env.js";
import { AdminPrismaService } from "../prisma/prisma.service.js";

const env = loadEnv();

export interface DemoCredential {
  email: string;
  password: string;
  name: string;
  role: "OWNER" | "ADMIN" | "AGENT";
  tenantName: string;
  tenantSlug: string;
}

@Injectable()
export class DemoCredentialsService implements OnModuleInit {
  constructor(private readonly admin: AdminPrismaService) {}

  async onModuleInit(): Promise<void> {
    if (env.ENABLE_DEMO_LOGIN) await this.seedAll().catch(() => undefined);
  }

  private assertEnabled(): void {
    if (!env.ENABLE_DEMO_LOGIN) {
      throw new NotFoundException("Demo logins are disabled on this server");
    }
  }

  async list(): Promise<{ enabled: boolean; credentials: DemoCredential[] }> {
    this.assertEnabled();
    const tenants = await this.admin.tenant.findMany({
      select: { settings: true },
    });
    const credentials = tenants.flatMap((tenant) => {
      const stored = (tenant.settings as Record<string, unknown> | null)?.demoCredentials;
      return Array.isArray(stored) ? (stored as DemoCredential[]) : [];
    });
    return { enabled: true, credentials };
  }

  async seedAll(): Promise<DemoCredential[]> {
    this.assertEnabled();
    const tenants = await this.admin.tenant.findMany();
    const all: DemoCredential[] = [];
    for (const tenant of tenants) {
      all.push(...(await this.seedForTenant(tenant.id, tenant.name, tenant.slug)));
    }
    return all;
  }

  async seedForTenant(tenantId: string, tenantName: string, slug: string): Promise<DemoCredential[]> {
    const specs: Array<{ key: string; name: string; role: DemoCredential["role"]; password: string }> = [
      { key: "owner", name: `${tenantName} Owner`, role: "OWNER", password: "Owner@12345" },
      { key: "admin", name: "Support Admin", role: "ADMIN", password: "Admin@12345" },
      { key: "agent", name: "Support Agent", role: "AGENT", password: "Agent@12345" },
    ];

    const credentials: DemoCredential[] = [];
    for (const spec of specs) {
      const email = `${spec.key}@${slug}.demo`;
      let user = await this.admin.user.findUnique({ where: { email } });
      if (!user) {
        user = await this.admin.user.create({
          data: { email, name: spec.name, passwordHash: await argon2.hash(spec.password) },
        });
      }
      const existing = await this.admin.membership.findUnique({
        where: { tenantId_userId: { tenantId, userId: user.id } },
      });
      if (!existing) {
        await this.admin.membership.create({
          data: { tenantId, userId: user.id, role: spec.role },
        });
      }
      credentials.push({
        email,
        password: spec.password,
        name: spec.name,
        role: spec.role,
        tenantName,
        tenantSlug: slug,
      });
    }

    const tenant = await this.admin.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant.settings as Record<string, unknown> | null) ?? {};
    await this.admin.tenant.update({
      where: { id: tenantId },
      data: { settings: { ...settings, demoCredentials: credentials } as never },
    });
    return credentials;
  }
}
