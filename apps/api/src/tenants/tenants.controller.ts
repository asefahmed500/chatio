import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import type { Role } from "@supportinbox/shared";
import { CurrentUser, Roles } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { TenantsService } from "./tenants.service.js";

@Controller("tenant")
@UseGuards(JwtAuthGuard)
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get()
  get(@CurrentUser() user: JwtClaims) {
    return this.tenants.get(user.tenantId);
  }

  @Patch()
  update(@CurrentUser() user: JwtClaims, @Body() body: Record<string, unknown>) {
    return this.tenants.update(user.tenantId, user.sub, body);
  }

  @Get("members")
  members(@CurrentUser() user: JwtClaims) {
    return this.tenants.members(user.tenantId);
  }

  @Post("invitations")
  @Roles("OWNER", "ADMIN")
  invite(@CurrentUser() user: JwtClaims, @Body() body: { email: string; role: Role }) {
    return this.tenants.invite(user.tenantId, user.sub, body.email, body.role ?? "AGENT");
  }

  @Patch("members/:userId")
  @Roles("OWNER", "ADMIN")
  changeRole(
    @CurrentUser() user: JwtClaims,
    @Param("userId") userId: string,
    @Body() body: { role: Role }
  ) {
    return this.tenants.changeRole(user.tenantId, user.sub, userId, body.role);
  }

  @Post("members/:userId/remove")
  @Roles("OWNER", "ADMIN")
  removeMember(@CurrentUser() user: JwtClaims, @Param("userId") userId: string) {
    return this.tenants.removeMember(user.tenantId, user.sub, userId);
  }

  @Get("email")
  emailSettings(@CurrentUser() user: JwtClaims) {
    return this.tenants.emailSettings(user.tenantId);
  }

  @Patch("email")
  @Roles("OWNER", "ADMIN")
  configureEmail(@CurrentUser() user: JwtClaims, @Body() body: Record<string, unknown>) {
    return this.tenants.configureEmail(user.tenantId, user.sub, body);
  }

  @Get("teams")
  teams(@CurrentUser() user: JwtClaims) {
    return this.tenants.teams(user.tenantId);
  }

  @Post("teams")
  @Roles("OWNER", "ADMIN")
  createTeam(@CurrentUser() user: JwtClaims, @Body() body: { name: string }) {
    return this.tenants.createTeam(user.tenantId, body.name);
  }

  @Get("notifications")
  notifications(@CurrentUser() user: JwtClaims) {
    return this.tenants.notifications(user.tenantId, user.sub);
  }

  @Post("notifications/:id/read")
  readNotification(@CurrentUser() user: JwtClaims, @Param("id") id: string) {
    return this.tenants.markNotificationRead(user.tenantId, user.sub, id);
  }

  @Get("audit")
  @Roles("OWNER", "ADMIN")
  audit(@CurrentUser() user: JwtClaims) {
    return this.tenants.auditLog(user.tenantId);
  }
}

@Controller("invitations")
export class InvitationsController {
  constructor(private readonly tenants: TenantsService) {}

  @Post(":token/accept")
  accept(@Param("token") token: string, @Body() body: { name: string; password: string }) {
    return this.tenants.acceptInvite(token, body.name, body.password);
  }
}
