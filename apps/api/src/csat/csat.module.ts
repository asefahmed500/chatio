import { Module } from "@nestjs/common";
import { MailerModule } from "../email/mailer.module.js";
import { RealtimeModule } from "../realtime/realtime.module.js";
import { WebhooksModule } from "../webhooks/webhooks.module.js";
import { CsatController } from "./csat.controller.js";
import { CsatService } from "./csat.service.js";

@Module({ imports: [MailerModule, RealtimeModule, WebhooksModule], controllers: [CsatController], providers: [CsatService] })
export class CsatModule {}
