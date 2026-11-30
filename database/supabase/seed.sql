INSERT INTO public.shops (
  slug, name, tagline, phone, maps_url, min_stamp_inr, reward_cap_inr, token_ttl_min, next_token_number
)
VALUES (
  'murlidhar',
  'Murlidhar Taste Of Indore',
  'Shuddh Bhi.. Swaad Bhi..',
  '+91 95618 45472',
  'https://share.google/CcPtltjmIQ6ZlYMM4',
  100,
  50,
  30,
  101
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  phone = EXCLUDED.phone,
  maps_url = EXCLUDED.maps_url,
  min_stamp_inr = EXCLUDED.min_stamp_inr,
  reward_cap_inr = EXCLUDED.reward_cap_inr,
  token_ttl_min = EXCLUDED.token_ttl_min;

INSERT INTO public.menu_items (shop_id, id, category, name, price_inr, meal_window, description, is_available, sort_order)
SELECT s.id, seed.id, seed.category, seed.name, seed.price_inr, seed.meal_window, seed.description, seed.is_available, seed.sort_order
FROM public.shops s
CROSS JOIN (VALUES
  ('indori-poha', 'Pune''s Favourites', 'Indori Poha', 25, 'breakfast', 'Flattened rice, Ratlami sev & jeeravan masala', true, 0),
  ('tarri-poha', 'Pune''s Favourites', 'Tarri Poha (Poha + Tarri)', 35, 'breakfast', 'Indori poha topped with spicy chana tarri', true, 1),
  ('samosa', 'Pune''s Favourites', 'Samosa', 25, 'breakfast', 'Crisp pastry filled with spiced potato', true, 2),
  ('dahi-samosa', 'Pune''s Favourites', 'Dahi Samosa', 50, 'breakfast', 'Crushed samosa with sweet curd, chutneys & sev', true, 3),
  ('tarri-samosa', 'Pune''s Favourites', 'Tarri Samosa', 35, 'breakfast', 'Samosa served hot with spicy tarri', true, 4),
  ('dal-kachori', 'Pune''s Favourites', 'Dal Kachori', 25, 'breakfast', 'Flaky lentil-stuffed Indori kachori', true, 5),
  ('aaloo-kachori', 'Pune''s Favourites', 'Aaloo Kachori', 25, 'breakfast', 'Crispy kachori with spiced potato filling', true, 6),
  ('pyaaz-kachori', 'Pune''s Favourites', 'Pyaz Kachori', 25, 'breakfast', 'Golden onion-spiced kachori', true, 7),
  ('dahi-kachori', 'Pune''s Favourites', 'Dahi Kachori', 50, 'breakfast', 'Kachori with sweet curd, chutneys & sev', true, 8),
  ('tarri-kachori', 'Pune''s Favourites', 'Tarri Kachori', 35, 'breakfast', 'Kachori served in hot spiced tarri', true, 9),
  ('veg-thali', 'Thalis & Platters', 'Veg Thali', 120, 'main_course', '2 Sabji, Dal, Rice, 4 Roti, Papad & Pickle', true, 10),
  ('poori-bhaji-thali', 'Thalis & Platters', 'Poori Bhaji Thali', 150, 'main_course', 'Hot pooris with aloo bhaji, dal, rice & sweet', true, 11),
  ('special-thali', 'Thalis & Platters', 'Special Thali', 170, 'main_course', 'Paneer dish, Veg dish, Dal, Jeera Rice, Butter Roti & Sweet', true, 12),
  ('dal-bati-thali', 'Thalis & Platters', 'Dal Bati Thali', 220, 'main_course', 'Traditional roasted bati with panchmel dal & churma', true, 13),
  ('dal-bafla-thali', 'Thalis & Platters', 'Dal Bafla Thali', 250, 'main_course', 'Indori ghee-dipped bafla with spicy dal & ladoo', true, 14),
  ('poori-bhaji', 'Rice & Comfort Combos', 'Poori Bhaji', 80, 'all_day', '5 hot pooris with homestyle aloo bhaji', true, 15),
  ('jeera-rice', 'Rice & Comfort Combos', 'Jeera Rice', 110, 'main_course', 'Basmati rice tempered with roasted cumin', true, 16),
  ('chole-bhature', 'Rice & Comfort Combos', 'Chole Bhature', 120, 'all_day', '2 fluffy bhature with spiced Punjabi chole', true, 17),
  ('kadhi-khichdi', 'Rice & Comfort Combos', 'Kadhi Khichdi', 140, 'main_course', 'Comforting moong dal khichdi with Indori kadhi', true, 18),
  ('veg-fried-rice', 'Rice & Comfort Combos', 'Veg Fried Rice', 140, 'main_course', 'Wok-tossed rice with fresh vegetables', true, 19),
  ('veg-biryani', 'Rice & Comfort Combos', 'Veg Biryani', 160, 'main_course', 'Aromatic spiced basmati rice with vegetables & raita', true, 20),
  ('dal-fry', 'Dal Specials', 'Dal Fry', 130, 'main_course', 'Yellow toor dal tempered with onion & tomato', true, 21),
  ('jeera-dal-fry', 'Dal Specials', 'Jeera Dal Fry', 140, 'main_course', 'Toor dal finished with fragrant cumin tadka', true, 22),
  ('dal-tadka', 'Dal Specials', 'Dal Tadka', 140, 'main_course', 'Double-tempered yellow dal with red chilli & garlic', true, 23),
  ('butter-dal-fry', 'Dal Specials', 'Butter Dal Fry', 150, 'main_course', 'Rich dal fry finished with Amul butter', true, 24),
  ('dal-kolhapuri', 'Dal Specials', 'Dal Kolhapuri', 150, 'main_course', 'Fiery Kolhapuri-spiced lentil curry', true, 25),
  ('jeera-dal-tadka', 'Dal Specials', 'Jeera Dal Tadka', 150, 'main_course', 'Cumin-heavy smoky dal tadka', true, 26),
  ('ghee-dal-fry', 'Dal Specials', 'Ghee Dal Fry', 160, 'main_course', 'Pure desi ghee tempered dal fry', true, 27),
  ('dal-punjabi-tadka', 'Dal Specials', 'Dal Punjabi Tadka', 160, 'main_course', 'Thick dhaba-style Punjabi dal tadka', true, 28),
  ('aloo-jeera', 'Veg Specials', 'Aloo Jeera', 120, 'main_course', 'Diced potatoes tossed in roasted cumin & spices', true, 29),
  ('shev-bhaji', 'Veg Specials', 'Shev Bhaji', 130, 'main_course', 'Khandeshi-style spiced gravy topped with thick sev', true, 30),
  ('bhindi-fry', 'Veg Specials', 'Bhindi Fry', 140, 'main_course', 'Pan-tossed okra with onion & dry spices', true, 31),
  ('aloo-gobi', 'Veg Specials', 'Aloo Gobi', 150, 'main_course', 'Cauliflower florets & potatoes in homestyle masala', true, 32),
  ('aloo-matar', 'Veg Specials', 'Aloo Matar', 150, 'main_course', 'Potatoes & green peas in tomato-onion gravy', true, 33),
  ('bhindi-kurkuri', 'Veg Specials', 'Bhindi Kurkuri', 160, 'main_course', 'Crispy fried spiced okra strips', true, 34),
  ('chana-masala', 'Veg Specials', 'Chana Masala', 160, 'main_course', 'Chickpeas simmered in tangy Indori masala', true, 35),
  ('shev-doodh', 'Veg Specials', 'Shev Doodh', 160, 'main_course', 'Signature Indori Ratlami sev in creamy milk gravy', true, 36),
  ('green-peas-masala', 'Veg Specials', 'Green Peas Masala', 170, 'main_course', 'Sweet green peas in spiced cashew-tomato gravy', true, 37),
  ('mix-veg', 'Veg Specials', 'Mix Veg', 180, 'main_course', 'Seasonal vegetables cooked in rich masala', true, 38),
  ('veg-kolhapuri', 'Veg Specials', 'Veg Kolhapuri', 190, 'main_course', 'Mixed vegetables in spicy Kolhapuri red masala', true, 39),
  ('matar-paneer', 'Punjabi Specials', 'Matar Paneer', 200, 'main_course', 'Fresh paneer cubes & green peas in rich gravy', true, 40),
  ('palak-paneer', 'Punjabi Specials', 'Palak Paneer', 220, 'main_course', 'Soft paneer simmered in smooth spinach gravy', true, 41),
  ('kadhai-paneer', 'Punjabi Specials', 'Kadhai Paneer', 240, 'main_course', 'Paneer & capsicum tossed in roasted coriander masala', true, 42),
  ('kaju-curry', 'Punjabi Specials', 'Kaju Curry', 240, 'main_course', 'Roasted whole cashews in creamy mild gravy', true, 43),
  ('kaju-masala', 'Punjabi Specials', 'Kaju Masala', 250, 'main_course', 'Cashew nuts cooked in rich spiced tomato gravy', true, 44),
  ('paneer-bhurji', 'Punjabi Specials', 'Paneer Bhurji', 250, 'main_course', 'Scrambled fresh paneer with onion, tomato & chillies', true, 45),
  ('paneer-butter-masala', 'Punjabi Specials', 'Paneer Butter Masala', 250, 'main_course', 'Classic velvety tomato-butter paneer curry', true, 46),
  ('paneer-kolhapuri', 'Punjabi Specials', 'Paneer Kolhapuri', 250, 'main_course', 'Paneer in fiery Kolhapuri coconut-chilli masala', true, 47),
  ('kaju-paneer-masala', 'Punjabi Specials', 'Kaju Paneer Masala', 260, 'main_course', 'Roasted cashews & paneer in signature rich gravy', true, 48),
  ('shahi-paneer-masala', 'Punjabi Specials', 'Shahi Paneer Masala', 260, 'main_course', 'Royal saffron-cashew gravy with soft paneer', true, 49),
  ('pyaaz-paratha', 'Indian Breads', 'Pyaaz Paratha', 70, 'all_day', 'Whole wheat paratha stuffed with spiced onions', true, 50),
  ('sev-paratha', 'Indian Breads', 'Sev Paratha', 70, 'all_day', 'Indori special crispy Ratlami sev stuffed paratha', true, 51),
  ('aaloo-paratha', 'Indian Breads', 'Aloo Paratha', 80, 'all_day', 'Classic spiced potato paratha served with curd & pickle', true, 52),
  ('paneer-paratha', 'Indian Breads', 'Paneer Paratha', 100, 'all_day', 'Grated spiced paneer paratha served hot', true, 53),
  ('butter-milk', 'Desserts & Beverages', 'Butter Milk', 30, 'all_day', 'Chilled spiced chaas with roasted cumin', true, 54),
  ('lassi', 'Desserts & Beverages', 'Lassi', 50, 'all_day', 'Thick sweet Punjabi-style curd lassi', true, 55),
  ('jalebi-100g', 'Desserts & Beverages', 'Jalebi (100g)', 40, 'all_day', 'Crisp warm sugar-syrup Indori jalebi', true, 56)
) AS seed(id, category, name, price_inr, meal_window, description, is_available, sort_order)
WHERE s.slug = 'murlidhar'
ON CONFLICT (shop_id, id) DO UPDATE SET
  category = EXCLUDED.category,
  name = EXCLUDED.name,
  price_inr = EXCLUDED.price_inr,
  meal_window = EXCLUDED.meal_window,
  description = EXCLUDED.description,
  is_available = EXCLUDED.is_available,
  sort_order = EXCLUDED.sort_order;

UPDATE public.menu_items AS menu
SET image_url = '/images/menu/' || menu.id || '.webp'
FROM public.shops AS shop
WHERE menu.shop_id = shop.id
  AND shop.slug = 'murlidhar';
