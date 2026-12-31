# 8. Project Implementation Plan (4-Week Phased Build)

## Current implementation status
- The frontend is organized under `src/frontend`, API handlers under `src/backend/api`, shared server code under `src/backend/server`, and Supabase migrations/seed under `database/supabase`.
- Customer, cashier, and owner flows use the API rather than demo/local store data. Staff access uses server-validated PIN sessions.
- Counter orders retain their 30-minute backend expiry, but the UI has no countdown or order QR; staff find orders by number without a camera scanner.

## Phase 1 (Week 1): Database, RLS & Menu Seed
- Initialize Next.js App Router + Tailwind + Supabase project.
- Run SQL migrations for all 8 tables (`shops`, `menu_items`, `customers`, `orders`, `stamp_ledger`, `staff_users`, `whatsapp_campaigns`, `audit_events`).
- Implement transactional `approve_counter_order` with optional reward redemption and expired-order revival.
- Seed Murlidhar's shop row (`+91 95618 45472`, Maps URL, `min_stamp_inr=100`, `reward_cap_inr=50`, `token_ttl_min=30`) and all 57 menu items.

## Phase 2 (Week 2): Customer Menu, Counter Order & Stamp Card
- Build `/` with time-of-day category sorting and ₹100 stamp progress bar in the cart.
- Limit `POST /api/tokens` per phone and IP; orders count only after staff approval.
- Build `/token/[uuid]` to show the order number and payment/status instructions without a countdown or QR.
- Build `/account`: sign in with name and phone, and show the number of approved orders and stamps.

## Phase 3 (Week 3): Cashier Counter Console & EOD Closeout
- Build `/counter` with an order queue, order-number search, `+/-` item adjust, `Approve Cash`, `Approve UPI`, `Reject`, and `Revive (<60m)`.
- Build `/owner/closeout` for nightly Cash vs. Counter UPI reconciliation and `audit_events` inspection.

## Phase 4 (Week 4): Crons, WhatsApp Cloud API & Live Shop Pilot
- Deploy Vercel Crons for `/api/cron/expire-tokens` (daily 00:00 IST) and `/api/cron/winback` (daily 10 AM IST).
- Connect Meta WhatsApp Cloud API templates and `/api/webhooks/whatsapp`.
- Print table/counter QR standees and run a 14-day live pilot at Murlidhar Taste Of Indore.
