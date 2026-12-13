import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { LoginInput, RegisterInput, SessionUser } from "@supportinbox/shared";
import * as argon2 from "argon2";
import { randomUUID } from "node:crypto";
import { loadEnv } from "../config/env.js";
import { RulesEngine } from "../automation/rules.engine.js";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { DemoCredentialsService } from "./demo-credentials.service.js";
import { TenantContext } from "../prisma/tenant-context.js";
import type { JwtClaims } from "./jwt-claims.js";

const env = loadEnv();

@Injectable()
export class AuthService {
  constructor(
    private readonly admin: AdminPrismaService,
    private readonly tenantContext: TenantContext,
    private readonly jwt: JwtService,
    private readonly demo: DemoCredentialsService
  ) {}

  async register(input: RegisterInput): Promise<{ token: string; refreshToken: string; user: SessionUser }> {
    const existing = await this.admin.tenant.findUnique({ where: { slug: input.slug } });
    if (existing) throw new ConflictException("That workspace URL is already taken");

    const existingUser = await this.admin.user.findUnique({ where: { email: input.email } });
    if (existingUser) throw new ConflictException("An account with that email already exists");

    const passwordHash = await argon2.hash(input.password);
    const membershipId = randomUUID();

    const result = await this.admin.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: input.email, name: input.name, passwordHash },
      });
      const tenant = await tx.tenant.create({
        data: {
          name: input.tenantName,
          slug: input.slug,
          nextTicketNumber: 1,
          slaPolicies: {
            create: [
              {
                name: "Urgent — 1h first response",
                priority: "URGENT",
                firstResponseMinutes: 60,
                resolutionMinutes: 480,
              },
              {
                name: "High — 4h first response",
                priority: "HIGH",
                firstResponseMinutes: 240,
                resolutionMinutes: 1440,
              },
              {
                name: "Normal — 1 business day",
                priority: "NORMAL",
                firstResponseMinutes: 480,
                resolutionMinutes: 2880,
              },
              {
                name: "Low — 2 business days",
                priority: "LOW",
                firstResponseMinutes: 960,
                resolutionMinutes: 5760,
              },
            ],
          },
          tags: {
            create: [
              { name: "bug", color: "#ef4444" },
              { name: "billing", color: "#f59e0b" },
              { name: "question", color: "#3b82f6" },
              { name: "feature-request", color: "#8b5cf6" },
            ],
          },
          automationRules: { create: RulesEngine.defaultRules() },
        },
      });
      await tx.membership.create({
        data: { id: membershipId, tenantId: tenant.id, userId: user.id, role: "OWNER" },
      });
      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorId: user.id,
          action: "tenant.created",
          targetType: "Tenant",
          targetId: tenant.id,
        },
      });
      return { user, tenant };
    });

    await this.demo.seedForTenant(result.tenant.id, result.tenant.name, result.tenant.slug).catch(() => undefined);

    const claims = this.buildClaims(result.user.id, result.tenant.id, "OWNER", result.user.email);
    return {
      token: await this.signAccess(claims),
      refreshToken: await this.signRefresh(claims),
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        tenantId: result.tenant.id,
        tenantName: result.tenant.name,
        tenantSlug: result.tenant.slug,
        role: "OWNER",
        avatarUrl: result.user.avatarUrl,
      },
    };
  }

  async login(input: LoginInput): Promise<{ token: string; refreshToken: string; user: SessionUser }> {
    const user = await this.admin.user.findUnique({ where: { email: input.email } });
    if (!user || !(await argon2.verify(user.passwordHash, input.password))) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const memberships = await this.admin.membership.findMany({
      where: { userId: user.id },
      include: { tenant: true },
      orderBy: { createdAt: "asc" },
    });
    const membership = memberships[0];
    if (!membership) throw new UnauthorizedException("Your account has no active workspace");

    const claims = this.buildClaims(user.id, membership.tenantId, membership.role, user.email);
    return {
      token: await this.signAccess(claims),
      refreshToken: await this.signRefresh(claims),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        tenantId: membership.tenant.id,
        tenantName: membership.tenant.name,
        tenantSlug: membership.tenant.slug,
        role: membership.role,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  async refresh(refreshToken: string): Promise<{ token: string }> {
    try {
      const payload = await this.jwt.verifyAsync<JwtClaims>(refreshToken, {
        secret: env.JWT_REFRESH_SECRET,
      });
      if (payload.type !== "refresh") throw new Error("wrong type");
      // The verified token already carries iat/exp — re-sign fresh claims so
      // jsonwebtoken does not reject `expiresIn` against an existing `exp`.
      return {
        token: await this.signAccess({
          sub: payload.sub,
          tenantId: payload.tenantId,
          role: payload.role,
          email: payload.email,
          type: "access",
        }),
      };
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
  }

  /** Issues a session for a caller whose identity has already been verified (invites, API keys). */
  async issueSession(userId: string, tenantId: string, role: JwtClaims["role"], email: string) {
    const user = await this.admin.user.findUniqueOrThrow({ where: { id: userId } });
    const tenant = await this.admin.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const claims = this.buildClaims(userId, tenantId, role, email);
    return {
      token: await this.signAccess(claims),
      refreshToken: await this.signRefresh(claims),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        tenantId,
        tenantName: tenant.name,
        tenantSlug: tenant.slug,
        role,
        avatarUrl: user.avatarUrl,
      } satisfies SessionUser,
    };
  }

  async me(claims: JwtClaims): Promise<SessionUser> {
    return this.tenantContext.run(claims.tenantId, async (tx) => {
      const membership = await tx.membership.findUniqueOrThrow({
        where: { tenantId_userId: { tenantId: claims.tenantId, userId: claims.sub } },
        include: { tenant: true, user: true },
      });
      return {
        id: membership.user.id,
        name: membership.user.name,
        email: membership.user.email,
        tenantId: membership.tenant.id,
        tenantName: membership.tenant.name,
        tenantSlug: membership.tenant.slug,
        role: membership.role,
        avatarUrl: membership.user.avatarUrl,
      };
    });
  }

  private buildClaims(sub: string, tenantId: string, role: JwtClaims["role"], email: string): JwtClaims {
    return { sub, tenantId, role, email, type: "access" };
  }

  private signAccess(claims: JwtClaims): Promise<string> {
    return this.jwt.signAsync(claims, { secret: env.JWT_SECRET, expiresIn: env.JWT_ACCESS_TTL });
  }

  private signRefresh(claims: JwtClaims): Promise<string> {
    return this.jwt.signAsync({ ...claims, type: "refresh" }, {
      secret: env.JWT_REFRESH_SECRET,
      expiresIn: env.JWT_REFRESH_TTL,
    });
  }
}
