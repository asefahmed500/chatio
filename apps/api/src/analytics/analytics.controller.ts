import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { AnalyticsService } from "./analytics.service.js";

@Controller("analytics")
@UseGuards(JwtAuthGuard)
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get("overview")
  overview(@CurrentUser() user: JwtClaims, @Query("days") days?: string) {
    return this.analytics.overview(user.tenantId, Number(days ?? 30));
  }
}
