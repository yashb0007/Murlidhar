CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS private;

DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM (
    'PENDING_COUNTER_PAY', 'APPROVED_PAID', 'REJECTED', 'EXPIRED', 'COMPLETED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_mode AS ENUM ('CASH', 'COUNTER_UPI');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.staff_role AS ENUM ('CASHIER', 'OWNER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  tagline text,
  phone text NOT NULL,
  maps_url text NOT NULL,
  min_stamp_inr integer NOT NULL DEFAULT 100 CHECK (min_stamp_inr > 0),
  reward_cap_inr integer NOT NULL DEFAULT 50 CHECK (reward_cap_inr > 0),
  token_ttl_min integer NOT NULL DEFAULT 30 CHECK (token_ttl_min > 0),
  next_token_number integer NOT NULL DEFAULT 101,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  id text NOT NULL,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN (
    'Pune''s Favourites', 'Thalis & Platters', 'Rice & Combos',
    'Dal Specials', 'Veg Specials', 'Punjabi & Breads', 'Desserts & Drinks'
  )),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_inr integer NOT NULL CHECK (price_inr > 0),
  meal_window text NOT NULL DEFAULT 'all_day'
    CHECK (meal_window IN ('breakfast', 'main_course', 'all_day')),
  is_available boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_id, id)
);

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+91[6-9][0-9]{9}$'),
  name text,
  opt_in_whatsapp boolean NOT NULL DEFAULT false,
  visit_count integer NOT NULL DEFAULT 0 CHECK (visit_count >= 0),
  last_visit_at timestamptz,
  last_stamp_at timestamptz,
  cooldown_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, phone_e164),
  UNIQUE (shop_id, id)
);

CREATE TABLE IF NOT EXISTS public.staff_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  role public.staff_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, id)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.customers(id),
  token_code text NOT NULL,
  items_json jsonb NOT NULL CHECK (jsonb_typeof(items_json) = 'array'),
  total_inr integer NOT NULL CHECK (total_inr >= 0),
  reward_applied_inr integer NOT NULL DEFAULT 0
    CHECK (reward_applied_inr >= 0 AND reward_applied_inr <= total_inr),
  status public.order_status NOT NULL DEFAULT 'PENDING_COUNTER_PAY',
  payment_mode public.payment_mode,
  reject_reason text,
  adjusted_note text,
  expires_at timestamptz NOT NULL,
  approved_by uuid REFERENCES public.staff_users(id),
  approved_at timestamptz,
  revived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, token_code),
  UNIQUE (shop_id, id),
  FOREIGN KEY (shop_id, customer_id)
    REFERENCES public.customers(shop_id, id)
);

CREATE INDEX IF NOT EXISTS idx_orders_pending
  ON public.orders (shop_id, expires_at)
  WHERE status = 'PENDING_COUNTER_PAY';
CREATE INDEX IF NOT EXISTS idx_orders_customer_created
  ON public.orders (customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.stamp_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id),
  order_id uuid REFERENCES public.orders(id),
  delta integer NOT NULL CHECK (delta IN (1, -5)),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_stamp_unique_earn
  ON public.stamp_ledger (order_id) WHERE delta = 1 AND order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_stamp_unique_redeem
  ON public.stamp_ledger (order_id) WHERE delta = -5 AND order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stamp_customer_created
  ON public.stamp_ledger (customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.whatsapp_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id),
  template_name text NOT NULL,
  wa_message_id text,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'sent', 'failed', 'opted_out')),
  failure_reason text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_whatsapp_campaign_daily
  ON public.whatsapp_campaigns (shop_id, created_at DESC, status);

CREATE TABLE IF NOT EXISTS public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  actor_staff_id uuid REFERENCES public.staff_users(id),
  action text NOT NULL,
  entity_id uuid NOT NULL,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_shop_created
  ON public.audit_events (shop_id, created_at DESC);

CREATE TABLE IF NOT EXISTS private.rate_limit_buckets (
  bucket_key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0)
);

CREATE OR REPLACE FUNCTION private.prevent_immutable_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'IMMUTABLE_LEDGER';
END;
$$;

DROP TRIGGER IF EXISTS stamp_ledger_immutable ON public.stamp_ledger;
CREATE TRIGGER stamp_ledger_immutable
  BEFORE UPDATE OR DELETE ON public.stamp_ledger
  FOR EACH ROW EXECUTE FUNCTION private.prevent_immutable_mutation();
