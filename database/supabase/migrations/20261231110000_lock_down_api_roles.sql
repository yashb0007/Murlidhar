-- Supabase grants its API roles access to everything created in public, and revoking from
-- PUBLIC does not undo that. Our SECURITY DEFINER functions would then be callable with the
-- project's public API key. The app only uses a server-side connection, so these roles
-- need no access at all. They do not exist on plain PostgreSQL, hence the loop.
DO $$
DECLARE
  v_role text;
BEGIN
  FOR v_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public, private FROM %I', v_role);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public, private FROM %I', v_role);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public, private FROM %I', v_role);
    EXECUTE format('REVOKE ALL ON SCHEMA private FROM %I', v_role);
    -- Covers objects added by later migrations run as the same database role.
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', v_role);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', v_role);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', v_role);
  END LOOP;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA public, private FROM PUBLIC;
REVOKE ALL ON FUNCTION private.prevent_immutable_mutation() FROM PUBLIC;
-- PostgreSQL lets everyone run new functions unless this default is removed globally.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
