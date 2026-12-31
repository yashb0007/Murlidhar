# Murlidhar Taste of Indore

Mobile-first ordering and staff operations for Murlidhar Taste of Indore.

## Project map

- `src/app/` - Next.js pages and API route adapters.
- `src/frontend/` - Customer, cashier, and owner UI.
- `src/backend/` - API handlers and server-only services.
- `src/shared/` - Shared menu data and domain types.
- `database/supabase/` - Supabase config, migrations, and seed data.
- `docs/` - Product, setup, API, database, and operations documentation.
- `docs/reference/` - Architecture and design source material.
- `docs/archive/` - Preserved documentation snapshots.
- `scripts/` - Local project utilities.

## Getting started

See `docs/9. Setup.md` for environment variables, Supabase setup, and staff provisioning.

```powershell
npm install
npm run dev
```

## Checks

With the local database running, this lints, type-checks, builds and tests everything:

```powershell
npm run check
```

## Key design decisions

- Customers pay in person; staff approve or reject orders at the counter.
- The backend enforces order expiry; the UI does not show a countdown or order QR/scanner.
- Staff sign in with server-validated PIN sessions.
- Database credentials are server-only; Supabase's public API roles have no access.
