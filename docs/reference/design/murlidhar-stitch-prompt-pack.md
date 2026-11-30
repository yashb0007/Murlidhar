# Murlidhar Taste Of Indore — Google Stitch Prompt Pack

UI and page prompts for the Murlidhar ordering, counter-token and loyalty web app. Built from the V3 architecture page, the 15 project docs, and the review doc "Murlidhar V3 Architecture — Review & Fixes" (30 Nov 2026). Where the docs and the review disagree, this pack follows the review.

Files in this pack:

- `murlidhar-stitch-prompt-pack.md` (this file): how to run Stitch, the rules it must not break, one paste-ready prompt per screen, the menu data, and the shadcn / Magic UI build map.
- `DESIGN.md`: the design system in Stitch's DESIGN.md format (colours, type, spacing, motion, component tokens). Load it into the Stitch project before generating anything.

---

## 1. How to use this pack in Stitch

1. **Create one Stitch project** called "Murlidhar Taste Of Indore".
2. **Load the design system.** Add `DESIGN.md` through the project's design-system / DESIGN.md setting, so every screen reads its colours, fonts and rules from it. If your Stitch version won't take the file, paste its contents as the very first prompt instead.
3. **Paste the Master Context (section 3) as the first prompt.** Ask Stitch to reply "Understood" and generate nothing yet. If your Stitch version starts a screen anyway, delete it.
4. **Generate one screen per prompt**, in the order in section 5. Pick the device the prompt names (Mobile for customer screens, Tablet or Web for counter and owner screens).
5. **After each screen, run the QA checklist (section 7).** If any "reject" item appears, fix it with Stitch's Edit tool on that element: name the element and the exact change. Don't regenerate the whole screen, because it tends to drift.
6. **Generate the extra states** listed under each screen as separate variants of that screen ("Make a variant of this screen showing…").
7. **Export** to Figma or code when every screen passes QA. Stitch exports front-end code (HTML/CSS), not shadcn React components, so the developer rebuilds each screen with the components in section 8. Treat the Stitch output as the visual spec.

Prompting rules that keep Stitch on track:

- One screen and one change per prompt. Long multi-screen prompts get averaged into something generic.
- Always restate the screen name and route at the top of a prompt.
- Give exact text, exact prices and exact hex colours. Never write "some items" or "a price".
- If Stitch invents something (a rating, a "Pay online" button, a dish), call it out and remove it with an explicit sentence: "Remove the star rating. This app shows no ratings."

---

## 2. Non-negotiable rules (the "don't sabotage it" list)

These come from the PRD, AGENTS.md and the review. A screen that breaks any of them is rejected, however good it looks.

**Payment and money**

