-- Remove fake SMTP/IMAP settings created by automated tests.
UPDATE "Tenant" SET settings = settings - 'email' WHERE settings ? 'email';
SELECT count(*) AS tenants_with_email_config FROM "Tenant" WHERE settings ? 'email';
