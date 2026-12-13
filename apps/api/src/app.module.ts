import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { APP_FILTER } from "@nestjs/core";
import { AllExceptionsFilter } from "./common/all-exceptions.filter.js";
import { AuthModule } from "./auth/auth.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { BillingModule } from "./billing/billing.module.js";
import { EmailModule } from "./email/email.module.js";
import { AutomationModule } from "./automation/automation.module.js";
import { AnalyticsModule } from "./analytics/analytics.module.js";
import { CatalogModule } from "./catalog/catalog.module.js";
import { ConversationsModule } from "./conversations/conversations.module.js";
import { CsatModule } from "./csat/csat.module.js";
import { SlaModule } from "./sla/sla.module.js";
import { TenantsModule } from "./tenants/tenants.module.js";
import { WebhooksModule } from "./webhooks/webhooks.module.js";
import { PortalModule } from "./portal/portal.module.js";
import { IntegrationsModule } from "./integrations/integrations.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { RealtimeModule } from "./realtime/realtime.module.js";
import { ApiRootController } from "./health/api-root.controller.js";
import { HealthController } from "./health/health.controller.js";
import { PrismaModule } from "./prisma/prisma.module.js";

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    AuditModule,
    AutomationModule,
    NotificationsModule,
    RealtimeModule,
    AuthModule,
    ConversationsModule,
    CatalogModule,
    AnalyticsModule,
    IntegrationsModule,
    CsatModule,
    SlaModule,
    BillingModule,
    EmailModule,
    TenantsModule,
    WebhooksModule,
    PortalModule,
  ],
  controllers: [HealthController, ApiRootController],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}
