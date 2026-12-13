import { Module } from "@nestjs/common";
import { RealtimeModule } from "../realtime/realtime.module.js";
import { SlaService } from "./sla.service.js";

@Module({ imports: [RealtimeModule], providers: [SlaService] })
export class SlaModule {}
