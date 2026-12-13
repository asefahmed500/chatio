import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { CsatService } from "./csat.service.js";

@Controller("csat")
export class CsatController {
  constructor(private readonly csat: CsatService) {}

  @Post("request")
  @UseGuards(JwtAuthGuard)
  request(@CurrentUser() user: JwtClaims, @Body() body: { conversationId: string }) {
    const token = this.csat.createToken(user.tenantId, body.conversationId);
    return { token, path: `/survey/${token}` };
  }

  @Get(":token")
  survey(@Param("token") token: string) {
    return this.csat.survey(token);
  }

  @Post(":token")
  submit(@Param("token") token: string, @Body() body: { rating: number; comment?: string }) {
    return this.csat.submit(token, body.rating, body.comment);
  }
}
