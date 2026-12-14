-- Run as the postgres superuser against the supportinbox database.
-- Creates the least-privilege runtime role used by the NestJS API.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supportinbox_app') THEN
    CREATE ROLE supportinbox_app LOGIN PASSWORD 'asef';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE supportinbox TO supportinbox_app;
GRANT USAGE ON SCHEMA public TO supportinbox_app;