1. Payment is **100% offline at the counter**: Cash or Counter UPI (the shop's own QR or soundbox). No online payment, card fields, UPI intent buttons, wallets, Razorpay or "Pay now".
2. Prices and totals come from the menu in section 6, exactly. No invented dishes, combos, discounts, delivery fees or taxes.
3. Every approve button shows the amount: **"Approve Cash ₹120"**, **"Approve UPI ₹120"**. If items change, the button text changes. This stops the cashier approving an old total.

**Stamps and rewards**

4. A stamp is earned only when the **cashier approves a paid bill of ₹100 or more**, at most **1 stamp per 4 hours** per phone. The customer can never "claim" a stamp.
5. **5 stamps = ₹50 off, or a free Indori Poha / Samosa / Butter Milk / Lassi up to ₹50.** The reward is applied by the cashier **on an order**, after scanning the reward QR from the customer's own card.
6. Orders under ₹100 still count as a visit. The UI says so ("Visit counted").
7. **No "Walk-In Quick Stamp" or "Give stamp" button anywhere.** Walk-in customers get a **"New counter order"**, which goes through the same approve flow.
8. The Google Maps review link is **separate and optional**. Never write "Review us to unlock", and never place it next to the reward.

**Tokens**

9. Every order becomes a token like **#M-104** that is valid for **30 minutes**. Show the countdown **and** the clock time ("Valid till 9:14 AM"): the server decides expiry, and the timer is only a display.
10. Tokens that expired within the last 60 minutes appear under **"Recently expired"** on the counter, with **Revive & approve**.

**Privacy and trust**

11. Customer phone numbers are **masked** (`•••• 7821`) on every counter and owner screen.
12. WhatsApp offers are **opt-in, unchecked by default**, with plain consent text and a link to "How we use your number".
13. No fake ratings, star scores, testimonials, order counts ("1,000+ orders today") or AI-generated photos of people.
14. No food photos unless the owner supplies real ones. Use a neutral placeholder tile with the category initial.

**Look and feel**

15. Light mode only, white surfaces, terracotta brand, cobalt actions. No dark mode, neon, glassmorphism, gradient text on prices or background animation.
16. At most one animated element per screen at rest. Confetti only on "Payment approved with a stamp" and "Reward unlocked".

---

## 3. Master Context prompt (paste first)

```text
You are designing the complete UI for a real web app for "Murlidhar Taste Of Indore" (tagline "Shuddh Bhi.. Swaad Bhi.."), an Indori snack and thali eatery in Pune, India. Phone +91 95618 45472. Read and follow the project's DESIGN.md for every screen.

What the app does:
- Customers scan a QR at the table or counter, pick items from the real menu, and get a 30-minute token like #M-104 with a QR code.
- They pay OFFLINE at the counter by Cash or Counter UPI. There is NO online payment of any kind.
- The cashier finds the token (3-digit search or QR scan), can adjust items, then taps Approve Cash or Approve UPI (button shows the exact ₹ amount) or Reject.
- A paid bill of ₹100 or more earns 1 loyalty stamp (max 1 stamp per 4 hours). 5 stamps = ₹50 off or a free snack up to ₹50, applied by the cashier on an order.
- Bills under ₹100 still count as a visit.
- The owner sees daily stats, a WhatsApp win-back summary, and a nightly closeout that compares expected cash and UPI against what was actually counted.

Three user types and devices:
- Customer: budget Android phone, 360–390px wide, often on slow 4G. Fast, big text, big tap targets.
- Cashier: phone or tablet at the counter during the 8:30 AM breakfast rush. One-handed, glanceable, 56px buttons.
- Owner: tablet or laptop, end of day.

Visual style: clean, warm, utilitarian light mode. White #FFFFFF surfaces, ink #0F172A text, terracotta #C2410C brand, cobalt #1E3A8A primary actions, green #15803D approve, amber #B45309 warning, crimson #B91C1C reject or expired. Fonts: Space Grotesk (headings, prices, numbers, tabular figures), Inter (body, 16px inputs), JetBrains Mono (token codes). 10px corner radius, 1px #E2E8F0 borders, flat.

Hard rules for every screen:
- Never add online payment, card fields, wallets, delivery, addresses, or password sign-up.
- Never invent menu items, prices, discounts, ratings, reviews, testimonials or order counts.
- Never show a full customer phone number except on the customer's own screen; mask as •••• 7821.
- Never add a "quick stamp" or "give stamp" button.
- Never connect rewards to leaving a Google review.
- Rupee format: ₹120 (no decimals).
- English copy, short and concrete. Leave room for strings up to 30% longer (Hindi or Marathi later).

I will ask for one screen at a time. Reply "Understood" and do not generate a screen yet.
```

---

## 4. Shared sample data (use exactly, it adds up)

Use only these values in mock-ups so every total is correct against the real menu.

| Token | Items | Total | Notes |
| --- | --- | --- | --- |
| #M-104 | Indori Poha ×2 (₹50), Jalebi (100g) (₹40), Butter Milk (₹30) | ₹120 | Earns a stamp |
| #M-105 | Dal Kachori (₹25), Samosa (₹25) | ₹50 | Under ₹100: nudge "Add Lassi ₹50 to earn a stamp" |
| #M-106 | Veg Thali (₹120), Lassi (₹50) | ₹170 | Reward applied: pays ₹120, still earns a stamp |
| #M-107 | Paneer Butter Masala (₹250), Aloo Paratha ×2 (₹160), Jeera Rice (₹110) | ₹520 | Large order |
| #M-108 | Poori Bhaji Thali (₹150) | ₹150 | Expired 12 minutes ago, shown under "Recently expired" |
| #M-109 | Tarri Poha (Poha + Tarri, ₹35), Dahi Kachori (₹50) | ₹85 | Nudge "Add Butter Milk ₹30 to earn a stamp" (makes ₹115) |

Masked phones for mock-ups: `•••• 7821`, `•••• 3390`, `•••• 0462`, `•••• 5518`, `•••• 9034`, `•••• 2176`. Never use the shop's number as a customer's.

Closeout sample (one day): Cash approved 46 orders, ₹7,385. Counter UPI approved 38 orders, ₹6,920. Opening float ₹1,000. Expected cash in drawer ₹8,385. Counted ₹8,335. Variance −₹50. UPI settlement entered ₹6,920, variance ₹0. Rewards redeemed 4 (₹200, already deducted). Flags: 3 rejections, 2 downward adjustments (−₹40, −₹80), 1 revive, 0 voids.

---

## 5. Screen prompts (one per Stitch generation)

Order: customer C1–C5, staff S1–S6, owner O1–O4. Each prompt is self-contained; paste it as is.

### C1. Menu & cart (`/`), Mobile

```text
Screen: C1 Menu & cart, route "/". Device: mobile 390px. Customer-facing.

Layout top to bottom:
1. Sticky top bar in terracotta #C2410C, white text: "Murlidhar Taste Of Indore" (Space Grotesk 18px bold) with the tagline "Shuddh Bhi.. Swaad Bhi.." under it in 13px. Right side: a round phone icon button labelled "Call" that dials +91 95618 45472.
2. A small time banner under the header: "Breakfast is on — Poha, Samosa & Kachori" (shown 7:00–11:30 AM). Light terracotta tint #FFF7ED, terracotta text.
3. Horizontally scrollable category pills: Breakfast (active, filled terracotta), Thalis, Rice & Comfort Combos, Dal, Veg, Punjabi Specials, Indian Breads, Desserts & Beverages. Pills are 40px high.
4. Section heading "Pune's Favourites (Breakfast)". Menu rows: item name in Inter 15px, price in Space Grotesk 16px on the right, a −/qty/+ stepper (48px tap targets). Show: Indori Poha ₹25 (qty 2), Tarri Poha (Poha + Tarri) ₹35, Samosa ₹25, Dahi Samosa ₹50, Tarri Samosa ₹35, Dal Kachori ₹25, Aaloo Kachori ₹25, Pyaz Kachori ₹25, Dahi Kachori ₹50, Tarri Kachori ₹35. Each row uses its menu food photo.
5. Next section "Desserts & Beverages": Butter Milk ₹30 (qty 1), Lassi ₹50, Jalebi (100g) ₹40 (qty 1).
6. Sticky bottom cart bar (white, top border): left "4 items · ₹120" in Space Grotesk; under it a thin progress bar at 100% in terracotta and the text "Qualifies for +1 stamp". Right: cobalt button "View order" (48px).

Do not add search-by-voice, ratings, delivery, login or online payment. Light mode only.
```

Variants to generate after C1:

- **C1-b Under ₹100 nudge:** cart is Dal Kachori + Samosa = ₹50. The progress bar is at 50%, and the text reads "Add ₹50 more to earn a stamp". A suggestion chip says "+ Lassi ₹50". Tapping it adds Lassi and the bar fills.
- **C1-c After 11:30 AM:** the banner reads "Thalis & main course are on". The Thalis pill is active and Breakfast is still tappable, not hidden.
- **C1-d Empty cart:** the cart bar is hidden, and a soft hint at the bottom reads "Pick something to start your order".

### C2. Order sheet (`/` checkout drawer), Mobile

```text
Screen: C2 Order sheet. A bottom sheet (drawer) over the C1 menu. Device: mobile 390px.

Content:
1. Handle bar, title "Your order".
2. Item list with steppers: Indori Poha ×2 ₹50, Jalebi (100g) ×1 ₹40, Butter Milk ×1 ₹30. Divider. "Total ₹120" in Space Grotesk 22px bold.
3. Green-tinted line: "This order earns 1 stamp when paid at the counter."
4. Form: "Mobile number" input with a fixed "+91" prefix, 16px text, numeric keypad hint. Under it a 13px helper: "Your stamps are saved to this number."
5. Optional "Name (for the counter)" input.
6. Checkbox, UNCHECKED by default: "Send me offers on WhatsApp (about 1 a month). Stop anytime." Below it a text link "How we use your number".
7. A small box placeholder labelled "Security check" (Cloudflare Turnstile widget area, 65px high).
8. Full-width cobalt button: "Get my token" (56px). Under it in 13px muted text: "You'll pay ₹120 by Cash or UPI at the counter. No online payment."

Do not add payment methods, card fields or address fields.
```

Variants: **C2-b validation error** (number too short: red helper "Enter a 10-digit mobile number"); **C2-c "How we use your number" sheet**: purpose (token, stamps, optional offers), how long it's kept, "Ask us to delete my data" link, and a plain-language note that WhatsApp offers are optional.

### C3. Token screen (`/token/[uuid]`), Mobile

```text
Screen: C3 Token, route "/token/[uuid]". Device: mobile 390px. State: waiting for payment.

Layout:
1. Slim header: "Murlidhar Taste Of Indore" and a "Call" icon.
2. Hero card centred: label "Your token", then "#M-104" in JetBrains Mono 56px. Under it a 200×200 QR code in a white square with a 1px border. Caption: "Show this at the counter".
3. Countdown: a circular progress ring around "24:12" (Space Grotesk, tabular), ring in cobalt, with "Valid till 9:14 AM" under it.
4. Instruction card in cobalt tint #EFF6FF: "Pay ₹120 by Cash or Counter UPI at the counter. The cashier will approve it here."
5. Itemised list: Indori Poha ×2 ₹50, Jalebi (100g) ×1 ₹40, Butter Milk ×1 ₹30, Total ₹120.
6. Muted line: "Stamps: 3 of 5 · this order earns 1 more."
7. Footer: "Keep this page open. It updates automatically."

No pay buttons. No ads. Light mode.
```

Variants (each a separate generation):

- **C3-b Under 5 minutes:** the ring and the time "04:37" turn amber `#B45309`, and a line reads "Hurry — pay at the counter before 9:14 AM".
- **C3-c Approved, stamp earned:** green banner "Payment approved · Cash ₹120" and "+1 stamp — 4 of 5". The stamp strip shows 4 filled. A one-time confetti moment, with a "View my card" button.
- **C3-d Approved, under ₹100:** green banner "Payment approved · UPI ₹50", and "Visit counted. Bills of ₹100+ earn a stamp." No confetti.
- **C3-e Approved with reward:** "Reward used: −₹50 · Paid ₹120 · +1 stamp (1 of 5)".
- **C3-f Items changed by cashier:** a cobalt info bar reads "The counter updated your order: + Butter Milk ₹30. New total ₹150."
- **C3-g Rejected:** crimson banner "Token rejected — not paid". A secondary button reads "Order again".
- **C3-h Expired:** grey ring at 00:00 and a crimson "Expired at 9:14 AM". Text: "Already paid? Show this screen at the counter — they can still approve it for 60 minutes."
- **C3-i Offline:** amber top strip "No internet — your token is still valid. Show it at the counter."
- **C3-j WhatsApp confirm** (only if opted in): a card reads "Confirm WhatsApp offers: tap to send 'Hi' to our offers number", with a button "Open WhatsApp". It opens chat to the separate offers number, never the shop number.

### C4. Stamp card (`/card`), Mobile

```text
Screen: C4 Stamp card, route "/card". Device: mobile 390px.

Layout:
1. Header "My Murlidhar card" with a back arrow.
2. Large card (14px radius, white, 1px border, terracotta top edge 6px): "3 of 5 stamps". A row of 5 circular slots, 52px each; slots 1–3 filled terracotta with a white check, slots 4–5 empty outlined.
3. Under it: "2 more paid visits of ₹100+ unlock ₹50 off or a free snack (Indori Poha, Samosa, Butter Milk or Lassi up to ₹50)."
4. Rules box (muted): "1 stamp per paid bill of ₹100 or more · max 1 stamp every 4 hours · stamps are added when the cashier approves your payment."
5. Recent visits list: "Today 8:42 AM · ₹120 · +1 stamp", "Yesterday 9:05 AM · ₹50 · visit counted", "26 Nov · ₹170 · +1 stamp".
6. Separate section titled "Visit us": "Call +91 95618 45472" button and a "Find us on Google Maps" link. Lower, on its own: an optional text link "Leave a Google review" with NO connection to stamps or rewards.

No points, no tiers, no leaderboard.
```

Variants:

- **C4-b Reward unlocked:** 5 of 5 filled. A voucher card with an animated border beam reads "₹50 reward ready". Button "Show reward QR" opens C4-c. One confetti burst on first view.
- **C4-c Reward QR:** full-screen white sheet with a QR, the text "Show this to the cashier with your order", and a 5:00 countdown with "This QR refreshes every 5 minutes". The bill must be paid at the counter, and the reward applies to that order.
- **C4-d No card on this phone:** an empty state reading "Your card lives on the phone you ordered from. Place an order to start one." Button "See the menu".

### C5. Privacy & data request (`/privacy`), Mobile

```text
Screen: C5 Privacy, route "/privacy". Device: mobile 390px. Simple readable page.

Sections with short paragraphs: "What we collect" (mobile number, optional name, your orders), "Why" (to make your token, count your stamps, and send WhatsApp offers only if you said yes), "How long we keep it", "Stop WhatsApp offers" (reply STOP or tap Stop in WhatsApp), "Delete my data" with a form: mobile number + button "Request deletion". Contact: +91 95618 45472.
Plain language, no legal walls of text, 15px body.
```

### S1. Staff sign-in and shift PIN (`/counter` gate), Tablet

```text
Screen: S1 Staff sign-in. Device: tablet 820×1180 portrait.

Step 1 (top card): "Counter sign-in" with email + password inputs and a cobalt "Sign in" button (this is the shop device account).
Step 2 (main card, larger): "Who's on the counter?" A 4-digit PIN entry (four 64px boxes, numeric keypad below with 72px keys). Helper: "Your PIN puts your name on every approval."
Error state shown as a small crimson line: "Wrong PIN. 3 tries left." Lockout copy for later: "Too many tries. Ask the owner to unlock."
No social logins.
```

### S2. Counter queue (`/counter`), Tablet landscape

```text
Screen: S2 Counter queue, route "/counter". Device: tablet landscape 1180×820. Used during a breakfast rush; must be glanceable.

Top bar (white, bottom border): left "Counter · Ramesh" (staff name from PIN) and a green dot "Live". Centre: a large search input "Token number" with placeholder "104" (numeric, 56px high). Right: buttons "Scan QR" (camera icon) and "New counter order" (outlined). No "quick stamp" button.

Tabs under the bar: "Waiting (5)" active, "Recently expired (1)", "Done today".

Left pane (40%): queue list, oldest first. Each card: token code in JetBrains Mono 24px, masked phone "•••• 7821", item summary on one line, total in Space Grotesk 20px, and a time-left badge (cobalt "24 min", amber "4 min"). Cards:
- #M-109 · •••• 2176 · Tarri Poha, Dahi Kachori · ₹85 · amber "4 min"
- #M-104 · •••• 7821 · Indori Poha ×2, Jalebi, Butter Milk · ₹120 · "18 min" (selected, cobalt left border)
- #M-105 · •••• 3390 · Dal Kachori, Samosa · ₹50 · "21 min"
- #M-106 · •••• 0462 · Veg Thali, Lassi · ₹170 · badge "Reward ready" · "26 min"
- #M-107 · •••• 5518 · Paneer Butter Masala, Aaloo Paratha ×2, Jeera Rice · ₹520 · "29 min"

Right pane (60%): selected token #M-104 in detail. Itemised list with prices, Total ₹120, a line "Earns 1 stamp (customer has 3)". Buttons stacked, 56px high, full width:
1. Green "Approve Cash ₹120"
2. Green outline "Approve UPI ₹120"
3. Secondary row: "Adjust items" (outlined) and crimson outline "Reject".
Under the buttons, a muted line: "Approving adds the visit and any stamp. You can't undo this here."

New tokens slide into the list from the top. Nothing else animates.
```

Variants:

- **S2-b Phone layout (390px):** the queue is full width and tapping a card opens the detail as a bottom sheet with the same buttons.
- **S2-c Recently expired tab:** #M-108 · •••• 9034 · Poori Bhaji Thali · ₹150 · "Expired 12 min ago". Buttons: "Revive & approve Cash ₹150", "Revive & approve UPI ₹150". Helper: "Allowed up to 60 minutes after expiry. Logged with your name."
- **S2-d Already handled (another tab approved it):** a calm info toast reads "#M-104 was already approved by Sunita at 8:51 AM", and the card moves to Done. Not an error style.
- **S2-e Total changed:** an amber inline alert reads "Items changed since you opened this. New total ₹150." The buttons now say "Approve Cash ₹150".
- **S2-f Offline:** an amber strip reads "Offline — keep serving. Approvals will sync when you're back online." Approve buttons stay visible but show "Will sync".
- **S2-g Empty queue:** "No tokens waiting. New orders appear here automatically."

### S3. Adjust items sheet, Tablet

```text
Screen: S3 Adjust items, a right-side sheet over S2 for token #M-104. Device: tablet landscape.

Header "Adjust #M-104". Current items with −/+ steppers: Indori Poha ×2 ₹50, Jalebi (100g) ×1 ₹40, Butter Milk ×1 ₹30. A search field "Add item" with quick chips for common add-ons: "Butter Milk ₹30", "Lassi ₹50", "Jalebi (100g) ₹40", "Samosa ₹25".
Footer: "Was ₹120 → Now ₹150" (show the change in Space Grotesk), and a cobalt button "Save changes". Small muted note: "The customer's screen updates. Lowering a bill is flagged in the closeout."
Prices come only from the menu; no free-text price field.
```

### S4. Apply reward and approve dialog, Tablet

```text
Screen: S4 Approve with reward, a dialog over S2 for token #M-106 (Veg Thali ₹120 + Lassi ₹50 = ₹170). Device: tablet landscape.

Step 1: "Scan the customer's reward QR" with a camera viewfinder box and a "Scan" button. After scan, a green check: "Reward verified · 5 stamps".
Step 2: Summary: "Subtotal ₹170", "Reward −₹50", divider, "To pay ₹120" (Space Grotesk 28px). Line: "Still earns 1 stamp (₹120 paid)".
Buttons: green "Approve Cash ₹120", green outline "Approve UPI ₹120", text button "Cancel".
No way to apply the reward without a scanned QR.
```

### S5. New counter order, Tablet

```text
Screen: S5 New counter order (walk-in customer without the app). Device: tablet landscape.

Left: compact menu grid by category (same items and prices as the customer menu), tap to add. Right: order summary with steppers and total, an optional "Customer mobile (for stamps)" input with +91 prefix, and the same approve buttons "Approve Cash ₹X" / "Approve UPI ₹X". Helper: "Every sale through here counts in the closeout."
No stamp buttons; stamps follow the same ₹100 rule automatically.
```

### S6. Approval success toast, Tablet

```text
Screen: S6 Approval success state on S2. Device: tablet landscape.
After tapping Approve Cash ₹120 on #M-104, show a green toast top-right: "#M-104 approved · Cash ₹120 · +1 stamp (4 of 5)". The card leaves the queue with a short slide. The next oldest token is selected automatically. No confetti on the counter (that's for the customer screen).
```

### O1. Owner dashboard (`/owner`), Web 1280

```text
Screen: O1 Owner dashboard, route "/owner". Device: desktop 1280×800.

Header: "Today · Mon 30 Nov" with a date picker, and links "Closeout", "Menu", "Staff", "Audit log".
Row of 4 metric cards (numbers in Space Grotesk 36px, count-up animation once on load): "Paid orders 84", "Repeat customers 38%", "Stamps given 41", "Rewards used 4".
Left (8 columns): bar chart "Top dishes today": Indori Poha 112, Samosa 74, Dal Kachori 58, Butter Milk 51, Veg Thali 33, Jalebi 100g 29. Horizontal bars, terracotta, labels left, values right.
Right (4 columns): card "WhatsApp win-back": "Eligible today 18 · Sent 18 of 25 cap · Came back within 7 days 5 · Opted out this month 2". Muted note: "Only opted-in customers with 2+ visits and 21+ days away. Max 1 message per 30 days."
Below: "Orders by hour" line chart 7 AM–11 PM.
No revenue forecasts, no AI insights, no fake trend arrows.
```

### O2. Nightly closeout (`/owner/closeout`), Web 1280

```text
Screen: O2 Closeout, route "/owner/closeout". Device: desktop 1280×800.

Title "Closeout · Mon 30 Nov". Two big side-by-side cards:
Card "Cash": Opening float ₹1,000 · Cash approved (46 orders) ₹7,385 · Expected in drawer ₹8,385. Input "Counted cash" with value ₹8,335. Result line in crimson: "Short by ₹50".
Card "Counter UPI": UPI approved (38 orders) ₹6,920. Input "UPI received (from your UPI app or soundbox)" with value ₹6,920. Result in green: "Matches".
Note under both: "Rewards redeemed today: 4 (₹200, already deducted)."
Section "Check these" with flag rows (amber icon + count + "View"): "3 rejected tokens", "2 bills lowered after ordering (−₹40, −₹80)", "1 expired token revived", "0 voided approvals".
Section "Audit log" table: Time, Staff, Action, Token, Amount, Detail. Rows: 8:51 AM · Sunita · Approve cash · #M-104 · ₹120 · +1 stamp; 9:02 AM · Ramesh · Adjust · #M-110 · −₹40 · removed Jalebi 100g; 9:20 AM · Ramesh · Reject · #M-112 · ₹85 · not paid; 10:05 AM · Sunita · Revive & approve UPI · #M-108 · ₹150 · expired 12 min.
Each audit row has a "Void" action visible only to the owner.
Footer button: cobalt "Save closeout".
Staff names in mock-ups are placeholders.
```

Variant: **O2-b Void dialog** (owner only): "Void approval #M-104 (Cash ₹120)?" with a required reason field and the effects listed: "Removes 1 stamp from •••• 7821 · moves ₹120 out of today's cash". Buttons "Void approval" in crimson and "Cancel".

### O3. Menu manager (`/owner/menu`), Web 1280

```text
Screen: O3 Menu manager, route "/owner/menu". Device: desktop 1280×800.

Table grouped by category with columns: Item, Price (₹, editable), Shown (Breakfast 7:00–11:30 / Main course 11:30–23:00 / All day), Available (switch). Use the real menu (show Pune's Favourites and Thalis & Platters groups expanded). Top: search, "Add item" button.
When a price is edited, a confirm dialog: "Change Veg Thali from ₹120 to ₹130? New orders use the new price; old orders keep theirs. This is logged."
```

### O4. Staff & PINs (`/owner/staff`), Web 1280

```text
Screen: O4 Staff, route "/owner/staff". Device: desktop 1280×800.
Table: Name, Role (Cashier / Owner), Status (Active / Locked), Last approval. Actions: "Reset PIN", "Unlock", "Deactivate". A locked row shows an amber badge "Locked after 5 wrong PINs".
```

---

## 6. Menu data (57 items, use exactly)

Prices in ₹. Category names as the customer sees them.

**Breakfast (Pune's Favourites)**, shown 07:00–11:30: Indori Poha 25 · Tarri Poha (Poha + Tarri) 35 · Samosa 25 · Dahi Samosa 50 · Tarri Samosa 35 · Dal Kachori 25 · Aaloo Kachori 25 · Pyaz Kachori 25 · Dahi Kachori 50 · Tarri Kachori 35

**Thalis (Thalis & Platters):** Veg Thali 120 · Poori Bhaji Thali 150 · Special Thali 170 · Dal Bati Thali 220 · Dal Bafla Thali 250

**Rice & Comfort Combos:** Poori Bhaji 80 · Jeera Rice 110 · Chole Bhature 120 · Kadhi Khichdi 140 · Veg Fried Rice 140 · Veg Biryani 160

**Dal (Dal Specials):** Dal Fry 130 · Jeera Dal Fry 140 · Dal Tadka 140 · Butter Dal Fry 150 · Dal Kolhapuri 150 · Jeera Dal Tadka 150 · Ghee Dal Fry 160 · Dal Punjabi Tadka 160

**Veg (Veg Specials):** Aloo Jeera 120 · Shev Bhaji 130 · Bhindi Fry 140 · Aloo Gobi 150 · Aloo Matar 150 · Bhindi Kurkuri 160 · Chana Masala 160 · Shev Doodh 160 · Green Peas Masala 170 · Mix Veg 180 · Veg Kolhapuri 190

**Punjabi Specials:** Matar Paneer 200 · Palak Paneer 220 · Kadhai Paneer 240 · Kaju Curry 240 · Kaju Masala 250 · Paneer Bhurji 250 · Paneer Butter Masala 250 · Paneer Kolhapuri 250 · Kaju Paneer Masala 260 · Shahi Paneer Masala 260

**Indian Breads:** Pyaaz Paratha 70 · Sev Paratha 70 · Aloo Paratha 80 · Paneer Paratha 100

**Desserts & Beverages:** Butter Milk 30 · Lassi 50 · Jalebi (100g) 40

Open question for the owner: are breakfast items still orderable after 11:30 AM? The prompts keep them tappable but not highlighted.

---

## 7. QA checklist after every Stitch screen

**Reject and fix if you see any of these:**

- [ ] Any online payment element: "Pay now", card fields, UPI app buttons, wallets, payment logos.
- [ ] A dish, price, combo, discount, tax or delivery fee not in section 6.
- [ ] Star ratings, review counts, testimonials, "bestseller" claims or order counters.
- [ ] A full customer phone number on a counter or owner screen.
- [ ] A "quick stamp", "give stamp" or "claim stamp" button.
- [ ] The Google review link placed beside the reward or described as unlocking anything.
- [ ] An approve button without the ₹ amount, or with an amount that doesn't match the items.
- [ ] A countdown without the "Valid till" clock time.
- [ ] Dark mode, neon colours, glassmorphism, gradient text on prices, or background animation.
- [ ] Photos of people, or AI food photos presented as the shop's dishes.
- [ ] The WhatsApp opt-in checkbox ticked by default.

**Check that these are right:**

- [ ] Totals add up (use section 4).
- [ ] Every coloured state also has a word ("Approved", "Expired") and an icon.
- [ ] Tap targets ≥ 48px (counter buttons 56px). Inputs are 16px text.
- [ ] Text contrast: no `#EA580C` text; body text is `#0F172A` or `#334155`.
- [ ] Screen fits 360px wide without horizontal scroll (customer screens).
- [ ] At most one animated element at rest.

---

## 8. Build map for the developer (shadcn/ui + Magic UI)

Stitch output is the visual reference. Rebuild with these components. Magic UI installs through the shadcn CLI's `@magicui` namespace.

```bash
npx shadcn@latest init
npx shadcn@latest add button card badge sheet drawer dialog alert-dialog tabs toggle-group \
  input input-otp label checkbox switch table progress separator skeleton sonner scroll-area \
  select textarea tooltip chart alert command
npx shadcn@latest add @magicui/number-ticker @magicui/confetti @magicui/animated-circular-progress-bar \
  @magicui/border-beam @magicui/animated-list @magicui/blur-fade @magicui/shimmer-button
```

| Screen element | shadcn/ui | Magic UI (only here) | Rule |
| --- | --- | --- | --- |
| Category pills | ToggleGroup / Tabs | — | Horizontal scroll, 40px |
| Menu row stepper | Button (icon), Badge | — | 48px targets |
| Cart bar progress | Progress | — | Text states the ₹ gap |
| Order sheet | Drawer, Input, Checkbox, Label | — | Opt-in unchecked |
| "Get my token" | Button | Shimmer Button (optional, once) | No shimmer on counter |
| Token countdown | — | Animated Circular Progress Bar | Show "Valid till" time too |
| Token total, stamp count | — | Number Ticker | Animate once, not on every re-render |
| Approved with stamp / reward unlocked | Alert / Card | Confetti | Customer screens only, once |
| Reward voucher | Card | Border Beam | Only while a reward is ready |
| Screen content entering | — | Blur Fade | 250ms, skip with reduced motion |
| Counter queue | ScrollArea, Card, Badge | Animated List | Animate only new tokens |
| Approve / Reject / Revive | Button, AlertDialog | — | Amount in label; never NOWAIT errors as red |
| Adjust items | Sheet, Command (search) | — | Prices from menu only |
| Toasts ("already approved") | Sonner | — | Info style, not error |
| Shift PIN | InputOTP | — | Lockout after 5 tries |
| Owner metrics | Card | Number Ticker | Count up once on load |
| Top dishes, orders by hour | Chart (Recharts) | — | Terracotta bars |
| Closeout, audit log | Table, Input, Dialog | — | Void is owner-only |

Implementation notes the UI depends on (from the review):

- Approve requests send the expected subtotal; if the server answers `TOTAL_CHANGED`, show S2-e. If it answers "already approved", show S2-d.
- The token screen gets updates from a server route or Realtime Broadcast on `token:<uuid>`, not by reading the `orders` table directly.
- Wrap Magic UI animation in a `prefers-reduced-motion` check.
- QR scanning and QR display need a QR library; keep the token QR to the `/token/[uuid]` URL only.
- Fonts: load Space Grotesk, Inter and JetBrains Mono with `next/font`, and use tabular numerals for prices and timers.
