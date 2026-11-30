ALTER TABLE public.staff_users
  ADD COLUMN IF NOT EXISTS pin_hash text,
  ADD COLUMN IF NOT EXISTS pin_lookup_hash text;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS void_reason text;

ALTER TABLE public.stamp_ledger
  DROP CONSTRAINT IF EXISTS stamp_ledger_delta_check,
  ADD CONSTRAINT stamp_ledger_delta_check CHECK (delta IN (1, -1, -5, 5));

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_users_pin_lookup
  ON public.staff_users (shop_id, pin_lookup_hash)
  WHERE pin_lookup_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.staff_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.staff_users(id) ON DELETE CASCADE,
  session_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_staff_sessions_expiry
  ON public.staff_sessions (expires_at)
  WHERE revoked_at IS NULL;

ALTER TABLE public.staff_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_sessions FROM PUBLIC;

CREATE TABLE IF NOT EXISTS public.daily_closeouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  closeout_date date NOT NULL,
  owner_staff_id uuid NOT NULL REFERENCES public.staff_users(id),
  opening_float_inr integer NOT NULL CHECK (opening_float_inr >= 0),
  expected_cash_inr integer NOT NULL CHECK (expected_cash_inr >= 0),
  counted_cash_inr integer NOT NULL CHECK (counted_cash_inr >= 0),
  expected_upi_inr integer NOT NULL CHECK (expected_upi_inr >= 0),
  counted_upi_inr integer NOT NULL CHECK (counted_upi_inr >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, closeout_date)
);
ALTER TABLE public.daily_closeouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_closeouts FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.create_staff_pin_session(
  p_pin_material text,
  p_ip_hash text,
  p_session_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
BEGIN
  SELECT * INTO v_staff
  FROM public.staff_users
  WHERE is_active AND role = 'CASHIER'
    AND pin_lookup_hash = p_pin_material
    AND pin_hash = crypt(p_pin_material, pin_hash)
  LIMIT 1;

  IF NOT FOUND THEN
    IF NOT private.consume_rate_limit('staff-pin:' || p_ip_hash, 5, 900) THEN
      RETURN jsonb_build_object('ok', false, 'rate_limited', true);
    END IF;
    RETURN jsonb_build_object('ok', false, 'rate_limited', false);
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

CREATE OR REPLACE FUNCTION public.resolve_staff_session(p_session_hash text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
  v_staff_id uuid;
BEGIN
  UPDATE public.staff_sessions
  SET last_used_at = now()
  WHERE session_hash = p_session_hash
    AND revoked_at IS NULL
    AND expires_at > now()
    AND staff_id IN (SELECT id FROM public.staff_users WHERE is_active)
  RETURNING staff_id INTO v_staff_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_staff FROM public.staff_users WHERE id = v_staff_id AND is_active;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'id', v_staff.id,
    'shop_id', v_staff.shop_id,
    'display_name', v_staff.display_name,
    'role', v_staff.role
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.manage_staff_user(
  p_actor_staff_id uuid,
  p_target_staff_id uuid,
  p_action text,
  p_pin_material text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_actor public.staff_users%ROWTYPE;
  v_target public.staff_users%ROWTYPE;
BEGIN
  SELECT * INTO v_actor FROM public.staff_users
  WHERE id = p_actor_staff_id AND is_active AND role = 'OWNER';
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN'; END IF;

  SELECT * INTO v_target FROM public.staff_users
  WHERE id = p_target_staff_id AND shop_id = v_actor.shop_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;

  IF p_action = 'set_pin' THEN
    IF v_target.role <> 'CASHIER' THEN RAISE EXCEPTION 'OWNER_PASSWORD_LOGIN_REQUIRED'; END IF;
    IF p_pin_material !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'INVALID_PIN'; END IF;
    UPDATE public.staff_users
    SET pin_hash = crypt(p_pin_material, gen_salt('bf', 12)),
        pin_lookup_hash = p_pin_material
    WHERE id = v_target.id;
    INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
    VALUES (v_actor.shop_id, v_actor.id, 'STAFF_PIN_RESET', v_target.id, '{}'::jsonb);
  ELSIF p_action IN ('activate', 'toggle_active') THEN
    UPDATE public.staff_users
    SET is_active = CASE WHEN p_action = 'activate' THEN true ELSE NOT is_active END
    WHERE id = v_target.id
    RETURNING * INTO v_target;
    INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
    VALUES (
      v_actor.shop_id, v_actor.id,
      CASE WHEN v_target.is_active THEN 'STAFF_ACTIVATED' ELSE 'STAFF_DEACTIVATED' END,
      v_target.id, '{}'::jsonb
    );
  ELSE
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;

  RETURN jsonb_build_object(
    'id', v_target.id,
    'display_name', v_target.display_name,
    'role', v_target.role,
    'is_active', v_target.is_active
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_staff_session(p_session_hash text)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE public.staff_sessions
  SET revoked_at = COALESCE(revoked_at, now())
  WHERE session_hash = p_session_hash
$$;

CREATE OR REPLACE FUNCTION public.provision_staff_user(
  p_shop_slug text,
  p_display_name text,
  p_role public.staff_role,
  p_pin_material text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_shop_id uuid;
  v_staff public.staff_users%ROWTYPE;
BEGIN
  SELECT id INTO v_shop_id FROM public.shops WHERE slug = p_shop_slug;
  IF v_shop_id IS NULL THEN
    RAISE EXCEPTION 'SHOP_NOT_FOUND';
  END IF;
  IF p_role <> 'CASHIER' THEN
    RAISE EXCEPTION 'OWNER_MUST_USE_PASSWORD_PROVISIONING';
  END IF;
  IF p_pin_material !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_PIN_MATERIAL';
  END IF;

  INSERT INTO public.staff_users (
    shop_id, display_name, role, is_active, pin_hash, pin_lookup_hash
  )
  VALUES (
    v_shop_id, p_display_name, p_role, true,
    crypt(p_pin_material, gen_salt('bf', 12)), p_pin_material
  )
  RETURNING * INTO v_staff;

  RETURN jsonb_build_object(
    'id', v_staff.id,
    'shop_id', v_staff.shop_id,
    'display_name', v_staff.display_name,
    'role', v_staff.role
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_staff_pin_session(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_staff_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_staff_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.provision_staff_user(text, text, public.staff_role, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manage_staff_user(uuid, uuid, text, text) FROM PUBLIC;
