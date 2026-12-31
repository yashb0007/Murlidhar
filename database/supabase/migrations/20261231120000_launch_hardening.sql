-- Fixes found in the pre-launch audit. Every changed function still accepts the old
-- arguments, so run this before deploying the matching app version.

ALTER TABLE public.orders
  ADD COLUMN client_request_id uuid,
  ADD COLUMN client_request_hash text;
CREATE UNIQUE INDEX orders_client_request_uidx
  ON public.orders (shop_id, client_request_id) WHERE client_request_id IS NOT NULL;

-- 1. Order numbers -----------------------------------------------------------------------

-- lpad() also cuts longer text down, so number 1001 used to become #M-100 again and every
-- order after it failed.
CREATE FUNCTION private.next_token_code(p_shop_id uuid)
RETURNS text
LANGUAGE sql
SET search_path = public, pg_temp
AS $$
  UPDATE public.shops SET next_token_number = next_token_number + 1
  WHERE id = p_shop_id
  RETURNING '#M-' || lpad((next_token_number - 1)::text, greatest(3, length((next_token_number - 1)::text)), '0')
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

  -- Shop Wi-Fi and mobile networks put many customers behind one IP, so that limit is only
  -- a backstop. Turnstile and the per-phone limit do the real work.
  IF NOT private.consume_rate_limit('phone:' || v_shop.id || ':' || p_phone_e164, 3, 1800)
    OR NOT private.consume_rate_limit('ip:' || v_shop.id || ':' || p_ip_hash, 60, 1800) THEN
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

  v_token_code := private.next_token_code(v_shop.id);
  v_expires_at := now() + make_interval(mins => v_shop.token_ttl_min);

  INSERT INTO public.orders (
    shop_id, customer_id, contact_phone_e164, token_code, items_json, total_inr, expires_at
  ) VALUES (
    v_shop.id, NULL, p_phone_e164, v_token_code, v_items, v_total, v_expires_at
  ) RETURNING id INTO v_order_id;

  RETURN jsonb_build_object(
    'orderId', v_order_id,
    'tokenCode', v_token_code,
    'totalInr', v_total,
    'expiresAt', v_expires_at
  );
END;
$$;

-- 2. Walk-in orders are saved once, even when the counter retries -------------------------

DROP FUNCTION public.create_walk_in_order(text, uuid, text, jsonb, public.payment_mode, boolean);

