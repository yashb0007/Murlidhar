CREATE OR REPLACE FUNCTION private.rate_limit_available(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(p_key));
  RETURN NOT EXISTS (
    SELECT 1
    FROM private.rate_limit_buckets
    WHERE bucket_key = p_key
      AND window_started_at > now() - make_interval(secs => p_window_seconds)
      AND request_count >= p_limit
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_customer_order(
  p_shop_slug text,
  p_phone_e164 text,
  p_name text,
  p_opt_in_whatsapp boolean,
  p_items jsonb,
  p_ip_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_order_id uuid;
  v_token_code text;
  v_items jsonb;
  v_total integer;
  v_count integer;
  v_number integer;
  v_expires_at timestamptz;
BEGIN
  IF p_phone_e164 !~ '^\+91[6-9][0-9]{9}$'
    OR jsonb_typeof(p_items) <> 'array'
    OR jsonb_array_length(p_items) < 1
    OR jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'INVALID_ORDER' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_shop FROM public.shops WHERE slug = p_shop_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'SHOP_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;

  IF NOT private.consume_rate_limit('phone:' || v_shop.id || ':' || p_phone_e164, 3, 1800)
    OR NOT private.consume_rate_limit('ip:' || v_shop.id || ':' || p_ip_hash, 5, 1800) THEN
    RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_items) AS requested(item)
    WHERE coalesce((requested.item->>'qty')::integer, 0) NOT BETWEEN 1 AND 50
  ) THEN
    RAISE EXCEPTION 'INVALID_ORDER' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*), jsonb_agg(jsonb_build_object(
      'menuItemId', menu.id,
      'name', menu.name,
      'priceInr', menu.price_inr,
      'qty', (requested.item->>'qty')::integer
    ) ORDER BY menu.sort_order),
    sum(menu.price_inr * (requested.item->>'qty')::integer)
  INTO v_count, v_items, v_total
  FROM jsonb_array_elements(p_items) AS requested(item)
  JOIN public.menu_items AS menu
    ON menu.shop_id = v_shop.id
    AND menu.id = (requested.item->>'menuItemId')
    AND menu.is_available;

  IF v_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'MENU_ITEM_UNAVAILABLE' USING ERRCODE = 'P0001';
  END IF;
  IF (
    SELECT count(DISTINCT requested.item->>'menuItemId')
    FROM jsonb_array_elements(p_items) AS requested(item)
  ) <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'DUPLICATE_MENU_ITEM' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.shops SET next_token_number = next_token_number + 1
  WHERE id = v_shop.id RETURNING next_token_number - 1 INTO v_number;
  v_token_code := '#M-' || lpad(v_number::text, 3, '0');
  v_expires_at := now() + make_interval(mins => v_shop.token_ttl_min);

  INSERT INTO public.orders (
    shop_id, customer_id, token_code, items_json, total_inr, expires_at
  ) VALUES (
    v_shop.id, NULL, v_token_code, v_items, v_total, v_expires_at
  ) RETURNING id INTO v_order_id;

  RETURN jsonb_build_object(
    'orderId', v_order_id,
    'tokenCode', v_token_code,
    'totalInr', v_total,
    'expiresAt', v_expires_at
  );
END;
$$;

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
  v_ip_allowed boolean;
  v_shop_allowed boolean;
BEGIN
  IF NOT private.rate_limit_available('staff-pin:ip:' || p_ip_hash, 5, 900)
    OR NOT private.rate_limit_available('staff-pin:shop:murlidhar', 25, 900) THEN
    RETURN jsonb_build_object('ok', false, 'rate_limited', true);
  END IF;

  SELECT * INTO v_staff
  FROM public.staff_users
  WHERE is_active AND role = 'CASHIER'
    AND pin_lookup_hash = p_pin_material
    AND pin_hash = crypt(p_pin_material, pin_hash)
  LIMIT 1;

  IF NOT FOUND THEN
    v_ip_allowed := private.consume_rate_limit('staff-pin:ip:' || p_ip_hash, 5, 900);
    v_shop_allowed := private.consume_rate_limit('staff-pin:shop:murlidhar', 25, 900);
    RETURN jsonb_build_object('ok', false, 'rate_limited', NOT (v_ip_allowed AND v_shop_allowed));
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

