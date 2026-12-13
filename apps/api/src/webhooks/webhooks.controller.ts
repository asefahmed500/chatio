import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentUser, Roles } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { WebhooksService } from "./webhooks.service.js";

@Controller("webhooks")
@UseGuards(JwtAuthGuard)
export class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  @Get()
  list(@CurrentUser() user: JwtClaims) {
    return this.webhooks.list(user.tenantId);
  }

  @Post()
  @Roles("OWNER", "ADMIN")
  create(@CurrentUser() user: JwtClaims, @Body() body: { url: string; events: string[] }) {
    return this.webhooks.create(user.tenantId, body.url, body.events ?? []);
  }

  @Delete(":id")
  @Roles("OWNER", "ADMIN")
  remove(@CurrentUser() user: JwtClaims, @Param("id") id: string) {
    return this.webhooks.remove(user.tenantId, id);
  }
}
