CREATE OR REPLACE FUNCTION public.void_counter_order(
  p_order_id uuid,
  p_staff_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_staff public.staff_users%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF v_order.status <> 'APPROVED_PAID' OR v_order.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'ORDER_NOT_VOIDABLE';
  END IF;

  SELECT * INTO v_staff FROM public.staff_users
  WHERE id = p_staff_id AND shop_id = v_order.shop_id AND is_active AND role = 'OWNER';
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN'; END IF;
  IF length(trim(p_reason)) < 3 OR length(trim(p_reason)) > 500 THEN
    RAISE EXCEPTION 'INVALID_REASON';
  END IF;

  IF v_order.customer_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.orders
    WHERE customer_id = v_order.customer_id
      AND id <> v_order.id
      AND status IN ('APPROVED_PAID', 'VOIDED')
      AND approved_at > v_order.approved_at
  ) THEN
    RAISE EXCEPTION 'LATER_CUSTOMER_ACTIVITY';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.stamp_ledger
    WHERE order_id = v_order.id AND delta = 1
  ) THEN
    INSERT INTO public.stamp_ledger (shop_id, customer_id, order_id, delta, reason)
    VALUES (v_order.shop_id, v_order.customer_id, v_order.id, -1, 'ORDER_VOID');
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.stamp_ledger
    WHERE order_id = v_order.id AND delta = -5
  ) THEN
    INSERT INTO public.stamp_ledger (shop_id, customer_id, order_id, delta, reason)
    VALUES (v_order.shop_id, v_order.customer_id, v_order.id, 5, 'ORDER_VOID');
  END IF;

  UPDATE public.orders
  SET status = 'VOIDED', voided_at = now(), void_reason = trim(p_reason)
  WHERE id = v_order.id;

  IF v_order.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET visit_count = greatest(visit_count - 1, 0),
        last_visit_at = (
          SELECT max(approved_at) FROM public.orders
          WHERE customer_id = v_order.customer_id
            AND status = 'APPROVED_PAID'
            AND id <> v_order.id
        ),
        last_stamp_at = (
          SELECT max(o.approved_at)
          FROM public.stamp_ledger AS earned
          JOIN public.orders AS o ON o.id = earned.order_id
          WHERE earned.customer_id = v_order.customer_id
            AND earned.delta = 1
            AND o.status = 'APPROVED_PAID'
            AND NOT EXISTS (
              SELECT 1 FROM public.stamp_ledger AS reversal
              WHERE reversal.order_id = earned.order_id AND reversal.delta = -1
            )
        )
    WHERE id = v_order.customer_id;
  END IF;

  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_order.shop_id, v_staff.id, 'ORDER_VOIDED', v_order.id,
    jsonb_build_object('reason', trim(p_reason), 'tokenCode', v_order.token_code)
  );

  RETURN jsonb_build_object('orderId', v_order.id, 'status', 'VOIDED');
END;
$$;

