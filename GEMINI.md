# Murlidhar Taste of Indore — Project Rules

## Project overview

This is a full-stack ordering and staff-operations app for a street food restaurant in Pune, India. It supports offline counter payments, loyalty stamps, owner analytics, and opt-in WhatsApp win-back campaigns.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- Next.js API routes and PostgreSQL functions (Supabase-hosted in production)
- Server-validated staff PIN sessions
- Offline counter payments (Cash or Counter UPI); no online payment gateway
- Customer accounts by name and phone number, showing order and stamp counts only
- Meta WhatsApp Cloud API for opt-in campaigns

## Architecture

- `src/app/` contains pages and the Next.js API route adapters.
- `src/frontend/` contains UI components and client state.
- `src/backend/api/` contains API handler implementations.
- `src/backend/server/` contains server-only authorization, PostgreSQL, validation, and response helpers.
- `src/shared/` contains shared domain types and menu data.
- `database/supabase/` contains database configuration, migrations, and seed data.

Keep database credentials and staff authorization on the server. Do not import backend modules into client components.

## Business and security rules

1. Orders expire after 30 minutes in the backend; the UI does not show a timer or order QR, and staff use order numbers instead of a camera scanner.
2. Award a stamp only for an approved bill of at least ₹100, with a four-hour per-phone limit.
3. Update `last_visit_at` on every approved order, including bills under ₹100.
4. Record cashier actions in the append-only audit log.
5. Restrict WhatsApp win-back messages to opted-in customers with at least two prior visits.
6. Cashier item changes and payment approval must use the existing atomic server/database flows.

## Documentation

- Setup: `docs/setup/SETUP.md`
- Product requirements: `docs/product/PRD.md`
- Architecture: `docs/architecture/ARCHITECTURE.md`
- Database: `docs/database/DATABASE.md`
- API: `docs/api/API.md`
- Design system: `docs/reference/design/DESIGN.md`
- Architecture source material: `docs/reference/architecture/`
- Stitch prompts: `docs/reference/design/murlidhar-stitch-prompt-pack.md`
