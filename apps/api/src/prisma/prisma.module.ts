import { Global, Module } from "@nestjs/common";
import { AdminPrismaService, PrismaService } from "./prisma.service.js";
import { TenantContext } from "./tenant-context.js";

@Global()
@Module({
  providers: [PrismaService, AdminPrismaService, TenantContext],
  exports: [PrismaService, AdminPrismaService, TenantContext],
})
export class PrismaModule {}
