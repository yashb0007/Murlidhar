# 3. System Architecture (V3 Hardened)

## 3.1 High-Level Stack
- **Frontend & BFF:** Next.js 15 (App Router, TypeScript, Tailwind CSS) deployed on Vercel.
- **Database:** PostgreSQL 15+ (Docker locally, Supabase-hosted in production), reached only from server routes through `DATABASE_URL`. Business rules run in PL/pgSQL functions. Supabase Auth, Realtime, and the Data API are not used.
- **Staff sign-in:** Server-validated PIN (cashier) or password (owner) with an HttpOnly session cookie.
- **Live updates:** The counter queue and the order status page poll the API every 10 seconds.
- **Bot Protection & Rate Limiting:** Cloudflare Turnstile + rate limits stored in PostgreSQL (`private.rate_limit_buckets`).
- **Messaging:** Official Meta WhatsApp Business Cloud API (separate sender from `+91 95618 45472` to protect the primary shop line).

## 3.2 Request & Concurrency Flow
```
[Customer Mobile Web] ──POST /api/tokens (Turnstile)──▶ [Next.js API]
                                                            │ Recomputes ₹ from DB
                                                            ▼
[Counter Tablet UI] ◀──GET /api/counter/queue every 10s── [Postgres: orders (PENDING_COUNTER_PAY, 30m TTL)]
        │
        └──POST /api/counter/tokens/[id]/approve──▶ [RPC: approve_counter_order]
                                                        ├─ SELECT ... FOR UPDATE NOWAIT
                                                        ├─ Verify status & expires_at > now()
                                                        ├─ Update last_visit_at (always)
                                                        ├─ Insert +1 stamp_ledger (if >= ₹100 & 4h gap)
                                                        └─ Insert audit_events
```

## 3.3 Five-Pass Hater Hardening Summary
1. **Concurrency & Abuse:** `FOR UPDATE NOWAIT` + UUIDv4 token URLs + Turnstile + max 3 orders per phone every 30 minutes.
2. **Morning Rush UX:** Search by order number or phone last 4, and 1-tap `+/-` item adjust at the counter.
3. **Retention Math:** Update `last_visit_at` on `< ₹100` paid orders too; cart nudge at `< ₹100`; 4-hour stamp cooldown.
4. **WhatsApp Safety:** Dedicated Cloud API sender, opt-in required, 2+ prior visits filter, 25/day cap, 30-day cooldown, webhook auto-opt-out.
5. **Audit & Fraud Prevention:** Immutable `audit_events` log + `/owner/closeout` Cash vs. UPI drawer reconciliation.
