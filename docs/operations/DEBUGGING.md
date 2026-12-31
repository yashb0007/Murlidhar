# 15. Debugging & Incident Playbook

## 15.1 Common Production Issues
- **Customer says "I paid at the counter, where is my stamp?":**
  1. Check `/counter` recently expired or rejected tabs.
  2. If the token expired past 30 min before cashier tapped Approve, use **Revive & Approve** (available up to 60 min) or enter a walk-in order with the customer's phone.
  3. Check that the number on the order had an account before it was approved; orders without one earn no stamp.
  4. Verify the paid amount was at least ₹100 and check `last_stamp_at` for the 4-hour cooldown.
- **Queue not updating on `/counter`:**
  - The page polls `GET /api/counter/queue` every 10 seconds. Check that request in the browser: `401` means the 8-hour staff session ended (sign in again); `500` or `503` usually means the database is unreachable (check `DATABASE_URL` and the server logs).
- **WhatsApp win-back job skipped a customer:**
  - Inspect `customers` row: verify `opt_in_whatsapp = true`, `visit_count >= 2`, `last_visit_at < now() - 21 days`, and `cooldown_until < now()`.
- **Nightly Cash drawer mismatch:**
  - Open `/owner/closeout` and filter `audit_events` for `REJECT_ORDER` and `ADJUST_ORDER` timestamps during the shift.