CREATE FUNCTION public.create_walk_in_order(
  p_shop_slug text,
  p_staff_id uuid,
  p_phone_e164 text,
  p_items jsonb,
  p_payment_mode public.payment_mode,
  p_apply_reward boolean DEFAULT false,
  p_request_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_staff public.staff_users%ROWTYPE;
  v_customer_id uuid;
  v_order_id uuid;
  v_token_code text;
  v_items jsonb;
  v_total integer;
  v_count integer;
  v_balance integer := 0;
  v_stamp_delta integer := 0;
  v_discount integer := 0;
  v_paid integer;
  v_saved public.orders%ROWTYPE;
  v_request_hash text := md5(concat_ws('|', p_items, p_payment_mode, p_apply_reward, p_phone_e164));
BEGIN
  SELECT * INTO v_shop FROM public.shops WHERE slug = p_shop_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'SHOP_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO v_staff FROM public.staff_users
  WHERE id = p_staff_id AND shop_id = v_shop.id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;
  IF p_phone_e164 IS NOT NULL AND p_phone_e164 !~ '^\+91[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'INVALID_PHONE' USING ERRCODE = 'P0001';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1
    OR jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'INVALID_ORDER' USING ERRCODE = 'P0001';
  END IF;

  -- A retry after a lost connection returns the order that was already saved.
  IF p_request_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
    SELECT * INTO v_saved FROM public.orders
    WHERE shop_id = v_shop.id AND client_request_id = p_request_id;
    IF FOUND THEN
      IF v_saved.client_request_hash IS DISTINCT FROM v_request_hash THEN
        RAISE EXCEPTION 'WALK_IN_ALREADY_SAVED' USING ERRCODE = 'P0001';
      END IF;
      RETURN jsonb_build_object(
        'orderId', v_saved.id, 'tokenCode', v_saved.token_code,
        'totalInr', v_saved.total_inr, 'paymentMode', v_saved.payment_mode,
        'stampDelta', (SELECT count(*) FROM public.stamp_ledger WHERE order_id = v_saved.id AND delta = 1),
        'rewardAppliedInr', v_saved.reward_applied_inr,
        'paidInr', v_saved.total_inr - v_saved.reward_applied_inr
      );
    END IF;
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
    AND menu.is_available
  WHERE coalesce((requested.item->>'qty')::integer, 0) BETWEEN 1 AND 50;

  IF v_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'MENU_ITEM_UNAVAILABLE' USING ERRCODE = 'P0001';
  END IF;
  IF (
    SELECT count(DISTINCT requested.item->>'menuItemId')
    FROM jsonb_array_elements(p_items) AS requested(item)
  ) <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'DUPLICATE_MENU_ITEM' USING ERRCODE = 'P0001';
  END IF;

  IF p_phone_e164 IS NOT NULL THEN
    INSERT INTO public.customers (shop_id, phone_e164)
    VALUES (v_shop.id, p_phone_e164)
    ON CONFLICT (shop_id, phone_e164) DO NOTHING;
    SELECT id INTO v_customer_id FROM public.customers
    WHERE shop_id = v_shop.id AND phone_e164 = p_phone_e164 FOR UPDATE;
  END IF;

  IF p_apply_reward THEN
    IF v_customer_id IS NULL THEN
      RAISE EXCEPTION 'ORDER_NOT_REDEEMABLE' USING ERRCODE = 'P0001';
    END IF;
    -- The customer row is locked above, so one set of stamps cannot be spent twice.
    SELECT coalesce(sum(delta), 0) INTO v_balance
    FROM public.stamp_ledger WHERE customer_id = v_customer_id;
    IF v_balance < 5 THEN RAISE EXCEPTION 'REWARD_NOT_READY' USING ERRCODE = 'P0001'; END IF;
    v_discount := least(v_shop.reward_cap_inr, v_total);
  END IF;
  v_paid := v_total - v_discount;

  v_token_code := private.next_token_code(v_shop.id);

  INSERT INTO public.orders (
    shop_id, customer_id, token_code, items_json, total_inr, reward_applied_inr, status,
    payment_mode, expires_at, approved_by, approved_at, client_request_id, client_request_hash
  ) VALUES (
    v_shop.id, v_customer_id, v_token_code, v_items, v_total, v_discount, 'APPROVED_PAID',
    p_payment_mode, now(), p_staff_id, now(), p_request_id, v_request_hash
  ) RETURNING id INTO v_order_id;

  IF v_discount > 0 THEN
    INSERT INTO public.stamp_ledger (shop_id, customer_id, order_id, delta, reason)
    VALUES (v_shop.id, v_customer_id, v_order_id, -5, 'REWARD_REDEEMED');
  END IF;

  IF v_customer_id IS NOT NULL THEN
    UPDATE public.customers SET visit_count = visit_count + 1, last_visit_at = now()
    WHERE id = v_customer_id;
    SELECT coalesce(sum(delta), 0) INTO v_balance
    FROM public.stamp_ledger WHERE customer_id = v_customer_id;
    IF v_paid >= v_shop.min_stamp_inr AND v_balance < 5
      AND NOT EXISTS (
        SELECT 1 FROM public.customers
        WHERE id = v_customer_id AND last_stamp_at >= now() - interval '4 hours'
      ) THEN
      INSERT INTO public.stamp_ledger (shop_id, customer_id, order_id, delta, reason)
      VALUES (v_shop.id, v_customer_id, v_order_id, 1, 'WALK_IN_ORDER');
      UPDATE public.customers SET last_stamp_at = now() WHERE id = v_customer_id;
      v_stamp_delta := 1;
    END IF;
  END IF;

  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_shop.id, p_staff_id, 'WALK_IN_ORDER', v_order_id,
    jsonb_build_object(
      'tokenCode', v_token_code, 'totalInr', v_paid,
      'rewardAppliedInr', v_discount,
      'paymentMode', p_payment_mode, 'stampDelta', v_stamp_delta
    )
  );
  IF v_discount > 0 THEN
    INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
    VALUES (
      v_shop.id, p_staff_id, 'REDEEM_REWARD', v_order_id,
      jsonb_build_object('discountInr', v_discount, 'tokenCode', v_token_code)
    );
  END IF;
  RETURN jsonb_build_object(
    'orderId', v_order_id, 'tokenCode', v_token_code,
    'totalInr', v_total, 'paymentMode', p_payment_mode, 'stampDelta', v_stamp_delta,
    'rewardAppliedInr', v_discount, 'paidInr', v_paid
  );
