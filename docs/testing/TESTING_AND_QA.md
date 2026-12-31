# 14. Testing & QA Checklist

## 14.1 Critical Unit & Integration Tests
1. **Price Tampering Test:** Send manipulated `price_inr: 1` from client -> verify `POST /api/tokens` ignores it and computes `total_inr` from `menu_items`.
2. **₹99 vs ₹100 Boundary:** Approve a ₹95 order -> verify `last_visit_at` updates, `stamp_ledger` gets `0` rows. Approve a ₹100 order -> verify `+1` stamp.
3. **4-Hour Stamp Cooldown:** Approve two ₹150 orders for the same phone within 10 minutes -> verify only 1 stamp is credited.
4. **30-Minute Expiry Race:** Attempt `approve_counter_order` at `expires_at + 1s` -> verify rejection (`ORDER_EXPIRED`), then test `revive` within 60 min -> verify `audit_events` logs `REVIVE_ORDER`.
5. **Concurrent Cashier Clicks:** Fire two simultaneous `POST /api/counter/tokens/[id]/approve` requests -> verify `FOR UPDATE NOWAIT` + `idx_stamp_unique_earn` credits exactly 1 stamp.

Run everything (lint, types, build and tests) before each push. It needs the local database to be running:

```bash
npm run check
```

`npm test` alone creates a temporary database, applies every migration, runs `database/tests/*.sql` and `tests/api.test.mjs` against the built app, then removes the database. It never touches your own data. New `.sql` files are picked up automatically; each check must raise a notice starting with `ok: `.

GitHub runs the same command on every pull request (`.github/workflows/ci.yml`).

## 14.2 Mobile & Field QA
- Test on budget Android Chrome over throttled 3G/4G.
- Verify customers can identify their order number and cashiers can find it in the queue without a scanner.
