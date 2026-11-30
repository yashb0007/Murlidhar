ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS image_url text;

UPDATE public.menu_items AS menu
SET image_url = '/images/menu/' || menu.id || '.webp'
FROM public.shops AS shop
WHERE menu.shop_id = shop.id
  AND shop.slug = 'murlidhar'
  AND menu.image_url IS DISTINCT FROM '/images/menu/' || menu.id || '.webp';
