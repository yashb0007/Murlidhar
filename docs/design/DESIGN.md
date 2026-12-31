# 2. Design System & UI/UX Specification

## 2.1 Visual Direction
Minimal and crisp: flat white surfaces, warm neutral text, one accent. Tokens live in `tailwind.config.ts`; shared styles (`btn`, `field`, `card`, `icon-btn`) and motion live in `src/app/globals.css`.

- **Colour:** Terracotta `#C2410C` is the only accent, for primary actions, active states and the storefront header. Green means approve or paid, amber means check, red means reject, void or error. Do not use status colours for decoration.
- **Type:** `Space Grotesk` for headings, prices and order numbers; `Inter` for everything else. Named sizes only: `token` 60, `display` 40, `h1` 28, `h2` 20, `h3` 17, `price`/`input` 16, `body` 15, `body-sm` 14, `label`/`caption` 13.
- **Spacing:** 4, 8, 16, 24, 32px, with 12px inside compact rows. Desktop work screens use 12 columns with 24px gutters.
- **Radius:** 14px cards and dialogs, 10px buttons and inputs. Nested corners use `max(outer - border - padding, outer / 2)`: 7px (`rounded-sm`) inside cards, 5px (`rounded-xs`) inside compact 10px rows. Pills, switches and round icon buttons stay full.
- **Buttons:** One primary per view. Secondary buttons are outlined. Approve Cash is filled green and Approve UPI is outlined green.

### Motion
Motion confirms something that happened. Animate only `transform`, `opacity` and `clip-path`, for 150-350ms, with exits faster than entrances. Reading text and tables stay still. `prefers-reduced-motion` is respected everywhere.

Shared components in `src/frontend/components/ui/`: `GlideTabs` (spring pill), `Modal` (focus trap, Escape, exit), `QtyStepper`, `StateButton` (busy and done states), `HoldButton` (hold 650ms to reject), `Switch`, `PhoneField`, `Toast`.

## 2.2 Customer Screen Layouts
1. **Menu & Cart (`/`):**
   - Sticky top bar: **Murlidhar Taste Of Indore** · *"Shuddh Bhi.. Swaad Bhi.."* · Tap-to-call `+91 95618 45472`.
   - Sticky category filter: *Breakfast*, *Thalis*, *Rice & Comfort Combos*, *Dal*, *Veg*, *Punjabi Specials*, *Indian Breads*, *Desserts & Beverages*.
   - Sticky bottom cart bar: Appears with the first item and shows item count and `₹ Total`; do not promise stamps for an order that is not approved yet.
2. **Order Status Screen (`/token/[uuid]`):**
   - Hero block: Large order number (for example `#M-104`) to show to the cashier.
   - Clear instruction: *"Pay ₹185 at the counter"*, with connected steps: Order placed, Pay at counter, Paid.
   - Expired orders display their status; no countdown or order QR is shown.
   - Polled status banner: Automatically updates to green **Payment Approved** or red **Rejected / Expired**. Stamp eligibility is confirmed after payment.
3. **Account (`/account`):**
   - Sign in with name and phone number; the first time creates the account. Show the number of approved orders, the stamps out of 5, and nothing else.

## 2.3 Cashier Console (`/counter`)
- Designed for one-handed mobile/tablet use during 8:30 AM Poha rush.
- Top bar: Search by order number or phone last 4, the signed-in staff name, and New order.
- Queue cards: Sorted oldest-first, displaying the order number, last 4 digits of phone (`...4547`), itemized list, and `₹ Total`, with tap targets (`Approve Cash`, `Approve UPI`, hold to `Reject`) plus `Adjust items`.
