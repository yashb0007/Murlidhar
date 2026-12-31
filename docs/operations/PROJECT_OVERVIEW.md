# Murlidhar Taste Of Indore — Ordering & Retention Web App

A counter-verified ordering and 5-stamp loyalty web app built for **Murlidhar Taste Of Indore** (*"Shuddh Bhi.. Swaad Bhi.."*).

- **Phone:** [+91 95618 45472](tel:+919561845472)
- **Location:** [Google Maps](https://share.google/CcPtltjmIQ6ZlYMM4)
- **Stack:** Next.js (App Router) · TypeScript · Tailwind CSS · PostgreSQL (Supabase-hosted in production) · Meta WhatsApp Cloud API

## Key Features
- **57-Item Deduplicated Menu** with time-of-day smart tabs (Breakfast vs. Thalis & Main Course).
- **30-Minute Expiring Counter Orders** (`#M-101`); customers show the order number and pay at the counter. Expiry remains enforced by the backend.
- **Cashier Approval Queue** with 1-tap `Approve Cash`, `Approve UPI`, `Reject`, and `Adjust Items`.
- **Margin-Safe Loyalty:** ₹100 minimum bill per stamp (4-hour cooldown), 5th-stamp reward capped at ₹50.
- **Compliant Win-Back & EOD Closeout:** 21-day WhatsApp Cloud API re-engagement for 2+ visit regulars and nightly Cash/UPI drawer reconciliation.

See [../setup/SETUP.md](../setup/SETUP.md) to run locally and [PROJECT_IMPLEMENTATION.md](./PROJECT_IMPLEMENTATION.md) for the build sequence.
