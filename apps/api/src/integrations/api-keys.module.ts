import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { ApiKeysService } from "./api-keys.service.js";

@Module({
  imports: [AuditModule],
  providers: [ApiKeysService],
  exports: [ApiKeysService],
})
export class ApiKeysModule {}
