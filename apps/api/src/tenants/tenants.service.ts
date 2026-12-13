import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { nanoid } from "nanoid";
import type { Role } from "@supportinbox/shared";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { TenantContext } from "../prisma/tenant-context.js";
import { AuditService } from "../audit/audit.service.js";
import * as argon2 from "argon2";
import { AuthService } from "../auth/auth.service.js";

@Injectable()
export class TenantsService {
  constructor(
    private readonly admin: AdminPrismaService,
    private readonly ctx: TenantContext,
    private readonly audit: AuditService,
    private readonly auth: AuthService
  ) {}

  get(tenantId: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.tenant.findUniqueOrThrow({ where: { id: tenantId } })
    );
  }

  update(tenantId: string, actorId: string, data: { name?: string; timezone?: string; businessHours?: unknown; settings?: unknown }) {
    return this.ctx.run(tenantId, async (tx) => {
      const current = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { settings: true },
      });
      const mergedSettings = {
        ...((current.settings as Record<string, unknown> | null) ?? {}),
        ...((data.settings as Record<string, unknown> | undefined) ?? {}),
      };
      const tenant = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          ...(data.name ? { name: data.name } : {}),
          ...(data.timezone ? { timezone: data.timezone } : {}),
          ...(data.businessHours ? { businessHours: data.businessHours as never } : {}),
          settings: mergedSettings as never,
        },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "tenant.updated",
        targetType: "Tenant",
        targetId: tenantId,
        metadata: data as Record<string, unknown>,
      });
      return tenant;
    });
  }

  members(tenantId: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.membership.findMany({
        where: { tenantId },
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        orderBy: { createdAt: "asc" },
      })
    );
  }

  async invite(tenantId: string, actorId: string, email: string, role: Role) {
    const existingUser = await this.admin.user.findUnique({ where: { email } });
    if (existingUser) {
      const membership = await this.admin.membership.findUnique({
        where: { tenantId_userId: { tenantId, userId: existingUser.id } },
      });
      if (membership) throw new ConflictException("That person is already in this workspace");
    }

    const invited = await this.ctx.run(tenantId, async (tx) => {
      const invitation = await tx.invitation.upsert({
        where: { tenantId_email: { tenantId, email } },
        create: {
          tenantId,
          email,
          role,
          token: nanoid(32),
          invitedById: actorId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
        update: {
          role,
          token: nanoid(32),
          invitedById: actorId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          acceptedAt: null,
        },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "member.invited",
        targetType: "Invitation",
        targetId: invitation.id,
        metadata: { email, role },
      });
      return invitation;
    });
    return { ...invited, inviteUrl: `/invite/${invited.token}` };
  }

  async acceptInvite(token: string, name: string, password: string) {
    const invitation = await this.admin.invitation.findUnique({ where: { token } });
    if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) {
      throw new BadRequestException("This invitation is invalid or has expired");
    }
    let user = await this.admin.user.findUnique({ where: { email: invitation.email } });
    if (!user) {
      user = await this.admin.user.create({
        data: { email: invitation.email, name, passwordHash: await argon2.hash(password) },
      });
    }
    const existing = await this.admin.membership.findUnique({
      where: { tenantId_userId: { tenantId: invitation.tenantId, userId: user.id } },
    });
    if (!existing) {
      await this.admin.membership.create({
        data: { tenantId: invitation.tenantId, userId: user.id, role: invitation.role },
      });
    }
    await this.admin.invitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });
    return this.auth.issueSession(user.id, invitation.tenantId, invitation.role, user.email);
  }

  async changeRole(tenantId: string, actorId: string, userId: string, role: Role) {
    if (userId === actorId) throw new BadRequestException("You cannot change your own role");
    const membership = await this.ctx.run(tenantId, async (tx) => {
      const updated = await tx.membership.update({
        where: { tenantId_userId: { tenantId, userId } },
        data: { role },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "member.role_changed",
        targetType: "Membership",
        targetId: updated.id,
        metadata: { role },
      });
      return updated;
    });
    return membership;
  }

  async removeMember(tenantId: string, actorId: string, userId: string) {
    if (userId === actorId) throw new BadRequestException("You cannot remove yourself");
    await this.ctx.run(tenantId, async (tx) => {
      await tx.conversation.updateMany({
        where: { tenantId, assigneeId: userId },
        data: { assigneeId: null },
      });
      await tx.membership.delete({ where: { tenantId_userId: { tenantId, userId } } });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "member.removed",
        targetType: "User",
        targetId: userId,
      });
    });
    return { removed: true };
  }

  /** Channel configuration lives in tenant.settings; secrets are never returned. */
  async emailSettings(tenantId: string) {
    const tenant = await this.ctx.run(tenantId, (tx) =>
      tx.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { settings: true } })
    );
    const settings = tenant.settings as Record<string, unknown>;
    const email = (settings.email ?? {}) as Record<string, unknown>;
    const smtp = (email.smtp ?? {}) as Record<string, unknown>;
    const imap = (email.imap ?? {}) as Record<string, unknown>;
    return {
      address: email.address ?? null,
      smtp: { ...smtp, pass: smtp.pass ? "••••••••" : null },
      imap: { ...imap, pass: imap.pass ? "••••••••" : null },
      csatDelayHours: settings.csatDelayHours ?? null,
    };
  }

  async configureEmail(
    tenantId: string,
    actorId: string,
    body: { address?: string; smtp?: Record<string, unknown>; imap?: Record<string, unknown>; csatDelayHours?: number }
  ) {
    const saved = await this.ctx.run(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      const settings = (tenant.settings ?? {}) as Record<string, unknown>;
      const existing = (settings.email ?? {}) as Record<string, unknown>;
      const smtp = { ...(existing.smtp ?? {}) as Record<string, unknown>, ...(body.smtp ?? {}) };
      const imap = { ...(existing.imap ?? {}) as Record<string, unknown>, ...(body.imap ?? {}) };
      // A masked password from the UI must not overwrite the stored secret.
      if (typeof smtp.pass === "string" && (smtp.pass === "current" || smtp.pass.includes("•"))) {
        smtp.pass = (existing.smtp as Record<string, unknown> | undefined)?.pass ?? "";
      }
      if (typeof imap.pass === "string" && (imap.pass === "current" || imap.pass.includes("•"))) {
        imap.pass = (existing.imap as Record<string, unknown> | undefined)?.pass ?? "";
      }
      const updated = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          settings: {
            ...settings,
            email: { ...existing, ...(body.address ? { address: body.address } : {}), smtp, imap },
            ...(body.csatDelayHours !== undefined ? { csatDelayHours: body.csatDelayHours } : {}),
          } as never,
        },
      });
      await this.audit.record(tx, {
        tenantId,
        actorId,
        action: "tenant.email_configured",
        targetType: "Tenant",
        targetId: tenantId,
        metadata: { address: body.address ?? null },
      });
      return {
        address: String(updated.settings && (updated.settings as Record<string, unknown>).email
          ? ((updated.settings as Record<string, unknown>).email as Record<string, unknown>).address ?? ""
          : ""),
        smtp,
        imap,
        csatDelayHours: (updated.settings as Record<string, unknown>).csatDelayHours,
      };
    });
    return {
      address: saved.address || null,
      smtp: { ...saved.smtp, pass: saved.smtp.pass ? "••••••••" : null },
      imap: { ...saved.imap, pass: saved.imap.pass ? "••••••••" : null },
      csatDelayHours: saved.csatDelayHours ?? null,
    };
  }

  teams(tenantId: string) {
    return this.ctx.run(tenantId, (tx) => tx.team.findMany({ where: { tenantId }, orderBy: { name: "asc" } }));
  }

  createTeam(tenantId: string, name: string) {
    return this.ctx.run(tenantId, (tx) => tx.team.create({ data: { tenantId, name } }));
  }

  notifications(tenantId: string, userId: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.notification.findMany({
        where: { tenantId, userId },
        orderBy: { createdAt: "desc" },
        take: 30,
      })
    );
  }

  markNotificationRead(tenantId: string, userId: string, id: string) {
    return this.ctx.run(tenantId, (tx) =>
      tx.notification.updateMany({ where: { tenantId, userId, id }, data: { readAt: new Date() } })
    );
  }

  auditLog(tenantId: string, limit = 100) {
    return this.ctx.run(tenantId, (tx) =>
      tx.auditLog.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: limit })
    );
  }
}
