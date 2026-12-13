import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser, Roles } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { BillingService } from "./billing.service.js";

import type { Request as ExpressRequest } from "express";

interface RawRequest extends ExpressRequest {
  rawBody?: Buffer;
}

@Controller("billing")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get("subscription")
  @UseGuards(JwtAuthGuard)
  subscription(@CurrentUser() user: JwtClaims) {
    return this.billing.subscription(user.tenantId);
  }

  @Post("checkout")
  @UseGuards(JwtAuthGuard)
  @Roles("OWNER")
  checkout(@CurrentUser() user: JwtClaims) {
    return this.billing.checkout(user.tenantId, user.email, user.tenantId);
  }

  @Post("portal")
  @UseGuards(JwtAuthGuard)
  @Roles("OWNER")
  portal(@CurrentUser() user: JwtClaims) {
    return this.billing.portal(user.tenantId);
  }

  @Post("webhook")
  webhook(@Req() request: RawRequest, @Body() _body: unknown) {
    const signature = request.headers["stripe-signature"];
    if (!signature || Array.isArray(signature)) {
      throw new UnauthorizedException("Missing Stripe signature");
    }
    return this.billing.handleWebhook(request.rawBody ?? Buffer.from(""), signature);
  }
}
