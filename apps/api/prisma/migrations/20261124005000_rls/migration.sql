-- Row Level Security: hard tenant boundary at the database layer.
-- The runtime role `supportinbox_app` must set the transaction-local setting
-- `app.current_tenant_id` before touching tenant data:
--   SELECT set_config('app.current_tenant_id', $1, true);

GRANT USAGE ON SCHEMA public TO supportinbox_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO supportinbox_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO supportinbox_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO supportinbox_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO supportinbox_app;

ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Tenant" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Tenant"
  USING ("id" = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK ("id" = current_setting('app.current_tenant_id', true)::uuid);

-- Users are global identities; visible only when they belong to the current tenant.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "User"
  USING (EXISTS (
    SELECT 1 FROM "Membership" m
    WHERE m."userId" = "User"."id"
      AND m."tenantId" = current_setting('app.current_tenant_id', true)::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "Membership" m
    WHERE m."userId" = "User"."id"
      AND m."tenantId" = current_setting('app.current_tenant_id', true)::uuid
  ));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'Membership','Invitation','Team','Contact','Conversation','Message','Tag',
    'SlaPolicy','Macro','Article','AutomationRule','ApiKey','WebhookEndpoint',
    'WebhookDelivery','AuditLog','TicketEvent','CsatResponse','Notification','Draft'
  ]
  LOOP
    EXECUTE format('ALTER TABLE "%s" ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE "%s" FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($f$
      CREATE POLICY tenant_isolation ON "%s"
        USING ("tenantId" = current_setting('app.current_tenant_id', true)::uuid)
        WITH CHECK ("tenantId" = current_setting('app.current_tenant_id', true)::uuid)
    $f$, t);
  END LOOP;
END
$$;
