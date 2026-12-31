# 1. Product Requirements Document (PRD) — Murlidhar Taste Of Indore

## 1.1 Product Overview
**Murlidhar Taste Of Indore** (*"Shuddh Bhi.. Swaad Bhi.."*) is a mobile-first ordering, offline counter-payment token, and customer retention web application tailored for neighbourhood Indian eateries.

- **Shop Name:** Murlidhar Taste Of Indore
- **Contact Phone:** +91 95618 45472
- **Google Maps:** https://share.google/CcPtltjmIQ6ZlYMM4
- **Payment Model:** 100% Offline at Counter (Cash or Counter UPI Scan)
- **Inspiration Reference:** [CAFEDESK 5-Screen Retention Loop](https://www.instagram.com/reel/De1FK-ZEYX7/?jplx=MWEzYzBnN2Z6a2Jz)

## 1.2 Core Business Rules (V3 Hardened)
1. **30-Minute Expiring Order Tokens:** Every customer-submitted order creates a `PENDING_COUNTER_PAY` token (`#M-101`, UUIDv4 URL) valid for **30 minutes**.
2. **Offline Cashier Approval Gate:** Because payment is offline, stamps are **never** awarded on submission. The cashier must explicitly tap **Approve Cash**, **Approve UPI**, or **Reject** on `/counter`.
3. **Stamp Threshold & Cap:**
   - **Minimum Bill:** **₹100** (`total_inr >= 100`) per earned stamp.
   - **Frequency Guard:** Maximum **1 earned stamp per 4 hours** per phone number (prevents bill-splitting abuse).
   - **5th-Stamp Reward:** Capped at **₹50** (Free Indori Poha / Samosa / Butter Milk / Lassi up to ₹50, or ₹50 flat off any Thali or Main Course).
4. **Sub-₹100 Visit Tracking:** Paid orders under ₹100 (e.g., ₹25 Indori Poha) still update `customers.last_visit_at` so daily morning regulars are never falsely flagged as 21-day churned.
5. **Time-of-Day Menu Focus:** Auto-highlight *Pune's Favourites (Breakfast)* from 07:00–11:30 IST and *Thalis & Main Course* from 11:30–23:00 IST.

## 1.3 User Personas & Screens
- **Customer (`/`, `/token/[uuid]`, `/account`):** Opens the menu, receives an order number to show at the counter, and can call the shop or open Google Maps. Anyone can order with a phone number and no security check. On `/account` a customer signs in with their name and phone number and sees only their number of approved orders and stamps. An order earns a stamp only if its number has an account, and only once staff approve it. Online orders never create WhatsApp consent.
- **Cashier (`/counter`):** Searches or selects an order by number, optionally adjusts items (`+/-` Butter Milk, etc.), approves Cash/UPI or rejects unpaid orders, and revives recently expired orders (<60 min) if needed.
- **Owner (`/owner`, `/owner/closeout`):** Views repeat rate, top dishes, 21-day win-back campaign metrics, and nightly Cash vs. Counter UPI drawer closeout.
