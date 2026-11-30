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
BEGIN
  SELECT * INTO v_staff
  FROM public.staff_users
  WHERE is_active
    AND role = p_role
    AND pin_lookup_hash = p_pin_material
    AND pin_hash = crypt(p_pin_material, pin_hash)
  LIMIT 1;

  IF NOT FOUND THEN
    IF NOT private.consume_rate_limit('local-test-pin:' || p_role::text || ':' || p_ip_hash, 5, 900) THEN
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

REVOKE ALL ON FUNCTION public.create_local_test_staff_session(text, public.staff_role, text, text) FROM PUBLIC;
