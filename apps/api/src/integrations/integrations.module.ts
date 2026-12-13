import { Module } from "@nestjs/common";
import { AnalyticsModule } from "../analytics/analytics.module.js";
import { AuditModule } from "../audit/audit.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { ConversationsModule } from "../conversations/conversations.module.js";
import { ApiKeysController, PublicApiController } from "./api-keys.controller.js";
import { ApiKeysModule } from "./api-keys.module.js";
import { ApiKeysService } from "./api-keys.service.js";
import { ExternalApiKeyGuard } from "./external-api-key.guard.js";
import { InboundModule } from "./inbound.module.js";
import { McpModule } from "./mcp.module.js";

@Module({
  imports: [ApiKeysModule, AnalyticsModule, AuditModule, CatalogModule, ConversationsModule, InboundModule, McpModule],
  controllers: [ApiKeysController, PublicApiController],
  providers: [ApiKeysService, ExternalApiKeyGuard],
  exports: [ApiKeysService],
})
export class IntegrationsModule {}
