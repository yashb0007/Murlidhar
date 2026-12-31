-- Supabase API roles (anon, authenticated) must not reach any table or function.
-- Run against a migrated local database:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/tests/api_role_permissions.sql
-- Recreates Supabase's default grants, reapplies the lockdown, then rolls everything back.
BEGIN;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
END $$;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated;

-- Everything an API role can reach. Extension functions such as crypt() are not ours.
CREATE VIEW pg_temp.exposed AS
  SELECT r.role, p.oid::regprocedure::text AS object
  FROM (VALUES ('anon'), ('authenticated')) AS r(role)
  JOIN pg_proc AS p ON p.pronamespace IN ('public'::regnamespace, 'private'::regnamespace)
  WHERE has_function_privilege(r.role, p.oid, 'EXECUTE')
    AND NOT EXISTS (SELECT 1 FROM pg_depend WHERE objid = p.oid AND deptype = 'e')
  UNION ALL
  SELECT r.role, c.oid::regclass::text
  FROM (VALUES ('anon'), ('authenticated')) AS r(role)
  JOIN pg_class AS c ON c.relnamespace IN ('public'::regnamespace, 'private'::regnamespace)
    AND c.relkind IN ('r', 'v', 'm', 'p')
  WHERE has_table_privilege(r.role, c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE');

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_temp.exposed WHERE role = 'anon' AND object LIKE 'approve_counter_order(%') THEN
    RAISE EXCEPTION 'FAILED: the test did not reproduce the Supabase default grants';
  END IF;
  RAISE NOTICE 'ok: Supabase defaults expose % grants before the lockdown', (SELECT count(*) FROM pg_temp.exposed);
END $$;

\ir ../supabase/migrations/20261231110000_lock_down_api_roles.sql

-- Stand-ins for objects a future migration might add.
CREATE TABLE public.lockdown_test_table (id integer);
CREATE FUNCTION public.lockdown_test_function() RETURNS integer LANGUAGE sql AS 'SELECT 1';

DO $$
DECLARE v_exposed text := (SELECT string_agg(role || ' -> ' || object, ', ') FROM pg_temp.exposed);
BEGIN
  IF v_exposed IS NOT NULL THEN RAISE EXCEPTION 'FAILED: still exposed: %', v_exposed; END IF;
  RAISE NOTICE 'ok: API roles reach no table or function, including newly created ones';
END $$;

ROLLBACK;