END;
$$;

-- 3. Adjusting a waiting order keeps its original prices and any dish switched off since ---

CREATE OR REPLACE FUNCTION public.adjust_counter_order(
  p_order_id uuid,
  p_staff_id uuid,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_items jsonb;
  v_total integer;
  v_count integer;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF v_order.status <> 'PENDING_COUNTER_PAY' OR v_order.expires_at <= now() THEN
    RAISE EXCEPTION 'ORDER_EXPIRED_OR_CLOSED' USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.staff_users
    WHERE id = p_staff_id AND shop_id = v_order.shop_id AND is_active
  ) THEN RAISE EXCEPTION 'STAFF_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1
    OR jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'INVALID_ORDER' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*), jsonb_agg(jsonb_build_object(
      'menuItemId', menu.id,
      'name', coalesce(ordered.item->>'name', menu.name),
      'priceInr', coalesce((ordered.item->>'priceInr')::integer, menu.price_inr),
      'qty', (requested.item->>'qty')::integer
    ) ORDER BY menu.sort_order),
    sum(coalesce((ordered.item->>'priceInr')::integer, menu.price_inr) * (requested.item->>'qty')::integer)
  INTO v_count, v_items, v_total
  FROM jsonb_array_elements(p_items) AS requested(item)
  JOIN public.menu_items AS menu
    ON menu.shop_id = v_order.shop_id
    AND menu.id = (requested.item->>'menuItemId')
  LEFT JOIN jsonb_array_elements(v_order.items_json) AS ordered(item)
    ON ordered.item->>'menuItemId' = menu.id
  WHERE coalesce((requested.item->>'qty')::integer, 0) BETWEEN 1 AND 50
    AND (menu.is_available OR ordered.item IS NOT NULL);

  IF v_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'MENU_ITEM_UNAVAILABLE' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.orders SET
    items_json = v_items,
    total_inr = v_total,
    adjusted_note = 'Adjusted by counter'
  WHERE id = p_order_id;
  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_order.shop_id, p_staff_id, 'ADJUST_ORDER', p_order_id,
    jsonb_build_object('oldTotalInr', v_order.total_inr, 'newTotalInr', v_total)
  );

  RETURN jsonb_build_object('orderId', p_order_id, 'totalInr', v_total, 'items', v_items);
END;
$$;

-- 4. Sign-in limits ----------------------------------------------------------------------

-- A device that has signed in before has its own allowance. Wrong guesses from strangers
-- only use up the shared one, so they cannot lock the shop's own devices out.
CREATE FUNCTION private.login_limits(
  p_scope text,
  p_ip_hash text,
  p_subject text,
  p_device_hash text
)
RETURNS TABLE (bucket_key text, max_failures integer, window_seconds integer)
LANGUAGE sql IMMUTABLE
AS $$
  SELECT p_scope || ':device:' || p_device_hash, 5, 900 WHERE p_device_hash IS NOT NULL
  UNION ALL SELECT p_scope || ':device-day:' || p_device_hash, 30, 86400 WHERE p_device_hash IS NOT NULL
  UNION ALL SELECT p_scope || ':ip:' || p_ip_hash, 5, 900 WHERE p_device_hash IS NULL
  UNION ALL SELECT p_scope || ':all:' || p_subject, 25, 900 WHERE p_device_hash IS NULL
  UNION ALL SELECT p_scope || ':all-day:' || p_subject, 50, 86400 WHERE p_device_hash IS NULL
$$;

CREATE FUNCTION private.login_blocked(p_scope text, p_ip_hash text, p_subject text, p_device_hash text)
RETURNS boolean
LANGUAGE sql
SET search_path = private, pg_temp
AS $$
  SELECT bool_or(NOT private.rate_limit_available(bucket_key, max_failures, window_seconds))
  FROM private.login_limits(p_scope, p_ip_hash, p_subject, p_device_hash)
$$;

CREATE FUNCTION private.record_failed_login(p_scope text, p_ip_hash text, p_subject text, p_device_hash text)
RETURNS void
LANGUAGE sql
SET search_path = private, pg_temp
AS $$
  SELECT private.consume_rate_limit(bucket_key, max_failures, window_seconds)
  FROM private.login_limits(p_scope, p_ip_hash, p_subject, p_device_hash)
