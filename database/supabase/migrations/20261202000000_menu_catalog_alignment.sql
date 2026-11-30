ALTER TABLE public.menu_items
  DROP CONSTRAINT IF EXISTS menu_items_category_check;

UPDATE public.menu_items
SET category = CASE
  WHEN category = 'Rice & Combos' THEN 'Rice & Comfort Combos'
  WHEN category = 'Punjabi & Breads'
    AND id IN ('pyaaz-paratha', 'sev-paratha', 'aaloo-paratha', 'paneer-paratha')
    THEN 'Indian Breads'
  WHEN category = 'Punjabi & Breads' THEN 'Punjabi Specials'
  WHEN category = 'Desserts & Drinks' THEN 'Desserts & Beverages'
  ELSE category
END
WHERE category IN ('Rice & Combos', 'Punjabi & Breads', 'Desserts & Drinks');

UPDATE public.menu_items AS menu
SET name = CASE menu.id
  WHEN 'tarri-poha' THEN 'Tarri Poha (Poha + Tarri)'
  WHEN 'pyaaz-kachori' THEN 'Pyaz Kachori'
  WHEN 'aaloo-paratha' THEN 'Aloo Paratha'
  WHEN 'jalebi-100g' THEN 'Jalebi (100g)'
  ELSE menu.name
END
FROM public.shops AS shop
WHERE menu.shop_id = shop.id
  AND shop.slug = 'murlidhar'
  AND menu.id IN ('tarri-poha', 'pyaaz-kachori', 'aaloo-paratha', 'jalebi-100g');

ALTER TABLE public.menu_items
  ADD CONSTRAINT menu_items_category_check CHECK (category IN (
    'Pune''s Favourites',
    'Thalis & Platters',
    'Rice & Comfort Combos',
    'Dal Specials',
    'Veg Specials',
    'Punjabi Specials',
    'Indian Breads',
    'Desserts & Beverages'
  ));

CREATE UNIQUE INDEX IF NOT EXISTS menu_items_shop_normalized_name_uidx
  ON public.menu_items (shop_id, lower(btrim(name)));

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
    'Pune''s Favourites',
    'Thalis & Platters',
    'Rice & Comfort Combos',
    'Dal Specials',
    'Veg Specials',
    'Punjabi Specials',
    'Indian Breads',
    'Desserts & Beverages'
  ) THEN RAISE EXCEPTION 'INVALID_CATEGORY' USING ERRCODE = 'P0001'; END IF;
  IF p_meal_window NOT IN ('breakfast', 'main_course', 'all_day') THEN
    RAISE EXCEPTION 'INVALID_MEAL_WINDOW' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.menu_items
    WHERE shop_id = v_shop.id AND lower(btrim(name)) = lower(btrim(p_name))
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_MENU_ITEM' USING ERRCODE = 'P0001';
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
