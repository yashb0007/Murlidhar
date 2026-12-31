-- Lets the counter redeem stamp rewards on walk-in orders, and link a customer's
-- phone to an online order so it can earn and redeem stamps.

-- Online orders keep the phone the customer typed. It is unverified, so it stays on the
-- order and only becomes a loyalty customer once a cashier confirms it in person.
ALTER TABLE public.orders
  ADD COLUMN contact_phone_e164 text
  CHECK (contact_phone_e164 ~ '^\+91[6-9][0-9]{9}$');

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

-- The old signature is replaced rather than overloaded: two versions would make the
-- existing 5-argument call ambiguous. The default keeps that call working.
DROP FUNCTION public.create_walk_in_order(text, uuid, text, jsonb, public.payment_mode);

CREATE FUNCTION public.create_walk_in_order(
  p_shop_slug text,
  p_staff_id uuid,
  p_phone_e164 text,
  p_items jsonb,
  p_payment_mode public.payment_mode,
  p_apply_reward boolean DEFAULT false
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
  v_number integer;
  v_balance integer := 0;
  v_stamp_delta integer := 0;
  v_discount integer := 0;
  v_paid integer;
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

  UPDATE public.shops SET next_token_number = next_token_number + 1
  WHERE id = v_shop.id RETURNING next_token_number - 1 INTO v_number;
  v_token_code := '#M-' || lpad(v_number::text, 3, '0');

  INSERT INTO public.orders (
    shop_id, customer_id, token_code, items_json, total_inr, reward_applied_inr, status,
    payment_mode, expires_at, approved_by, approved_at
  ) VALUES (
    v_shop.id, v_customer_id, v_token_code, v_items, v_total, v_discount, 'APPROVED_PAID',
    p_payment_mode, now(), p_staff_id, now()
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

-- A NULL phone confirms the one the customer typed with the online order.
CREATE FUNCTION public.link_order_customer(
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
    jsonb_build_object('tokenCode', v_order.token_code, 'phoneLast4', right(v_phone, 4))
  );
  RETURN jsonb_build_object('orderId', p_order_id, 'phoneLast4', right(v_phone, 4));
END;
$$;

REVOKE ALL ON FUNCTION public.create_walk_in_order(text, uuid, text, jsonb, public.payment_mode, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.link_order_customer(uuid, uuid, text) FROM PUBLIC;