$$;

DROP FUNCTION public.create_staff_pin_session(text, text, text);

CREATE FUNCTION public.create_staff_pin_session(
  p_pin_material text,
  p_ip_hash text,
  p_session_hash text,
  p_device_hash text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
BEGIN
  IF private.login_blocked('staff-pin', p_ip_hash, 'murlidhar', p_device_hash) THEN
    RETURN jsonb_build_object('ok', false, 'rate_limited', true);
  END IF;

  SELECT * INTO v_staff
  FROM public.staff_users
  WHERE is_active AND role = 'CASHIER'
    AND pin_lookup_hash = p_pin_material
    AND pin_hash = crypt(p_pin_material, pin_hash)
  LIMIT 1;

  IF NOT FOUND THEN
    PERFORM private.record_failed_login('staff-pin', p_ip_hash, 'murlidhar', p_device_hash);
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

DROP FUNCTION public.create_owner_password_session(text, text, text, text, text);

-- The limit is now checked before the password. Before, a correct guess still worked after it.
CREATE FUNCTION public.create_owner_password_session(
  p_username text,
  p_password_material text,
  p_ip_hash text,
  p_username_hash text,
  p_session_hash text,
  p_device_hash text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
BEGIN
  IF private.login_blocked('owner-password', p_ip_hash, p_username_hash, p_device_hash) THEN
    RETURN jsonb_build_object('ok', false, 'rate_limited', true);
  END IF;

  SELECT * INTO v_staff
  FROM public.staff_users
  WHERE is_active
    AND role = 'OWNER'
    AND lower(username) = lower(trim(p_username))
    AND password_hash = crypt(p_password_material, password_hash)
  LIMIT 1;

  IF NOT FOUND THEN
    PERFORM private.record_failed_login('owner-password', p_ip_hash, p_username_hash, p_device_hash);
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

CREATE FUNCTION public.reset_owner_password(
  p_shop_slug text,
  p_username text,
  p_password_material text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
BEGIN
  IF p_password_material !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_PASSWORD_MATERIAL';
  END IF;
  UPDATE public.staff_users
  SET password_hash = crypt(p_password_material, gen_salt('bf', 12))
  WHERE role = 'OWNER'
    AND lower(username) = lower(trim(p_username))
    AND shop_id = (SELECT id FROM public.shops WHERE slug = p_shop_slug)
  RETURNING * INTO v_staff;
  IF NOT FOUND THEN RAISE EXCEPTION 'OWNER_NOT_FOUND'; END IF;

  UPDATE public.staff_sessions SET revoked_at = now()
  WHERE staff_id = v_staff.id AND revoked_at IS NULL;
  INSERT INTO public.audit_events (shop_id, action, entity_id)
  VALUES (v_staff.shop_id, 'OWNER_PASSWORD_RESET', v_staff.id);
  RETURN jsonb_build_object('id', v_staff.id, 'username', v_staff.username);
END;
$$;

-- 5. Customer data deletion --------------------------------------------------------------

-- Bills and the append-only ledger must stay, so erasing removes everything that says whose
-- they were. The phone is nullable only for that.
ALTER TABLE public.customers
  ALTER COLUMN phone_e164 DROP NOT NULL,
  ADD COLUMN erased_at timestamptz,
  ADD CONSTRAINT customers_phone_unless_erased CHECK (phone_e164 IS NOT NULL OR erased_at IS NOT NULL);

-- The audit log cannot be edited later, so it no longer stores part of the phone number.
CREATE OR REPLACE FUNCTION public.link_order_customer(
  p_order_id uuid,
  p_staff_id uuid,
  p_phone_e164 text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_customer_id uuid;
  v_phone text;
BEGIN
  SELECT * INTO v_staff FROM public.staff_users WHERE id = p_staff_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO v_order FROM public.orders
  WHERE id = p_order_id AND shop_id = v_staff.shop_id
  FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  -- Expired orders stay linkable while they can still be revived.
  IF v_order.status NOT IN ('PENDING_COUNTER_PAY', 'EXPIRED')
    OR v_order.expires_at < now() - interval '60 minutes' THEN
    RAISE EXCEPTION 'ORDER_EXPIRED_OR_CLOSED' USING ERRCODE = 'P0001';
  END IF;
  v_phone := coalesce(p_phone_e164, v_order.contact_phone_e164);
  IF v_phone IS NULL OR v_phone !~ '^\+91[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'INVALID_PHONE' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.customers (shop_id, phone_e164)
  VALUES (v_staff.shop_id, v_phone)
  ON CONFLICT (shop_id, phone_e164) DO NOTHING;
  SELECT id INTO v_customer_id FROM public.customers
  WHERE shop_id = v_staff.shop_id AND phone_e164 = v_phone;

  UPDATE public.orders SET customer_id = v_customer_id WHERE id = p_order_id;
  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_staff.shop_id, p_staff_id, 'LINK_CUSTOMER', p_order_id,
    jsonb_build_object('tokenCode', v_order.token_code)
  );
  RETURN jsonb_build_object('orderId', p_order_id, 'phoneLast4', right(v_phone, 4));
END;
$$;

CREATE FUNCTION public.erase_customer(p_staff_id uuid, p_phone_e164 text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_shop_id uuid;
  v_customer_id uuid;
  v_orders integer;
BEGIN
  SELECT shop_id INTO v_shop_id FROM public.staff_users
  WHERE id = p_staff_id AND role = 'OWNER' AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;
  IF p_phone_e164 IS NULL OR p_phone_e164 !~ '^\+91[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'INVALID_PHONE' USING ERRCODE = 'P0001';
  END IF;

  SELECT id INTO v_customer_id FROM public.customers
  WHERE shop_id = v_shop_id AND phone_e164 = p_phone_e164;

  -- Orders first, then the customer: the same lock order as approving an order.
  UPDATE public.orders
  SET contact_phone_e164 = NULL, client_request_id = NULL, client_request_hash = NULL
  WHERE shop_id = v_shop_id
    AND (contact_phone_e164 = p_phone_e164 OR customer_id = v_customer_id);
  GET DIAGNOSTICS v_orders = ROW_COUNT;

  UPDATE public.whatsapp_campaigns
  SET wa_message_id = NULL, failure_reason = NULL,
      status = CASE WHEN status = 'queued' THEN 'opted_out' ELSE status END
  WHERE customer_id = v_customer_id;
  UPDATE public.customers
  SET phone_e164 = NULL, name = NULL, opt_in_whatsapp = false, erased_at = now()
  WHERE id = v_customer_id;
  DELETE FROM private.rate_limit_buckets
  WHERE bucket_key = 'phone:' || v_shop_id || ':' || p_phone_e164;

  IF v_customer_id IS NULL AND v_orders = 0 THEN
    RETURN jsonb_build_object('found', false, 'orders', 0);
  END IF;
  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_shop_id, p_staff_id, 'ERASE_CUSTOMER', coalesce(v_customer_id, v_shop_id),
    jsonb_build_object('orders', v_orders)
  );
  RETURN jsonb_build_object('found', true, 'orders', v_orders);
END;
$$;

-- 6. Saved closeouts follow later approvals and voids --------------------------------------

CREATE FUNCTION private.sync_saved_closeout()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_was_paid boolean := TG_OP = 'UPDATE' AND OLD.status = 'APPROVED_PAID';
  v_amount integer := NEW.total_inr - NEW.reward_applied_inr;
BEGIN
  IF v_was_paid = (NEW.status = 'APPROVED_PAID') THEN RETURN NULL; END IF;
  IF v_was_paid THEN v_amount := -v_amount; END IF;
  UPDATE public.daily_closeouts SET
    expected_cash_inr = expected_cash_inr + CASE WHEN NEW.payment_mode = 'CASH' THEN v_amount ELSE 0 END,
    expected_upi_inr = expected_upi_inr + CASE WHEN NEW.payment_mode = 'COUNTER_UPI' THEN v_amount ELSE 0 END
  WHERE shop_id = NEW.shop_id
    AND closeout_date = (NEW.approved_at AT TIME ZONE 'Asia/Kolkata')::date;
  RETURN NULL;
END;
$$;
CREATE TRIGGER orders_sync_saved_closeout
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION private.sync_saved_closeout();

-- PostgreSQL lets everyone run a new function unless told otherwise.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_walk_in_order(text, uuid, text, jsonb, public.payment_mode, boolean, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staff_pin_session(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_owner_password_session(text, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_owner_password(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.erase_customer(uuid, text) FROM PUBLIC;