CREATE OR REPLACE FUNCTION public.create_local_test_staff_session(
  p_pin_material text,
  p_role public.staff_role,
  p_ip_hash text,
  p_session_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
  v_ip_key text := 'staff-pin:local-ip:' || p_role::text || ':' || p_ip_hash;
  v_ip_allowed boolean;
  v_shop_allowed boolean;
BEGIN
  IF NOT private.rate_limit_available(v_ip_key, 5, 900)
    OR NOT private.rate_limit_available('staff-pin:shop:murlidhar', 25, 900) THEN
    RETURN jsonb_build_object('ok', false, 'rate_limited', true);
  END IF;

  SELECT * INTO v_staff
  FROM public.staff_users
  WHERE is_active
    AND role = p_role
    AND pin_lookup_hash = p_pin_material
    AND pin_hash = crypt(p_pin_material, pin_hash)
  LIMIT 1;

  IF NOT FOUND THEN
    v_ip_allowed := private.consume_rate_limit(v_ip_key, 5, 900);
    v_shop_allowed := private.consume_rate_limit('staff-pin:shop:murlidhar', 25, 900);
    RETURN jsonb_build_object('ok', false, 'rate_limited', NOT (v_ip_allowed AND v_shop_allowed));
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
  v_active_owners integer;
BEGIN
  SELECT * INTO v_actor FROM public.staff_users
  WHERE id = p_actor_staff_id AND is_active AND role = 'OWNER';
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_actor.shop_id::text));
  SELECT * INTO v_target FROM public.staff_users
  WHERE id = p_target_staff_id AND shop_id = v_actor.shop_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;

  IF p_action = 'set_pin' THEN
    IF v_target.role <> 'CASHIER' THEN RAISE EXCEPTION 'OWNER_PASSWORD_LOGIN_REQUIRED'; END IF;
    IF p_pin_material !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'INVALID_PIN'; END IF;
    UPDATE public.staff_users
    SET pin_hash = crypt(p_pin_material, gen_salt('bf', 12)),
        pin_lookup_hash = p_pin_material
    WHERE id = v_target.id;
    UPDATE public.staff_sessions
    SET revoked_at = COALESCE(revoked_at, now())
    WHERE staff_id = v_target.id AND revoked_at IS NULL;
    INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
    VALUES (v_actor.shop_id, v_actor.id, 'STAFF_PIN_RESET', v_target.id, '{}'::jsonb);
  ELSIF p_action IN ('activate', 'toggle_active') THEN
    IF p_action = 'toggle_active' AND v_target.is_active THEN
      IF v_target.id = v_actor.id THEN
        RAISE EXCEPTION 'SELF_DEACTIVATION_NOT_ALLOWED';
      END IF;
      IF v_target.role = 'OWNER' THEN
        SELECT count(*) INTO v_active_owners FROM public.staff_users
        WHERE shop_id = v_actor.shop_id AND role = 'OWNER' AND is_active;
        IF v_active_owners <= 1 THEN RAISE EXCEPTION 'LAST_ACTIVE_OWNER'; END IF;
      END IF;
    END IF;

    UPDATE public.staff_users
    SET is_active = CASE WHEN p_action = 'activate' THEN true ELSE NOT is_active END
    WHERE id = v_target.id
    RETURNING * INTO v_target;
    IF NOT v_target.is_active THEN
      UPDATE public.staff_sessions
      SET revoked_at = COALESCE(revoked_at, now())
      WHERE staff_id = v_target.id AND revoked_at IS NULL;
    END IF;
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

ALTER TABLE public.menu_items
  ADD CONSTRAINT menu_items_price_inr_max CHECK (price_inr <= 1000000);

REVOKE ALL ON FUNCTION private.rate_limit_available(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_customer_order(text, text, text, boolean, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staff_pin_session(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_local_test_staff_session(text, public.staff_role, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manage_staff_user(uuid, uuid, text, text) FROM PUBLIC;