DROP TRIGGER IF EXISTS audit_events_immutable ON public.audit_events;
CREATE TRIGGER audit_events_immutable
  BEFORE UPDATE OR DELETE ON public.audit_events
  FOR EACH ROW EXECUTE FUNCTION private.prevent_immutable_mutation();

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stamp_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

CREATE OR REPLACE FUNCTION private.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO private.rate_limit_buckets (bucket_key, window_started_at, request_count)
  VALUES (p_key, now(), 1)
  ON CONFLICT (bucket_key) DO UPDATE SET
    window_started_at = CASE
      WHEN private.rate_limit_buckets.window_started_at
        <= now() - make_interval(secs => p_window_seconds)
      THEN now() ELSE private.rate_limit_buckets.window_started_at END,
    request_count = CASE
      WHEN private.rate_limit_buckets.window_started_at
        <= now() - make_interval(secs => p_window_seconds)
      THEN 1 ELSE private.rate_limit_buckets.request_count + 1 END
  RETURNING request_count INTO v_count;
  RETURN v_count <= p_limit;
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
  v_customer_id uuid;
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

  INSERT INTO public.customers (shop_id, phone_e164, name, opt_in_whatsapp)
  VALUES (v_shop.id, p_phone_e164, nullif(trim(p_name), ''), coalesce(p_opt_in_whatsapp, false))
  ON CONFLICT (shop_id, phone_e164) DO UPDATE SET
    name = coalesce(EXCLUDED.name, customers.name),
    opt_in_whatsapp = public.customers.opt_in_whatsapp OR EXCLUDED.opt_in_whatsapp
  RETURNING id INTO v_customer_id;

  IF (
    SELECT count(*) FROM public.orders
    WHERE customer_id = v_customer_id
      AND status = 'PENDING_COUNTER_PAY'
      AND expires_at > now()
  ) >= 3 THEN
    RAISE EXCEPTION 'PENDING_ORDER_LIMIT' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.shops SET next_token_number = next_token_number + 1
  WHERE id = v_shop.id RETURNING next_token_number - 1 INTO v_number;
  v_token_code := '#M-' || lpad(v_number::text, 3, '0');
  v_expires_at := now() + make_interval(mins => v_shop.token_ttl_min);

  INSERT INTO public.orders (
    shop_id, customer_id, token_code, items_json, total_inr, expires_at
  ) VALUES (
    v_shop.id, v_customer_id, v_token_code, v_items, v_total, v_expires_at
  ) RETURNING id INTO v_order_id;

  RETURN jsonb_build_object(
    'orderId', v_order_id,
    'tokenCode', v_token_code,
    'totalInr', v_total,
    'expiresAt', v_expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_counter_order(
  p_order_id uuid,
  p_staff_id uuid,
  p_payment_mode public.payment_mode,
  p_revive boolean DEFAULT false,
  p_apply_reward boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_staff public.staff_users%ROWTYPE;
  v_shop public.shops%ROWTYPE;
  v_balance integer := 0;
  v_stamp_delta integer := 0;
  v_paid integer;
  v_discount integer := 0;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;

  SELECT * INTO v_staff FROM public.staff_users
  WHERE id = p_staff_id AND shop_id = v_order.shop_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;

  SELECT * INTO v_shop FROM public.shops WHERE id = v_order.shop_id;
  IF p_revive THEN
    IF NOT (
      (v_order.status = 'EXPIRED' OR
        (v_order.status = 'PENDING_COUNTER_PAY' AND v_order.expires_at <= now()))
      AND v_order.expires_at >= now() - interval '60 minutes'
    ) THEN
      RAISE EXCEPTION 'REVIVE_WINDOW_CLOSED' USING ERRCODE = 'P0001';
    END IF;
  ELSIF v_order.status <> 'PENDING_COUNTER_PAY' OR v_order.expires_at <= now() THEN
    RAISE EXCEPTION 'ORDER_EXPIRED_OR_CLOSED' USING ERRCODE = 'P0001';
  END IF;

  IF p_apply_reward THEN
    IF v_order.customer_id IS NULL OR v_order.reward_applied_inr > 0 THEN
      RAISE EXCEPTION 'ORDER_NOT_REDEEMABLE' USING ERRCODE = 'P0001';
    END IF;
    PERFORM 1 FROM public.customers WHERE id = v_order.customer_id FOR UPDATE;
    SELECT coalesce(sum(delta), 0) INTO v_balance
    FROM public.stamp_ledger WHERE customer_id = v_order.customer_id;
    IF v_balance < 5 THEN RAISE EXCEPTION 'REWARD_NOT_READY' USING ERRCODE = 'P0001'; END IF;
    v_discount := least(v_shop.reward_cap_inr, v_order.total_inr);
    INSERT INTO public.stamp_ledger (shop_id, customer_id, order_id, delta, reason)
    VALUES (v_order.shop_id, v_order.customer_id, p_order_id, -5, 'REWARD_REDEEMED');
    UPDATE public.orders SET reward_applied_inr = v_discount WHERE id = p_order_id;
  END IF;

  UPDATE public.orders SET
    status = 'APPROVED_PAID',
    payment_mode = p_payment_mode,
    approved_by = p_staff_id,
    approved_at = now(),
    revived_at = CASE WHEN p_revive THEN now() ELSE revived_at END
  WHERE id = p_order_id;

  v_paid := greatest(0, v_order.total_inr - v_order.reward_applied_inr - v_discount);
  IF v_order.customer_id IS NOT NULL THEN
    PERFORM 1 FROM public.customers WHERE id = v_order.customer_id FOR UPDATE;
    UPDATE public.customers SET
      visit_count = visit_count + 1,
      last_visit_at = now()
    WHERE id = v_order.customer_id;

    SELECT coalesce(sum(delta), 0) INTO v_balance
    FROM public.stamp_ledger WHERE customer_id = v_order.customer_id;

    IF v_paid >= v_shop.min_stamp_inr
      AND v_balance < 5
      AND NOT EXISTS (
        SELECT 1 FROM public.customers
        WHERE id = v_order.customer_id
          AND last_stamp_at >= now() - interval '4 hours'
      ) THEN
      INSERT INTO public.stamp_ledger (shop_id, customer_id, order_id, delta, reason)
      VALUES (v_order.shop_id, v_order.customer_id, p_order_id, 1, 'PAID_ORDER');
      UPDATE public.customers SET last_stamp_at = now() WHERE id = v_order.customer_id;
      v_stamp_delta := 1;
    END IF;
  END IF;

  INSERT INTO public.audit_events (
    shop_id, actor_staff_id, action, entity_id, payload_json
  ) VALUES (
    v_order.shop_id, p_staff_id,
    CASE WHEN p_revive THEN 'REVIVE_ORDER' ELSE 'APPROVE_ORDER' END,
    p_order_id,
    jsonb_build_object(
      'paymentMode', p_payment_mode,
      'totalInr', v_paid,
      'rewardAppliedInr', v_order.reward_applied_inr + v_discount,
      'stampDelta', v_stamp_delta,
      'tokenCode', v_order.token_code
    )
  );
  IF v_discount > 0 THEN
    INSERT INTO public.audit_events (
      shop_id, actor_staff_id, action, entity_id, payload_json
    ) VALUES (
      v_order.shop_id, p_staff_id, 'REDEEM_REWARD', p_order_id,
      jsonb_build_object('discountInr', v_discount, 'tokenCode', v_order.token_code)
    );
  END IF;

  RETURN jsonb_build_object(
    'orderId', p_order_id,
    'status', 'APPROVED_PAID',
    'stampDelta', v_stamp_delta,
    'rewardAppliedInr', v_discount,
    'paidInr', v_paid
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_walk_in_order(
  p_shop_slug text,
  p_staff_id uuid,
  p_phone_e164 text,
  p_items jsonb,
  p_payment_mode public.payment_mode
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

  UPDATE public.shops SET next_token_number = next_token_number + 1
  WHERE id = v_shop.id RETURNING next_token_number - 1 INTO v_number;
  v_token_code := '#M-' || lpad(v_number::text, 3, '0');

  INSERT INTO public.orders (
    shop_id, customer_id, token_code, items_json, total_inr, status,
    payment_mode, expires_at, approved_by, approved_at
  ) VALUES (
    v_shop.id, v_customer_id, v_token_code, v_items, v_total, 'APPROVED_PAID',
    p_payment_mode, now(), p_staff_id, now()
  ) RETURNING id INTO v_order_id;

  IF v_customer_id IS NOT NULL THEN
    UPDATE public.customers SET visit_count = visit_count + 1, last_visit_at = now()
    WHERE id = v_customer_id;
    SELECT coalesce(sum(delta), 0) INTO v_balance
    FROM public.stamp_ledger WHERE customer_id = v_customer_id;
    IF v_total >= v_shop.min_stamp_inr AND v_balance < 5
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
      'tokenCode', v_token_code, 'totalInr', v_total,
      'paymentMode', p_payment_mode, 'stampDelta', v_stamp_delta
    )
  );
  RETURN jsonb_build_object(
    'orderId', v_order_id, 'tokenCode', v_token_code,
    'totalInr', v_total, 'paymentMode', p_payment_mode, 'stampDelta', v_stamp_delta
  );
END;
$$;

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
      'name', menu.name,
      'priceInr', menu.price_inr,
      'qty', (requested.item->>'qty')::integer
    ) ORDER BY menu.sort_order),
    sum(menu.price_inr * (requested.item->>'qty')::integer)
  INTO v_count, v_items, v_total
  FROM jsonb_array_elements(p_items) AS requested(item)
  JOIN public.menu_items AS menu
    ON menu.shop_id = v_order.shop_id
    AND menu.id = (requested.item->>'menuItemId')
    AND menu.is_available
  WHERE coalesce((requested.item->>'qty')::integer, 0) BETWEEN 1 AND 50;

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

