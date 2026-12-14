-- Remove artifacts created by the automated E2E suites.
DELETE FROM "WebhookDelivery";
DELETE FROM "WebhookEndpoint";
UPDATE "Tenant" SET settings = settings - 'email';
