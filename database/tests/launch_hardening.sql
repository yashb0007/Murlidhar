-- Order numbers, shared networks, adjustments, erasing customers and saved closeouts.
-- Run with npm test. Everything runs in one transaction that is rolled back.
BEGIN;

CREATE FUNCTION pg_temp.check_that(p_ok boolean, p_name text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', p_name; END IF;
  RAISE NOTICE 'ok: %', p_name;
END $$;

CREATE FUNCTION pg_temp.online_order(p_phone text, p_items jsonb, p_ip text DEFAULT 'shop-wifi') RETURNS jsonb
LANGUAGE sql AS $$
  SELECT public.create_customer_order('murlidhar', p_phone, NULL, false, p_items, p_ip)
$$;

DO $$
DECLARE
  v_shop uuid := (SELECT id FROM public.shops WHERE slug = 'murlidhar');
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_poha jsonb := '[{"menuItemId":"indori-poha","qty":1}]';
  v_codes text[];
  v_cashier uuid;
  v_owner uuid;
  v_order uuid;
  v_result jsonb;
  v_expected integer;
BEGIN
  v_cashier := (public.provision_staff_user('murlidhar', 'Cashier', 'CASHIER', repeat('c', 64))->>'id')::uuid;
  v_owner := (public.provision_owner_user('murlidhar', 'Owner', 'sql-owner', repeat('a', 64))->>'id')::uuid;

  -- Order numbers
  UPDATE public.shops SET next_token_number = 7 WHERE id = v_shop;
  PERFORM pg_temp.check_that(pg_temp.online_order('+919876500001', v_poha)->>'tokenCode' = '#M-007', 'short numbers are padded');
  UPDATE public.shops SET next_token_number = 999 WHERE id = v_shop;
  SELECT array_agg(pg_temp.online_order('+91987650010' || n, v_poha)->>'tokenCode' ORDER BY n) INTO v_codes FROM generate_series(1, 3) AS n;
  PERFORM pg_temp.check_that(v_codes = ARRAY['#M-999', '#M-1000', '#M-1001'], 'online order numbers continue past 999');
  PERFORM pg_temp.check_that(
    public.create_walk_in_order('murlidhar', v_cashier, NULL, v_poha, 'CASH')->>'tokenCode' = '#M-1002',
    'walk-in order numbers continue past 999');

  -- Shared networks
  PERFORM pg_temp.online_order('+9198765002' || lpad(n::text, 2, '0'), v_poha, 'one-network') FROM generate_series(1, 30) AS n;
  PERFORM pg_temp.check_that(true, '30 customers on one network can order');

  -- Adjusting keeps the price the customer saw and dishes switched off since
  v_order := (pg_temp.online_order('+919876500003', '[{"menuItemId":"indori-poha","qty":2},{"menuItemId":"samosa","qty":1}]')->>'orderId')::uuid;
  SELECT total_inr INTO v_expected FROM public.orders WHERE id = v_order;
  UPDATE public.menu_items SET is_available = false WHERE id = 'samosa';
  UPDATE public.menu_items SET price_inr = price_inr + 10 WHERE id = 'indori-poha';
  v_result := public.adjust_counter_order(v_order, v_cashier, '[{"menuItemId":"indori-poha","qty":2},{"menuItemId":"samosa","qty":1}]');
  PERFORM pg_temp.check_that((v_result->>'totalInr')::integer = v_expected, 'an adjusted order keeps its prices and switched-off dish');
  BEGIN
    PERFORM public.adjust_counter_order(
      (pg_temp.online_order('+919876500004', v_poha)->>'orderId')::uuid, v_cashier, '[{"menuItemId":"samosa","qty":1}]');
    PERFORM pg_temp.check_that(false, 'a switched-off dish cannot be added');
  EXCEPTION WHEN raise_exception THEN
    PERFORM pg_temp.check_that(SQLERRM = 'MENU_ITEM_UNAVAILABLE', 'a switched-off dish cannot be added');
  END;

  -- Saved closeouts follow later approvals and voids
  PERFORM public.save_daily_closeout(v_owner, v_today, 100, 0, 0);
  SELECT expected_cash_inr INTO v_expected FROM public.daily_closeouts WHERE shop_id = v_shop AND closeout_date = v_today;
  v_result := public.create_walk_in_order('murlidhar', v_cashier, '+919876500005', '[{"menuItemId":"special-thali","qty":1}]', 'CASH');
  PERFORM pg_temp.check_that(
    (SELECT expected_cash_inr FROM public.daily_closeouts WHERE closeout_date = v_today) = v_expected + (v_result->>'paidInr')::integer,
    'an order after closing is added to the saved closeout');
  PERFORM public.void_counter_order((v_result->>'orderId')::uuid, v_owner, 'test void');
  PERFORM pg_temp.check_that(
    (SELECT expected_cash_inr FROM public.daily_closeouts WHERE closeout_date = v_today) = v_expected,
    'a voided order is taken out of the saved closeout');

  -- Erasing a customer
  PERFORM public.customer_sign_in('murlidhar', '+919876500005', 'Meera', 'home', 'erase-session');
  v_order := (pg_temp.online_order('+919876500005', v_poha, 'home')->>'orderId')::uuid;
  v_result := public.erase_customer(v_owner, '+919876500005');
  PERFORM pg_temp.check_that(v_result = '{"found": true, "orders": 2}', 'erasing finds linked and unlinked orders');
  PERFORM pg_temp.check_that(
    NOT EXISTS (SELECT 1 FROM public.customers AS t WHERE t::text LIKE '%9876500005%')
    AND NOT EXISTS (SELECT 1 FROM public.orders AS t WHERE t::text LIKE '%9876500005%')
    AND NOT EXISTS (SELECT 1 FROM public.audit_events AS t WHERE t.payload_json::text LIKE '%0005%')
    AND NOT EXISTS (SELECT 1 FROM private.rate_limit_buckets WHERE bucket_key LIKE '%9876500005%'),
    'the number is gone from every table');
  PERFORM pg_temp.check_that(public.erase_customer(v_owner, '+919876500005')->>'found' = 'false', 'erasing again finds nothing');
  PERFORM pg_temp.check_that(public.customer_account('erase-session') IS NULL, 'erasing signs the customer out');
  PERFORM public.customer_sign_in('murlidhar', '+919876500005', 'Someone', 'home', 'new-session');
  PERFORM pg_temp.check_that(
    (public.create_walk_in_order('murlidhar', v_cashier, '+919876500005', '[{"menuItemId":"special-thali","qty":1}]', 'CASH')->>'stampDelta')::integer = 1,
    'the same number can start again as a new customer');
END $$;

ROLLBACK;
