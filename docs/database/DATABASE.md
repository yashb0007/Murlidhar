# 4. Database Architecture & Seed Catalog (PostgreSQL)

## 4.1 Schema Overview (Core Tables)
Simplified for reading. The migrations in `database/supabase/migrations/` are the source of truth.

```sql
CREATE TYPE order_status AS ENUM ('PENDING_COUNTER_PAY', 'APPROVED_PAID', 'REJECTED', 'EXPIRED', 'COMPLETED', 'VOIDED');
CREATE TYPE payment_mode AS ENUM ('CASH', 'COUNTER_UPI');
CREATE TYPE staff_role AS ENUM ('CASHIER', 'OWNER');

CREATE TABLE shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT,
  phone TEXT NOT NULL,
  maps_url TEXT NOT NULL,
  min_stamp_inr INT NOT NULL DEFAULT 100,
  reward_cap_inr INT NOT NULL DEFAULT 50,
  token_ttl_min INT NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE menu_items (
  id TEXT NOT NULL, -- slug; primary key is (shop_id, id)
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  price_inr INT NOT NULL CHECK (price_inr > 0),
  meal_window TEXT NOT NULL DEFAULT 'all_day', -- 'breakfast' | 'main_course' | 'all_day'
  is_available BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  phone_e164 TEXT, -- NULL only after erase_customer()
  name TEXT,
  account_created_at TIMESTAMPTZ, -- NULL until the customer creates an account
  opt_in_whatsapp BOOLEAN NOT NULL DEFAULT false,
  visit_count INT NOT NULL DEFAULT 0,
  last_visit_at TIMESTAMPTZ,
  last_stamp_at TIMESTAMPTZ,
  cooldown_until TIMESTAMPTZ,
  erased_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (shop_id, phone_e164)
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id), -- set only when the phone has an account
  contact_phone_e164 TEXT, -- the number given with the order, unverified
  token_code TEXT NOT NULL, -- e.g. #M-104, then #M-1000 and up
  client_request_id UUID, client_request_hash TEXT, -- stop a retried walk-in charging twice
  items_json JSONB NOT NULL,
  total_inr INT NOT NULL CHECK (total_inr >= 0),
  reward_applied_inr INT NOT NULL DEFAULT 0,
  status order_status NOT NULL DEFAULT 'PENDING_COUNTER_PAY',
  payment_mode payment_mode,
  reject_reason TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_orders_pending ON orders (shop_id, expires_at) WHERE status = 'PENDING_COUNTER_PAY';

CREATE TABLE stamp_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id),
  order_id UUID REFERENCES orders(id),
  delta INT NOT NULL CHECK (delta IN (1, -1, -5, 5)) -- -1 and 5 reverse a voided order,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_stamp_unique_earn ON stamp_ledger (order_id) WHERE delta > 0;

CREATE TABLE staff_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  role staff_role NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  pin_hash TEXT, pin_lookup_hash TEXT, -- cashiers
  username TEXT, password_hash TEXT    -- owners
);

CREATE TABLE whatsapp_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id),
  template_name TEXT NOT NULL,
  wa_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  actor_staff_id UUID REFERENCES staff_users(id),
  action TEXT NOT NULL,
  entity_id UUID NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 4.2 Atomic Approval RPC (`approve_counter_order`)
- Locks the `orders` row with `SELECT * FROM orders WHERE id = p_order_id FOR UPDATE NOWAIT`.
- Verifies `status = 'PENDING_COUNTER_PAY'` and `expires_at > now()`.
- Updates `orders.status = 'APPROVED_PAID'`, `payment_mode = p_mode`, `approved_by = p_staff_id`, `approved_at = now()`.
- Updates `customers.visit_count = visit_count + 1` and `last_visit_at = now()` (even when `total_inr < 100`).
- If `total_inr >= 100` AND (`last_stamp_at IS NULL OR last_stamp_at < now() - interval '4 hours'`), inserts `+1` into `stamp_ledger` and updates `last_stamp_at = now()`.
- Inserts `APPROVE_ORDER` into `audit_events`.

## 4.3 Murlidhar Menu Seed (57 Unique Items, Deduplicated)
- **Pune's Favourites (Breakfast):** Indori Poha (25), Tarri Poha (Poha + Tarri, 35), Samosa (25), Dahi Samosa (50), Tarri Samosa (35), Dal Kachori (25), Aaloo Kachori (25), Pyaz Kachori (25), Dahi Kachori (50), Tarri Kachori (35).
- **Thalis & Platters:** Veg Thali (120), Poori Bhaji Thali (150), Special Thali (170), Dal Bati Thali (220), Dal Bafla Thali (250).
- **Rice & Comfort Combos:** Poori Bhaji (80), Jeera Rice (110), Chole Bhature (120), Kadhi Khichdi (140), Veg Fried Rice (140), Veg Biryani (160).
- **Desserts & Beverages:** Butter Milk (30), Lassi (50), Jalebi (100g, 40).
- **Dal Specials:** Dal Fry (130), Jeera Dal Fry (140), Dal Tadka (140), Butter Dal Fry (150), Dal Kolhapuri (150), Jeera Dal Tadka (150), Ghee Dal Fry (160), Dal Punjabi Tadka (160).
- **Veg Specials:** Aloo Jeera (120), Shev Bhaji (130), Bhindi Fry (140), Aloo Gobi (150), Aloo Matar (150), Bhindi Kurkuri (160), Chana Masala (160), Shev Doodh (160), Green Peas Masala (170), Mix Veg (180), Veg Kolhapuri (190).
- **Punjabi Specials:** Matar Paneer (200), Palak Paneer (220), Kadhai Paneer (240), Kaju Curry (240), Kaju Masala (250), Paneer Bhurji (250), Paneer Butter Masala (250), Paneer Kolhapuri (250), Kaju Paneer Masala (260), Shahi Paneer Masala (260).
- **Indian Breads:** Pyaaz Paratha (70), Sev Paratha (70), Aloo Paratha (80), Paneer Paratha (100).

## 4.4 Implemented Supabase migration
- Schema and functions live in `database/supabase/migrations/`; `database/supabase/seed.sql` loads the canonical 57-item catalog from `src/shared/menu-data.ts`. These are portable PostgreSQL migrations, run locally with Docker PostgreSQL and in production against Supabase PostgreSQL.
- Menu item IDs are stable text slugs to preserve the app's existing cart IDs. Menu descriptions, availability, sort order, and `updated_at` are stored with each item.
- `private.rate_limit_buckets` is an internal auxiliary table for the documented order and sign-in limits.
- A saved `daily_closeouts` row follows later approvals and voids for that day through a trigger on `orders`.
- `erase_customer` removes a customer's personal data. Never put phone numbers in `audit_events`: it cannot be edited later.
- `customer_sign_in` creates an account or signs in to one, and `customer_sessions` holds a SHA-256 hash of each session token. Stamps and order counts belong to accounts only.
- Orders without an account have no customer. Customer orders store server-priced item snapshots; client-supplied prices are never trusted.
- `approve_counter_order` handles ordinary approvals, revivals, and optional reward use in one transaction. Reward stamps are deducted only on approval; visits update on every paid order and earned stamps follow the ₹100 and four-hour rules.
- Ledger and audit rows are protected by append-only triggers. The API connects through the server-only `DATABASE_URL`. Supabase's `anon` and `authenticated` roles have no access to any table or function.
- Staff PINs are stored as bcrypt hashes and peppered HMAC lookup hashes; sessions are opaque random tokens stored only as SHA-256 hashes.
- Apply locally with `npm run db:start` and `npm run db:migrate` as described in [../setup/SETUP.md](../setup/SETUP.md).
