import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { PortalService } from "./portal.service.js";

@Controller("portal")
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  /** Passwordless: emails a signed, one-time-use-per-contact portal link. */
  @Post("link")
  requestLink(@Body() body: { email: string }) {
    return this.portal.requestLink(body.email);
  }

  @Get(":token")
  overview(@Param("token") token: string) {
    return this.portal.overview(token);
  }

  @Get(":token/conversations/:id")
  conversation(@Param("token") token: string, @Param("id") id: string) {
    return this.portal.conversation(token, id);
  }

  @Post(":token/conversations/:id/messages")
  reply(
    @Param("token") token: string,
    @Param("id") id: string,
    @Body() body: { body: string }
  ) {
    return this.portal.reply(token, id, body.body);
  }

  @Post(":token/conversations")
  create(
    @Param("token") token: string,
    @Body() body: { subject: string; body: string }
  ) {
    return this.portal.create(token, body.subject, body.body);
  }
}
