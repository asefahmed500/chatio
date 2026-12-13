import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { MailerModule } from "../email/mailer.module.js";
import { AutomationModule } from "../automation/automation.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { RealtimeModule } from "../realtime/realtime.module.js";
import { WebhooksModule } from "../webhooks/webhooks.module.js";
import { ConversationsController } from "./conversations.controller.js";
import { ConversationsService } from "./conversations.service.js";
import { MessagesService } from "../messages/messages.service.js";

@Module({
  imports: [AuditModule, AutomationModule, MailerModule, NotificationsModule, RealtimeModule, WebhooksModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, MessagesService],
  exports: [ConversationsService, MessagesService],
})
export class ConversationsModule {}