CREATE OR REPLACE FUNCTION public.reject_counter_order(
  p_order_id uuid,
  p_staff_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF v_order.status <> 'PENDING_COUNTER_PAY' OR v_order.expires_at <= now() THEN
    RAISE EXCEPTION 'ORDER_ALREADY_CLOSED' USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.staff_users
    WHERE id = p_staff_id AND shop_id = v_order.shop_id AND is_active
  ) THEN RAISE EXCEPTION 'STAFF_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;

  UPDATE public.orders SET status = 'REJECTED', reject_reason = p_reason
  WHERE id = p_order_id;
  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_order.shop_id, p_staff_id, 'REJECT_ORDER', p_order_id,
    jsonb_build_object('reason', p_reason, 'tokenCode', v_order.token_code)
  );
  RETURN jsonb_build_object('orderId', p_order_id, 'status', 'REJECTED');
END;
$$;

CREATE OR REPLACE FUNCTION public.create_menu_item(
  p_shop_slug text,
  p_staff_id uuid,
  p_item_id text,
  p_name text,
  p_category text,
  p_description text,
  p_price_inr integer,
  p_meal_window text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_item public.menu_items%ROWTYPE;
BEGIN
  SELECT * INTO v_shop FROM public.shops WHERE slug = p_shop_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'SHOP_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.staff_users
    WHERE id = p_staff_id AND shop_id = v_shop.id AND role = 'OWNER' AND is_active
  ) THEN RAISE EXCEPTION 'OWNER_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;
  IF p_price_inr <= 0 OR length(trim(p_name)) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'INVALID_MENU_ITEM' USING ERRCODE = 'P0001';
  END IF;
  IF p_category NOT IN (
    'Pune''s Favourites', 'Thalis & Platters', 'Rice & Combos',
    'Dal Specials', 'Veg Specials', 'Punjabi & Breads', 'Desserts & Drinks'
  ) THEN RAISE EXCEPTION 'INVALID_CATEGORY' USING ERRCODE = 'P0001'; END IF;
  IF p_meal_window NOT IN ('breakfast', 'main_course', 'all_day') THEN
    RAISE EXCEPTION 'INVALID_MEAL_WINDOW' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.menu_items (
    shop_id, id, name, category, description, price_inr, meal_window
  ) VALUES (
    v_shop.id, p_item_id, trim(p_name), p_category, coalesce(p_description, ''),
    p_price_inr, p_meal_window
  ) RETURNING * INTO v_item;
  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_shop.id, p_staff_id, 'ADD_MENU_ITEM', v_shop.id,
    jsonb_build_object('menuItemId', v_item.id, 'name', v_item.name, 'priceInr', v_item.price_inr)
  );
  RETURN to_jsonb(v_item);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_menu_item(
  p_shop_slug text,
  p_staff_id uuid,
  p_item_id text,
  p_price_inr integer DEFAULT NULL,
  p_meal_window text DEFAULT NULL,
  p_is_available boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_item public.menu_items%ROWTYPE;
  v_old_price integer;
BEGIN
  SELECT * INTO v_shop FROM public.shops WHERE slug = p_shop_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'SHOP_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.staff_users
    WHERE id = p_staff_id AND shop_id = v_shop.id AND role = 'OWNER' AND is_active
  ) THEN RAISE EXCEPTION 'OWNER_FORBIDDEN' USING ERRCODE = 'P0001'; END IF;
  IF p_price_inr IS NOT NULL AND p_price_inr <= 0 THEN
    RAISE EXCEPTION 'INVALID_PRICE' USING ERRCODE = 'P0001';
  END IF;
  IF p_meal_window IS NOT NULL AND p_meal_window NOT IN ('breakfast', 'main_course', 'all_day') THEN
    RAISE EXCEPTION 'INVALID_MEAL_WINDOW' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_item FROM public.menu_items
    WHERE shop_id = v_shop.id AND id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MENU_ITEM_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  v_old_price := v_item.price_inr;

  UPDATE public.menu_items SET
    price_inr = coalesce(p_price_inr, price_inr),
    meal_window = coalesce(p_meal_window, meal_window),
    is_available = coalesce(p_is_available, is_available),
    updated_at = now()
  WHERE shop_id = v_shop.id AND id = p_item_id
  RETURNING * INTO v_item;

  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_shop.id, p_staff_id, 'UPDATE_MENU_ITEM', v_shop.id,
    jsonb_build_object(
      'menuItemId', p_item_id,
      'oldPriceInr', v_old_price,
      'newPriceInr', v_item.price_inr,
      'mealWindow', v_item.meal_window,
      'isAvailable', v_item.is_available
    )
  );
  RETURN to_jsonb(v_item);
