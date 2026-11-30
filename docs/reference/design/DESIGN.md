---
version: alpha
name: Murlidhar Taste Of Indore
description: Utilitarian, high-contrast light UI for a neighbourhood Indori eatery in Pune. QR ordering, 30-minute counter tokens, offline Cash/UPI approval, 5-stamp loyalty.
colors:
  brand: "#C2410C"
  brand-strong: "#9A3412"
  brand-tint: "#FFF7ED"
  brand-decor: "#EA580C"
  action: "#1E3A8A"
  action-tint: "#EFF6FF"
  success: "#15803D"
  success-tint: "#F0FDF4"
  warning: "#B45309"
  warning-tint: "#FFFBEB"
  danger: "#B91C1C"
  danger-tint: "#FEF2F2"
  ink: "#0F172A"
  ink-2: "#334155"
  muted: "#475569"
  subtle: "#64748B"
  hairline: "#E2E8F0"
  surface: "#FFFFFF"
  surface-2: "#F8FAFC"
typography:
  display:
    fontFamily: Space Grotesk
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.02em
    fontFeature: '"tnum" 1'
  h1:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
  h2:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.25
  price:
    fontFamily: Space Grotesk
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: '"tnum" 1'
  body:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
  input:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.4
  token:
    fontFamily: JetBrains Mono
    fontSize: 56px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0.02em
  mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.3
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  tap: 48px
  phone:
    gutter: 16px
    columns: 4
  tablet:
    gutter: 24px
    columns: 12
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  enter:
    duration: 250ms
    delay: 0ms
    timingFunction: ease-out
  celebrate:
    duration: 900ms
    delay: 0ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 14px
  button-brand:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 14px
  button-approve:
    backgroundColor: "{colors.success}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 16px
  button-reject:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.danger}"
    rounded: "{rounded.md}"
    padding: 16px
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 16px
  category-pill:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    padding: 10px
  category-pill-active:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    rounded: "{rounded.full}"
    padding: 10px
  token-code:
    textColor: "{colors.ink}"
    typography: "{typography.token}"
  price-text:
    textColor: "{colors.ink}"
    typography: "{typography.price}"
---

# Murlidhar Taste Of Indore — Design System

## Overview

Murlidhar Taste Of Indore ("Shuddh Bhi.. Swaad Bhi..") is a busy Indori snack and thali counter in Pune. The UI serves three people at once: a hungry customer on a budget Android phone, a cashier handling a queue at 8:30 AM, and an owner counting the drawer at night. The feel is **clean, warm and utilitarian**: white surfaces, deep ink text, one warm terracotta brand colour taken from the printed menu, and cobalt for actions. It should look like a well-run shop, not a startup landing page. Speed and legibility beat decoration everywhere.

## Colors

- **Brand terracotta `#C2410C`** for the header bar, the active category pill, the stamp marks and brand moments. It passes AA (5.2:1) for text on white. `#EA580C` is decorative only (3.6:1): never use it for text or icons that carry meaning.
- **Action cobalt `#1E3A8A`** for primary actions: "Place order", "Search", "Save".
- **Success green `#15803D`** only for approval: "Approve Cash", "Approve UPI", the "Payment approved" banner.
- **Warning amber `#B45309`** for the token countdown under 5:00, and for "Recently expired".
- **Danger crimson `#B91C1C`** for Reject, Expired, Void and errors.
- **Ink `#0F172A` / `#334155`** for text, **`#475569`** for secondary text, **`#E2E8F0`** for hairlines.
- Light mode only. Never convey state by colour alone: every coloured state also has a word and an icon.

## Typography

- **Space Grotesk** for headings, prices and big numbers, with tabular numerals so ₹ amounts and timers don't jitter.
- **Inter** for body text, menu item names and labels. Minimum 14px body; **16px for every input** so iOS doesn't zoom.
- **JetBrains Mono** for token codes (`#M-104`), masked phone digits and IDs.
- Prices are always written `₹120` (rupee sign, no space, no decimals).

## Layout

- Customer screens: phone-first at 390px wide, 16px gutters, a sticky top bar and a sticky bottom cart bar. Content must fit a 360px Android screen.
- Counter screens: tablet landscape first (1180×820), two-pane (queue left, selected token right); a phone variant stacks them.
- Owner screens: laptop/tablet, 12-column grid, 24px gutters.
- Every tap target is at least **48px** high. Primary counter buttons are 56px.

## Elevation & Depth

Flat. Cards use a 1px `#E2E8F0` border and at most a very soft shadow. Sheets and dialogs get one level of shadow. No glassmorphism, no heavy blur.

## Shapes

10px radius for cards and buttons, 14px for large cards and sheets, full pill for category chips and status badges. The QR code sits in a white square with a 1px border.

## Motion & Micro-interactions

Motion confirms something real happened; it never decorates. At most one animated element per screen at rest.
- 150ms ease-out for state changes; 250ms for content entering.
- Celebrate (confetti, ~900ms, once) only when a payment is approved with a stamp earned, or when the 5th stamp unlocks the reward.
- The counter queue animates only when a new token arrives.
- Respect `prefers-reduced-motion`: replace movement with an instant change.

## Voice & Content Strategy

Plain, warm, short Indian English. Talk like the person at the counter: "Show this screen at the counter and pay ₹120." Use real menu names exactly as printed (Indori Poha, Dal Kachori, Butter Milk). Numbers are always concrete: "Add ₹20 more to earn a stamp", never "Almost there!". No emojis, no hype words, no invented offers, ratings or testimonials.

## Components

Built with shadcn/ui primitives (Button, Card, Badge, Sheet, Drawer, Dialog, AlertDialog, Tabs, ToggleGroup, Input, InputOTP, Checkbox, Switch, Table, Progress, Sonner toast, Skeleton, Chart) and a small number of Magic UI accents (Number Ticker, Confetti, Animated Circular Progress Bar, Border Beam, Animated List, Blur Fade, Shimmer Button).
- **Menu item row**: name, price on the right, a −/qty/+ stepper. No food photos unless the owner supplies real ones; use a neutral placeholder tile.
- **Cart bar**: item count, total, stamp progress line, primary button.
- **Token hero**: big mono token code, QR, countdown ring, absolute expiry time underneath ("Valid till 9:14 AM").
- **Queue card**: token code, masked phone (`•••• 7821`), items, total, time-left badge, Approve Cash / Approve UPI / Reject, Adjust.
- **Stamp strip**: 5 circular slots; filled slots in terracotta with a check mark.

## Do's and Don'ts

- Do show exact rupee amounts on every approve button ("Approve Cash ₹120").
- Do keep payment strictly offline: Cash or Counter UPI at the counter.
- Do mask customer phone numbers everywhere except the customer's own screen.
- Don't add online payment, card fields, wallets, delivery, addresses or sign-up with passwords.
- Don't invent menu items, prices, combos, discounts, ratings or reviews.
- Don't tie any reward to leaving a Google review.
- Don't add a "quick stamp" or "give stamp" button anywhere.
- Don't use dark mode, neon, gradient text on prices, or decorative background animation.
