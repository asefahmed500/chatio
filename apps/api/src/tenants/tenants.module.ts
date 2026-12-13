import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { InvitationsController, TenantsController } from "./tenants.controller.js";
import { TenantsService } from "./tenants.service.js";

@Module({
  imports: [AuditModule, AuthModule],
  controllers: [TenantsController, InvitationsController],
  providers: [TenantsService],
  exports: [TenantsService],
})
export class TenantsModule {}
