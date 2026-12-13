import { Module } from "@nestjs/common";
import { InboundModule } from "../integrations/inbound.module.js";
import { EmailService } from "./email.service.js";
import { MailerModule } from "./mailer.module.js";

@Module({ imports: [InboundModule, MailerModule], providers: [EmailService] })
export class EmailModule {}
