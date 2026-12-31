-- Customer accounts. Anyone can order, but only an account collects orders and stamps, and
-- only once staff approve the order. Every changed function keeps its arguments.

ALTER TABLE public.customers ADD COLUMN account_created_at timestamptz;

CREATE TABLE public.customer_sessions (
  session_hash text PRIMARY KEY,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_sessions_customer_idx ON public.customer_sessions (customer_id);
ALTER TABLE public.customer_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_sessions FROM PUBLIC;

-- Orders already waiting keep the number, but count only once it has an account.
UPDATE public.orders AS o
SET contact_phone_e164 = coalesce(o.contact_phone_e164, c.phone_e164), customer_id = NULL
FROM public.customers AS c
WHERE c.id = o.customer_id AND o.status IN ('PENDING_COUNTER_PAY', 'EXPIRED');

-- The customer's id, or NULL when the phone has no account.
CREATE FUNCTION private.account_id(p_shop_id uuid, p_phone_e164 text)
RETURNS uuid
LANGUAGE sql STABLE
SET search_path = public, pg_temp
AS $$
  SELECT id FROM public.customers
  WHERE shop_id = p_shop_id AND phone_e164 = p_phone_e164 AND account_created_at IS NOT NULL
$$;

CREATE FUNCTION private.first_name(p_name text)
RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
  SELECT lower(split_part(btrim(regexp_replace(p_name, '\s+', ' ', 'g')), ' ', 1))
$$;

-- Creates the account the first time, then signs in when the first name matches. There is
-- no code by SMS, so an account must never show or allow more than its two counts.
CREATE FUNCTION public.customer_sign_in(
  p_shop_slug text,
  p_phone_e164 text,
  p_name text,
  p_ip_hash text,
  p_session_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_shop_id uuid;
  v_customer public.customers%ROWTYPE;
  v_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
  v_phone_key text;
  v_ip_key text;
BEGIN
  SELECT id INTO v_shop_id FROM public.shops WHERE slug = p_shop_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'SHOP_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF p_phone_e164 !~ '^\+91[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'INVALID_PHONE' USING ERRCODE = 'P0001';
  END IF;
  IF v_name IS NULL OR length(v_name) NOT BETWEEN 2 AND 60 THEN
    RAISE EXCEPTION 'INVALID_NAME' USING ERRCODE = 'P0001';
  END IF;

  v_phone_key := 'account:phone:' || v_shop_id || ':' || p_phone_e164;
  v_ip_key := 'account:ip:' || v_shop_id || ':' || p_ip_hash;
  IF NOT private.rate_limit_available(v_phone_key, 5, 900)
    OR NOT private.rate_limit_available(v_ip_key, 30, 900) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'RATE_LIMITED');
  END IF;

  SELECT * INTO v_customer FROM public.customers
  WHERE id = private.account_id(v_shop_id, p_phone_e164);
  IF NOT FOUND THEN
    IF NOT private.consume_rate_limit('account:new:' || v_shop_id || ':' || p_ip_hash, 30, 3600) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'RATE_LIMITED');
    END IF;
    INSERT INTO public.customers AS existing (shop_id, phone_e164, name, account_created_at)
    VALUES (v_shop_id, p_phone_e164, v_name, now())
    ON CONFLICT (shop_id, phone_e164) DO UPDATE
      SET name = EXCLUDED.name, account_created_at = EXCLUDED.account_created_at
      WHERE existing.account_created_at IS NULL
    RETURNING * INTO v_customer;
    IF NOT FOUND THEN
      -- The same person tapped twice, and the other request created the account.
      SELECT * INTO v_customer FROM public.customers
      WHERE id = private.account_id(v_shop_id, p_phone_e164);
    END IF;
    -- An order that is still waiting counts for the new account once staff approve it.
    UPDATE public.orders SET customer_id = v_customer.id
    WHERE shop_id = v_shop_id AND contact_phone_e164 = p_phone_e164 AND customer_id IS NULL
      AND status IN ('PENDING_COUNTER_PAY', 'EXPIRED');
  END IF;

  IF private.first_name(v_customer.name) IS DISTINCT FROM private.first_name(v_name) THEN
    PERFORM private.consume_rate_limit(v_phone_key, 5, 900), private.consume_rate_limit(v_ip_key, 30, 900);
    RETURN jsonb_build_object('ok', false, 'reason', 'NAME_MISMATCH');
  END IF;

  DELETE FROM public.customer_sessions WHERE expires_at <= now();
  INSERT INTO public.customer_sessions (session_hash, customer_id, expires_at)
  VALUES (p_session_hash, v_customer.id, now() + interval '90 days');
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- The phone is for placing orders on the server. Never send it to the browser.
CREATE FUNCTION public.customer_account(p_session_hash text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'phone', customer.phone_e164,
    'name', customer.name,
    'orders', (SELECT count(*) FROM public.orders
               WHERE customer_id = customer.id AND status = 'APPROVED_PAID'),
    'stamps', (SELECT greatest(coalesce(sum(delta), 0), 0) FROM public.stamp_ledger
               WHERE customer_id = customer.id)
  )
  FROM public.customer_sessions AS session
  JOIN public.customers AS customer ON customer.id = session.customer_id
  WHERE session.session_hash = p_session_hash AND session.expires_at > now()
    AND customer.account_created_at IS NOT NULL
$$;

CREATE FUNCTION public.customer_sign_out(p_session_hash text)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  DELETE FROM public.customer_sessions WHERE session_hash = p_session_hash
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

  -- Anyone can order, so these limits are what keeps junk out of the queue. The IP limit
  -- leaves room for customers who share the shop Wi-Fi or a mobile network.
  IF NOT private.consume_rate_limit('phone:' || v_shop.id || ':' || p_phone_e164, 3, 1800)
    OR NOT private.consume_rate_limit('ip:' || v_shop.id || ':' || p_ip_hash, 30, 1800) THEN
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
    v_shop.id, private.account_id(v_shop.id, p_phone_e164), p_phone_e164, v_token_code, v_items, v_total, v_expires_at
  ) RETURNING id INTO v_order_id;

  RETURN jsonb_build_object(
    'orderId', v_order_id,
    'tokenCode', v_token_code,
    'totalInr', v_total,
    'expiresAt', v_expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_walk_in_order(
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
        'paidInr', v_saved.total_inr - v_saved.reward_applied_inr,
        'hasAccount', v_saved.customer_id IS NOT NULL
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
    -- Without an account the sale still goes through, but it earns nothing.
    SELECT id INTO v_customer_id FROM public.customers
    WHERE id = private.account_id(v_shop.id, p_phone_e164) FOR UPDATE;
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
    shop_id, customer_id, contact_phone_e164, token_code, items_json, total_inr, reward_applied_inr, status,
    payment_mode, expires_at, approved_by, approved_at, client_request_id, client_request_hash
  ) VALUES (
    v_shop.id, v_customer_id, p_phone_e164, v_token_code, v_items, v_total, v_discount, 'APPROVED_PAID',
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
    'rewardAppliedInr', v_discount, 'paidInr', v_paid,
    'hasAccount', v_customer_id IS NOT NULL
  );
END;
$$;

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

  v_customer_id := private.account_id(v_staff.shop_id, v_phone);
  IF v_customer_id IS NULL THEN RAISE EXCEPTION 'ACCOUNT_REQUIRED' USING ERRCODE = 'P0001'; END IF;

  UPDATE public.orders SET customer_id = v_customer_id WHERE id = p_order_id;
  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_staff.shop_id, p_staff_id, 'LINK_CUSTOMER', p_order_id,
    jsonb_build_object('tokenCode', v_order.token_code)
  );
  RETURN jsonb_build_object('orderId', p_order_id, 'phoneLast4', right(v_phone, 4));
END;
$$;

CREATE OR REPLACE FUNCTION public.erase_customer(p_staff_id uuid, p_phone_e164 text)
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
  SET phone_e164 = NULL, name = NULL, opt_in_whatsapp = false, account_created_at = NULL, erased_at = now()
  WHERE id = v_customer_id;
  DELETE FROM public.customer_sessions WHERE customer_id = v_customer_id;
  DELETE FROM private.rate_limit_buckets
  WHERE bucket_key IN (
    'phone:' || v_shop_id || ':' || p_phone_e164,
    'account:phone:' || v_shop_id || ':' || p_phone_e164
  );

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

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
REVOKE ALL ON FUNCTION public.customer_sign_in(text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.customer_account(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.customer_sign_out(text) FROM PUBLIC;
