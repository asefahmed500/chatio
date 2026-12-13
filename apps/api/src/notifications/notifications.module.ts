import { Module } from "@nestjs/common";
import { NotificationsService } from "./notifications.service.js";
import { RealtimeModule } from "../realtime/realtime.module.js";

@Module({
  imports: [RealtimeModule],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