REVOKE ALL ON FUNCTION public.void_counter_order(uuid, uuid, text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.owner_dashboard_summary(
  p_staff_id uuid,
  p_range text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_start_date date;
  v_end_date date;
  v_start timestamptz;
  v_end timestamptz;
BEGIN
  SELECT * INTO v_staff FROM public.staff_users
  WHERE id = p_staff_id AND is_active AND role = 'OWNER';
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN'; END IF;

  IF p_range = 'today' THEN
    v_start_date := v_today;
    v_end_date := v_today + 1;
  ELSIF p_range = 'yesterday' THEN
    v_start_date := v_today - 1;
    v_end_date := v_today;
  ELSIF p_range = 'week' THEN
    v_start_date := v_today - 6;
    v_end_date := v_today + 1;
  ELSE
    RAISE EXCEPTION 'INVALID_RANGE';
  END IF;
  v_start := v_start_date::timestamp AT TIME ZONE 'Asia/Kolkata';
  v_end := v_end_date::timestamp AT TIME ZONE 'Asia/Kolkata';

  RETURN jsonb_build_object(
    'label',
      CASE p_range
        WHEN 'today' THEN 'Today · ' || to_char(v_start_date, 'DD Mon')
        WHEN 'yesterday' THEN 'Yesterday · ' || to_char(v_start_date, 'DD Mon')
        ELSE 'Last 7 days'
      END,
    'orders', (
      SELECT count(*) FROM public.orders
      WHERE shop_id = v_staff.shop_id AND status = 'APPROVED_PAID'
        AND approved_at >= v_start AND approved_at < v_end
    ),
    'repeatRate', coalesce((
      SELECT round(
        count(DISTINCT customer.id) FILTER (WHERE customer.visit_count > 1)::numeric
        * 100 / nullif(count(DISTINCT customer.id), 0)
      )
      FROM public.orders AS order_row
      JOIN public.customers AS customer ON customer.id = order_row.customer_id
      WHERE order_row.shop_id = v_staff.shop_id
        AND order_row.status = 'APPROVED_PAID'
        AND order_row.approved_at >= v_start AND order_row.approved_at < v_end
    ), 0),
    'stamps', coalesce((
      SELECT sum(delta) FROM public.stamp_ledger
      WHERE shop_id = v_staff.shop_id AND delta IN (1, -1)
        AND created_at >= v_start AND created_at < v_end
    ), 0),
    'rewards', (
      SELECT count(*) FROM public.orders
      WHERE shop_id = v_staff.shop_id AND status = 'APPROVED_PAID'
        AND reward_applied_inr > 0 AND approved_at >= v_start AND approved_at < v_end
    ),
    'dishes', coalesce((
      SELECT jsonb_agg(jsonb_build_object('name', dish.name, 'count', dish.qty) ORDER BY dish.qty DESC)
      FROM (
        SELECT item.value->>'name' AS name,
          sum(coalesce((item.value->>'qty')::integer, 0)) AS qty
        FROM public.orders AS order_row
        CROSS JOIN LATERAL jsonb_array_elements(order_row.items_json) AS item(value)
        WHERE order_row.shop_id = v_staff.shop_id
          AND order_row.status = 'APPROVED_PAID'
          AND order_row.approved_at >= v_start AND order_row.approved_at < v_end
        GROUP BY item.value->>'name'
        ORDER BY qty DESC
        LIMIT 6
      ) AS dish
    ), '[]'::jsonb),
    'hourly', coalesce((
      SELECT jsonb_agg(jsonb_build_object('hour', hour_bucket.label, 'orders', hour_bucket.qty) ORDER BY hour_bucket.hour_of_day)
      FROM (
        SELECT extract(hour FROM order_row.approved_at AT TIME ZONE 'Asia/Kolkata')::integer AS hour_of_day,
          to_char(date_trunc('hour', order_row.approved_at AT TIME ZONE 'Asia/Kolkata'), 'FMHH12 AM') AS label,
          count(*) AS qty
        FROM public.orders AS order_row
        WHERE order_row.shop_id = v_staff.shop_id
          AND order_row.status = 'APPROVED_PAID'
          AND order_row.approved_at >= v_start AND order_row.approved_at < v_end
        GROUP BY hour_of_day, label
      ) AS hour_bucket
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.owner_dashboard_summary(uuid, text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.save_daily_closeout(
  p_staff_id uuid,
  p_date date,
  p_opening_float_inr integer,
  p_counted_cash_inr integer,
  p_counted_upi_inr integer
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_staff public.staff_users%ROWTYPE;
  v_start timestamptz := p_date::timestamp AT TIME ZONE 'Asia/Kolkata';
  v_end timestamptz := (p_date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata';
  v_cash_sales integer;
  v_upi_sales integer;
  v_closeout public.daily_closeouts%ROWTYPE;
BEGIN
  SELECT * INTO v_staff FROM public.staff_users
  WHERE id = p_staff_id AND is_active AND role = 'OWNER';
  IF NOT FOUND THEN RAISE EXCEPTION 'STAFF_FORBIDDEN'; END IF;
  IF p_opening_float_inr < 0 OR p_counted_cash_inr < 0 OR p_counted_upi_inr < 0 THEN
    RAISE EXCEPTION 'INVALID_CLOSEOUT';
  END IF;

  SELECT
    coalesce(sum(total_inr - reward_applied_inr) FILTER (WHERE payment_mode = 'CASH'), 0),
    coalesce(sum(total_inr - reward_applied_inr) FILTER (WHERE payment_mode = 'COUNTER_UPI'), 0)
  INTO v_cash_sales, v_upi_sales
  FROM public.orders
  WHERE shop_id = v_staff.shop_id
    AND status = 'APPROVED_PAID'
    AND approved_at >= v_start AND approved_at < v_end;

  INSERT INTO public.daily_closeouts (
    shop_id, closeout_date, owner_staff_id, opening_float_inr,
    expected_cash_inr, counted_cash_inr, expected_upi_inr, counted_upi_inr
  )
  VALUES (
    v_staff.shop_id, p_date, v_staff.id, p_opening_float_inr,
    p_opening_float_inr + v_cash_sales, p_counted_cash_inr,
    v_upi_sales, p_counted_upi_inr
  )
  ON CONFLICT (shop_id, closeout_date) DO UPDATE SET
    owner_staff_id = EXCLUDED.owner_staff_id,
    opening_float_inr = EXCLUDED.opening_float_inr,
    expected_cash_inr = EXCLUDED.expected_cash_inr,
    counted_cash_inr = EXCLUDED.counted_cash_inr,
    expected_upi_inr = EXCLUDED.expected_upi_inr,
    counted_upi_inr = EXCLUDED.counted_upi_inr,
    updated_at = now()
  RETURNING * INTO v_closeout;

  INSERT INTO public.audit_events (shop_id, actor_staff_id, action, entity_id, payload_json)
  VALUES (
    v_staff.shop_id, v_staff.id, 'SAVE_CLOSEOUT', v_closeout.id,
    jsonb_build_object(
      'date', p_date,
      'cashVarianceInr', v_closeout.counted_cash_inr - v_closeout.expected_cash_inr,
      'upiVarianceInr', v_closeout.counted_upi_inr - v_closeout.expected_upi_inr
    )
  );

  RETURN to_jsonb(v_closeout);
END;
$$;

REVOKE ALL ON FUNCTION public.save_daily_closeout(uuid, date, integer, integer, integer) FROM PUBLIC;
