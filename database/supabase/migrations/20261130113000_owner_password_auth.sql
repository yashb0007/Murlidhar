ALTER TABLE public.staff_users
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS password_hash text;

DO $$ BEGIN
  ALTER TABLE public.staff_users
    ADD CONSTRAINT staff_users_owner_credentials_pair
    CHECK ((username IS NULL) = (password_hash IS NULL));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_users_shop_username
  ON public.staff_users (shop_id, lower(username))
  WHERE username IS NOT NULL;

CREATE OR REPLACE FUNCTION public.create_owner_password_session(
  p_username text,
  p_password_material text,
  p_ip_hash text,
  p_username_hash text,
  p_session_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
  v_ip_allowed boolean;
  v_username_allowed boolean;
BEGIN
  SELECT * INTO v_staff
  FROM public.staff_users
  WHERE is_active
    AND role = 'OWNER'
    AND lower(username) = lower(trim(p_username))
    AND password_hash = crypt(p_password_material, password_hash)
  LIMIT 1;

  IF NOT FOUND THEN
    v_ip_allowed := private.consume_rate_limit('owner-password-ip:' || p_ip_hash, 5, 900);
    v_username_allowed := private.consume_rate_limit('owner-password-user:' || p_username_hash, 10, 900);
    RETURN jsonb_build_object(
      'ok', false,
      'rate_limited', NOT (v_ip_allowed AND v_username_allowed)
    );
  END IF;

  DELETE FROM public.staff_sessions WHERE expires_at <= now();
  INSERT INTO public.staff_sessions (staff_id, session_hash, expires_at)
  VALUES (v_staff.id, p_session_hash, now() + interval '8 hours');

  RETURN jsonb_build_object(
    'ok', true,
    'staff', jsonb_build_object(
      'id', v_staff.id,
      'shop_id', v_staff.shop_id,
      'display_name', v_staff.display_name,
      'role', v_staff.role
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.provision_owner_user(
  p_shop_slug text,
  p_display_name text,
  p_username text,
  p_password_material text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_shop_id uuid;
  v_staff public.staff_users%ROWTYPE;
BEGIN
  IF trim(p_display_name) = '' OR p_display_name IS NULL THEN
    RAISE EXCEPTION 'INVALID_DISPLAY_NAME';
  END IF;
  IF lower(p_username) !~ '^[a-z0-9][a-z0-9._-]{2,31}$' THEN
    RAISE EXCEPTION 'INVALID_USERNAME';
  END IF;
  IF p_password_material !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_PASSWORD_MATERIAL';
  END IF;

  SELECT id INTO v_shop_id FROM public.shops WHERE slug = p_shop_slug;
  IF v_shop_id IS NULL THEN
    RAISE EXCEPTION 'SHOP_NOT_FOUND';
  END IF;

  INSERT INTO public.staff_users (
    shop_id, display_name, role, is_active, username, password_hash
  )
  VALUES (
    v_shop_id, trim(p_display_name), 'OWNER', true, lower(trim(p_username)),
    crypt(p_password_material, gen_salt('bf', 12))
  )
  RETURNING * INTO v_staff;

  INSERT INTO public.audit_events (shop_id, action, entity_id, payload_json)
  VALUES (
    v_shop_id, 'OWNER_PROVISIONED', v_staff.id,
    jsonb_build_object('username', v_staff.username)
  );

  RETURN jsonb_build_object(
    'id', v_staff.id,
    'shop_id', v_staff.shop_id,
    'display_name', v_staff.display_name,
    'username', v_staff.username,
    'role', v_staff.role
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_owner_password_session(text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.provision_owner_user(text, text, text, text) FROM PUBLIC;
