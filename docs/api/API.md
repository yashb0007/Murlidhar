# 5. Backend API & Cron Specification

## 5.1 Public Customer Endpoints
- `GET /api/menu?shop=murlidhar`: Returns available `menu_items` in sort order + shop metadata (`phone`, `maps_url`, `min_stamp_inr=100`).
- `POST /api/tokens`:
  - **Body:** `{ phone?: string, items: [{ menuItemId: string, qty: number }] }`
  - **Logic:** Normalizes phone to `+91XXXXXXXXXX`, or uses the signed-in customer's when `phone` is omitted, applies the phone (3) and IP (30) limits per 30 minutes, recomputes `total_inr` from DB prices, sets `expires_at = now() + 30 min`, returns `{ orderId, tokenCode, totalInr, expiresAt }`.
- `GET /api/tokens/[uuid]`: Returns token status, itemized breakdown, `expires_at`, and payment result. It never returns the phone number or stamp balance.
- `POST /api/account`: Body `{ name, phone }`. Creates the account the first time, then signs in when the first name matches. Five wrong names pause a number for 15 minutes.
- `GET /api/account`: Returns `{ customer: { name, orders, stamps } }`, or `{ customer: null }` when signed out. `DELETE` signs out. Neither returns the phone number or any order details.

## 5.2 Cashier Endpoints (Authenticated `CASHIER` or `OWNER`)
- `GET /api/counter/queue`: Lists `PENDING_COUNTER_PAY` orders (`expires_at > now()`) plus recently expired orders (`<= 60 min`) for optional revive.
- `PATCH /api/counter/tokens/[id]/adjust`: Replaces/updates `items_json` and recomputes `total_inr` before approval. Dishes already on the order keep their price and stay allowed after being switched off; writes `ADJUST_ORDER` to `audit_events`.
- `POST /api/counter/tokens/[id]/approve`: Body `{ paymentMode: 'CASH' | 'COUNTER_UPI' }`. Calls `approve_counter_order` RPC.
- `POST /api/counter/tokens/[id]/reject`: Body `{ reason: 'UNPAID' | 'CANCELLED' }`. Marks `REJECTED` and logs `audit_events`.
- `POST /api/counter/tokens/[id]/revive`: Re-opens and approves an `EXPIRED` token within 60 min of expiry; logs `REVIVE_ORDER`.
- `PUT /api/counter/tokens/[id]/customer`: Body `{ phone? }`. Links a pending or revivable order to the account with that phone, or with the phone on the order when omitted. Returns `409` when the number has no account; writes `LINK_CUSTOMER` to `audit_events`.
- `POST /api/counter/rewards/quote`: Body `{ orderId }`, or `{ phone }` for a walk-in. Checks eligibility without consuming stamps. Pass `applyReward: true` to the approval or walk-in endpoint to redeem atomically with payment.
- `POST /api/counter/walk-in`: Body `{ items, phone?, paymentMode, applyReward?, requestId? }`. Reprices and approves a counter sale in one database transaction. Send the same `requestId` (32 hex characters) when retrying: the saved order is returned instead of charging again, and changed contents get `409`.
- `POST /api/owner/menu`: Adds a menu item with its category, price, description, and meal window.

## 5.3 Owner & Cron Endpoints
- `GET /api/owner/closeout?date=YYYY-MM-DD`: Returns Cash total, Counter UPI total, Rejection count, ₹50 rewards redeemed, the audit log and any saved closeout for that day (today by default).
- `POST /api/owner/closeout`: Saves the counted totals for today or a past day.
- `POST /api/owner/customers/erase`: Body `{ phone }`. Deletes a customer's number, name and loyalty link, and returns `{ found, orders }`. Bills stay without the number.
- `GET /api/cron/expire-tokens` (Daily at 00:00 IST, `Authorization: Bearer CRON_SECRET`): Cleans up tokens past `expires_at`; approval and reads enforce expiry immediately.
- `GET /api/cron/winback` (Daily 10:00 AM IST): Sends Meta WhatsApp Cloud API templates (max 25/day) to customers with `opt_in_whatsapp = true`, `visit_count >= 2`, `last_visit_at < now() - 21 days`, and `cooldown_until < now()`.
- `POST /api/webhooks/whatsapp`: Verifies Meta HMAC signature; sets `opt_in_whatsapp = false` on `blocked` or `STOP` replies.

## 5.4 Implemented route behavior
- `GET /api/staff/session` returns `{ staff: null }` when signed out.
- Staff endpoints require the HttpOnly staff-session cookie; active staff and shop roles are resolved server-side.
- `POST /api/tokens` is open to everyone. Its `items` contain only `{ menuItemId, qty }`; PostgreSQL loads current prices, enforces limits, and creates the expiring token. The order is linked to the account with that phone, if there is one, and counts only after approval.
- `POST /api/counter/tokens/{id}/approve` accepts `{ paymentMode, applyReward? }`. Order status, customer visit, stamp ledger, and immutable audit events are changed in a single RPC transaction.
- `PATCH /api/owner/menu/{id}` accepts any of `priceInr`, `mealWindow`, or `isAvailable`; owner authorization and audit insertion are enforced in the database function.
- `POST /api/owner/menu` is owner-only and audits the item creation.
- The customer, counter, and owner pages all use these routes. The counter queue and order status page refresh every 10 seconds.