END;
$$;

CREATE OR REPLACE FUNCTION public.expire_order_tokens()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.orders SET status = 'EXPIRED'
  WHERE status = 'PENDING_COUNTER_PAY' AND expires_at <= now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  DELETE FROM private.rate_limit_buckets
  WHERE window_started_at < now() - interval '1 day';
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_winback_candidates(
  p_shop_slug text,
  p_template_name text,
  p_requested_limit integer DEFAULT 25
)
RETURNS TABLE (
  campaign_id uuid,
  customer_id uuid,
  phone_e164 text,
  customer_name text
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_sent_today integer;
  v_remaining integer;
  v_customer public.customers%ROWTYPE;
  v_campaign_id uuid;
BEGIN
  SELECT * INTO v_shop FROM public.shops WHERE slug = p_shop_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'SHOP_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(v_shop.id::text));
  SELECT count(*) INTO v_sent_today FROM public.whatsapp_campaigns
  WHERE shop_id = v_shop.id
    AND created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'
    AND status IN ('queued', 'sent');
  v_remaining := greatest(0, least(25, p_requested_limit) - v_sent_today);
  IF v_remaining = 0 THEN RETURN; END IF;

  FOR v_customer IN
    SELECT customer.* FROM public.customers AS customer
    WHERE customer.shop_id = v_shop.id
      AND customer.opt_in_whatsapp
      AND customer.visit_count >= 2
      AND customer.last_visit_at < now() - interval '21 days'
      AND (customer.cooldown_until IS NULL OR customer.cooldown_until <= now())
      AND NOT EXISTS (
        SELECT 1 FROM public.whatsapp_campaigns AS campaign
        WHERE campaign.customer_id = customer.id
          AND campaign.status IN ('queued', 'sent')
          AND campaign.created_at >= now() - interval '30 days'
      )
    ORDER BY customer.last_visit_at ASC
    LIMIT v_remaining
    FOR UPDATE OF customer SKIP LOCKED
  LOOP
    INSERT INTO public.whatsapp_campaigns (shop_id, customer_id, template_name, status)
    VALUES (v_shop.id, v_customer.id, p_template_name, 'queued')
    RETURNING id INTO v_campaign_id;
    campaign_id := v_campaign_id;
    customer_id := v_customer.id;
    phone_e164 := v_customer.phone_e164;
    customer_name := v_customer.name;
    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION private.consume_rate_limit(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_customer_order(text, text, text, boolean, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_counter_order(uuid, uuid, public.payment_mode, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_walk_in_order(text, uuid, text, jsonb, public.payment_mode) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.adjust_counter_order(uuid, uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reject_counter_order(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_menu_item(text, uuid, text, text, text, text, integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_menu_item(text, uuid, text, integer, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.expire_order_tokens() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_winback_candidates(text, text, integer) FROM PUBLIC;
