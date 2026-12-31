# 10. Feature Development Workflows

## 10.1 Adding or Updating Menu Items
- Always edit via `/owner` menu manager or a versioned SQL migration—never hardcode prices in frontend components.
- Tag each item with `meal_window`: `'breakfast'` (07:00–11:30), `'main_course'` (11:30–23:00), or `'all_day'`.

## 10.2 Customer Identity and Loyalty
- The phone typed with an online order is saved on the order as unverified. Link it to a customer profile only when a cashier confirms it in person, and never expose stamp balances/history publicly.
- Do not infer stamp eligibility from the cart total; the database decides from the final paid amount, reward discount, stamp cap, and cooldown.
- Loyalty enrollment happens at the counter, through a walk-in order or by confirming the phone on an online order.

## 10.3 Cashier Item Adjustment Flow
- Before tapping `Approve Cash` or `Approve UPI`, the cashier can tap `Adjust items` on any `PENDING_COUNTER_PAY` token.
- `PATCH /api/counter/tokens/[id]/adjust` recalculates `total_inr` server-side (dishes already ordered keep their price), logs the diff to `audit_events`, and the customer's `/token/[uuid]` page shows it at its next 10-second refresh.
