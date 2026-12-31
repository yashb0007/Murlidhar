-- Stamp reward redemption at the counter. Run against a migrated local database:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/tests/reward_redemption.sql
-- Everything runs in one transaction that is rolled back, so no data is kept.
BEGIN;

CREATE FUNCTION pg_temp.check_that(p_ok boolean, p_name text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', p_name; END IF;
  RAISE NOTICE 'ok: %', p_name;
END $$;

-- Runs a statement that must fail with the given message.
CREATE FUNCTION pg_temp.check_raises(p_sql text, p_message text, p_name text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_message text := 'no error';
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN v_message := SQLERRM;
  END;
  IF v_message <> p_message THEN
    RAISE EXCEPTION 'FAILED: % (expected %, got %)', p_name, p_message, v_message;
  END IF;
  RAISE NOTICE 'ok: %', p_name;
END $$;

CREATE FUNCTION pg_temp.balance(p_phone text) RETURNS integer LANGUAGE sql AS $$
  SELECT coalesce(sum(l.delta), 0)::integer FROM public.stamp_ledger l
  JOIN public.customers c ON c.id = l.customer_id WHERE c.phone_e164 = p_phone
$$;

CREATE FUNCTION pg_temp.give_stamps(p_phone text, p_count integer) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.customers (shop_id, phone_e164)
  SELECT id, p_phone FROM public.shops WHERE slug = 'murlidhar'
  ON CONFLICT DO NOTHING;
  INSERT INTO public.stamp_ledger (shop_id, customer_id, delta, reason)
  SELECT shop_id, id, 1, 'TEST' FROM public.customers, generate_series(1, p_count)
  WHERE phone_e164 = p_phone;
$$;

CREATE FUNCTION pg_temp.online_order(p_items jsonb, p_phone text) RETURNS uuid LANGUAGE sql AS $$
  SELECT (public.create_customer_order('murlidhar', p_phone, NULL, false, p_items, md5(random()::text))->>'orderId')::uuid
$$;

DO $$
DECLARE
  v_shop uuid := (SELECT id FROM public.shops WHERE slug = 'murlidhar');
  v_staff uuid;
  v_owner uuid;
  v_other_staff uuid;
  v_order uuid;
  v_result jsonb;
  -- Indori Poha is fixed at Rs 25 below: a Rs 25 bill and a Rs 150 bill
  v_small jsonb := '[{"menuItemId":"indori-poha","qty":1}]';
  v_large jsonb := '[{"menuItemId":"indori-poha","qty":6}]';
BEGIN
  UPDATE public.menu_items SET price_inr = 25, is_available = true
  WHERE shop_id = v_shop AND id = 'indori-poha';
  INSERT INTO public.staff_users (shop_id, display_name, role)
  VALUES (v_shop, 'Test Cashier', 'CASHIER') RETURNING id INTO v_staff;
  INSERT INTO public.staff_users (shop_id, display_name, role)
  VALUES (v_shop, 'Test Owner', 'OWNER') RETURNING id INTO v_owner;
  WITH other AS (
    INSERT INTO public.shops (slug, name, phone, maps_url)
    VALUES ('test-other', 'Other', '0', 'x') RETURNING id
  )
  INSERT INTO public.staff_users (shop_id, display_name, role)
  SELECT id, 'Other Cashier', 'CASHIER' FROM other RETURNING id INTO v_other_staff;

  -- Walk-in orders
  PERFORM pg_temp.give_stamps('+916000999001', 5);
  v_result := public.create_walk_in_order('murlidhar', v_staff, '+916000999001', v_large, 'CASH', true);
  v_order := (v_result->>'orderId')::uuid;
  PERFORM pg_temp.check_that((v_result->>'rewardAppliedInr')::int = 50 AND (v_result->>'paidInr')::int = 100,
    'walk-in reward takes Rs 50 off a Rs 150 bill');
  PERFORM pg_temp.check_that(pg_temp.balance('+916000999001') = 1,
    'walk-in reward spends 5 stamps and the Rs 100 paid earns 1');
  PERFORM pg_temp.check_that((SELECT reward_applied_inr = 50 AND total_inr = 150 FROM public.orders WHERE id = v_order),
    'walk-in order stores the discount');
  PERFORM pg_temp.check_that((SELECT count(*) = 1 FROM public.audit_events WHERE entity_id = v_order AND action = 'REDEEM_REWARD'),
    'walk-in redemption is audited');

  PERFORM public.void_counter_order(v_order, v_owner, 'test void');
  PERFORM pg_temp.check_that(pg_temp.balance('+916000999001') = 5, 'voiding a walk-in gives the reward stamps back');

  PERFORM pg_temp.give_stamps('+916000999002', 5);
  v_result := public.create_walk_in_order('murlidhar', v_staff, '+916000999002', v_small, 'CASH', true);
  PERFORM pg_temp.check_that((v_result->>'paidInr')::int = 0 AND pg_temp.balance('+916000999002') = 0,
    'reward never exceeds the bill and a free order earns no stamp');

  PERFORM pg_temp.give_stamps('+916000999003', 4);
  PERFORM pg_temp.check_raises(
    format('SELECT public.create_walk_in_order(%L, %L, %L, %L, %L, true)', 'murlidhar', v_staff, '+916000999003', v_large, 'CASH'),
    'REWARD_NOT_READY', 'walk-in reward needs 5 stamps');
  PERFORM pg_temp.check_raises(
    format('SELECT public.create_walk_in_order(%L, %L, NULL, %L, %L, true)', 'murlidhar', v_staff, v_large, 'CASH'),
    'ORDER_NOT_REDEEMABLE', 'walk-in reward needs a phone number');

  v_result := public.create_walk_in_order('murlidhar', v_staff, '+916000999003', v_large, 'CASH');
  PERFORM pg_temp.check_that((v_result->>'stampDelta')::int = 1 AND pg_temp.balance('+916000999003') = 5,
    'the previous 5-argument walk-in call still works');

  -- Online orders
  PERFORM pg_temp.give_stamps('+916000999004', 5);
  v_order := pg_temp.online_order(v_large, '+916000999099');
  PERFORM pg_temp.check_raises(
    format('SELECT public.link_order_customer(%L, %L, %L)', v_order, v_other_staff, '+916000999004'),
    'ORDER_NOT_FOUND', 'staff of another shop cannot link or detect the order');
  PERFORM pg_temp.check_raises(
    format('SELECT public.link_order_customer(%L, %L, %L)', v_order, v_staff, '12345'),
    'INVALID_PHONE', 'linking needs a valid phone number');
  PERFORM pg_temp.check_that((SELECT contact_phone_e164 = '+916000999099' AND customer_id IS NULL FROM public.orders WHERE id = v_order)
      AND NOT EXISTS (SELECT 1 FROM public.customers WHERE phone_e164 = '+916000999099'),
    'an online order keeps the typed phone without creating a customer');
  PERFORM public.link_order_customer(v_order, v_staff, NULL);
  PERFORM pg_temp.check_that((SELECT c.phone_e164 = '+916000999099' FROM public.orders o JOIN public.customers c ON c.id = o.customer_id WHERE o.id = v_order),
    'confirming without a number saves the typed phone as the customer');
  PERFORM public.link_order_customer(v_order, v_staff, '+916000999004');
  v_result := public.approve_counter_order(v_order, v_staff, 'CASH', false, true);
  PERFORM pg_temp.check_that((v_result->>'paidInr')::int = 100 AND pg_temp.balance('+916000999004') = 1,
    'a linked online order can redeem the reward');
  PERFORM pg_temp.check_that((SELECT count(*) = 1 FROM public.audit_events
      WHERE entity_id = v_order AND action = 'LINK_CUSTOMER' AND payload_json->>'phoneLast4' = '9004'),
    'linking is audited with only the last 4 digits');
  PERFORM pg_temp.check_raises(
    format('SELECT public.link_order_customer(%L, %L, %L)', v_order, v_staff, '+916000999005'),
    'ORDER_EXPIRED_OR_CLOSED', 'a paid order cannot be linked to another customer');

  v_order := pg_temp.online_order(v_large, '+916000999098');
  UPDATE public.orders SET expires_at = now() - interval '10 minutes' WHERE id = v_order;
  PERFORM public.link_order_customer(v_order, v_staff, '+916000999006');
  v_result := public.approve_counter_order(v_order, v_staff, 'CASH', true, false);
  PERFORM pg_temp.check_that(pg_temp.balance('+916000999006') = 1, 'an order linked before revival earns a stamp');

  v_order := pg_temp.online_order(v_large, '+916000999097');
  UPDATE public.orders SET expires_at = now() - interval '61 minutes' WHERE id = v_order;
  PERFORM pg_temp.check_raises(
    format('SELECT public.link_order_customer(%L, %L, %L)', v_order, v_staff, '+916000999006'),
    'ORDER_EXPIRED_OR_CLOSED', 'an order past the revive window cannot be linked');
END $$;

ROLLBACK;
