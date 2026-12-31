# 10. Feature Development Workflows

## 10.1 Adding or Updating Menu Items
- Always edit via `/owner` menu manager or a versioned SQL migration—never hardcode prices in frontend components.
- Tag each item with `meal_window`: `'breakfast'` (07:00–11:30), `'main_course'` (11:30–23:00), or `'all_day'`.

## 10.2 Customer Identity and Loyalty
- Anyone can order. An order counts for an account when its number has one, and only after staff approve it.
- Account sign-in is only a name and phone number, so `/account` must never show or allow more than the order and stamp counts. Add a code by SMS or WhatsApp before showing anything else there.
- Do not infer stamp eligibility from the cart total; the database decides from the final paid amount, reward discount, stamp cap, and cooldown.
- Customers create their own account on `/account`. Staff can link an order to an account but cannot create one. Check who the customer is before giving a reward.

## 10.3 Cashier Item Adjustment Flow
- Before tapping `Approve Cash` or `Approve UPI`, the cashier can tap `Adjust items` on any `PENDING_COUNTER_PAY` token.
- `PATCH /api/counter/tokens/[id]/adjust` recalculates `total_inr` server-side (dishes already ordered keep their price), logs the diff to `audit_events`, and the customer's `/token/[uuid]` page shows it at its next 10-second refresh.
