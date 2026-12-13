import { forwardRef, Module } from "@nestjs/common";
import { ConversationsModule } from "../conversations/conversations.module.js";
import { InboundService } from "./inbound.service.js";

@Module({
  imports: [forwardRef(() => ConversationsModule)],
  providers: [InboundService],
  exports: [InboundService],
})
export class InboundModule {}
