import { Module } from "@nestjs/common";
import { ConversationsModule } from "../conversations/conversations.module.js";
import { MailerModule } from "../email/mailer.module.js";
import { PortalController } from "./portal.controller.js";
import { PortalService } from "./portal.service.js";

@Module({
  imports: [ConversationsModule, MailerModule],
  controllers: [PortalController],
  providers: [PortalService],
})
export class PortalModule {}
