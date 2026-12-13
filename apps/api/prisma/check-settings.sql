SELECT settings->'email'->'smtp'->>'pass' AS smtp_pass,
       settings->'email'->'imap'->>'pass' AS imap_pass,
       settings->>'csatDelayHours' AS csat_delay
FROM "Tenant" WHERE slug = 'acme';
