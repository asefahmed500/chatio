BEGIN;
SELECT count(*) AS visible_without_tenant FROM "Conversation";
SELECT set_config('app.current_tenant_id', '00000000-0000-0000-0000-000000000000', true);
SELECT count(*) AS visible_with_fake_tenant FROM "Conversation";
COMMIT;
