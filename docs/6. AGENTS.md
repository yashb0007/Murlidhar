# 6. AI Coding Agent Guidelines (AGENTS.md)

## 6.1 Non-Negotiable Rules
1. **Never Trust Client Prices or Totals:** `POST /api/tokens` must always query `menu_items.price_inr` from PostgreSQL.
2. **Never Credit Stamps Without Cashier Approval:** Only the `approve_counter_order` and `create_walk_in_order` functions can insert `+1` into `stamp_ledger`.
3. **Enforce 30-Minute TTL Server-Side:** The UI shows no countdown; Postgres `expires_at > now()` is the source of truth.
4. **Respect ₹100 Threshold & ₹50 Cap:** Never hardcode coffee-shop "5th item free" logic. Read `min_stamp_inr` (100) and `reward_cap_inr` (50) from `shops`.
5. **Update `last_visit_at` on All Paid Orders:** Even a ₹25 Poha order must refresh `last_visit_at` upon cashier approval.
6. **Protect Primary Shop Phone:** Never automate `wa.me` browser blasts from `+91 95618 45472`. Use the Meta WhatsApp Cloud API sender only.

## 6.2 Code Conventions
- TypeScript strict mode (`strict: true`), Zod validation on all API boundaries.
- All database mutations that touch `orders` + `stamp_ledger` + `audit_events` must execute inside a single PostgreSQL function (`RPC`).
- Keep PII (`phone_e164`) behind server-side routes; never expose full customer lists to unauthenticated routes.
