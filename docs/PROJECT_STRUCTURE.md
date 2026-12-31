# Project structure

The project separates Next.js routing from UI, backend logic, and database assets:

- `README.md` - project entry point, directory guide, and common commands.
- `GEMINI.md` - project-specific engineering and business rules.
- `src/app/` - Next.js pages, layouts, and thin HTTP route adapters; URL paths live here.
- `src/frontend/features/` - customer, cashier, and owner UI components.
- `src/frontend/state/` - client-side UI state and API-backed interactions.
- `src/shared/` - domain types and the canonical menu configuration used across layers.
- `src/backend/api/` - server-side HTTP handler implementations.
- `src/backend/server/` - server-only PostgreSQL access, authorization, validation, and response helpers.
- `database/supabase/` - Supabase CLI config, migrations, and seed data.
- `database/tests/` - SQL tests that roll back their own data.
- `docs/` - current product, setup, architecture, API, and operations documentation.
- `docs/reference/` - preserved design and architecture source material.
- `docs/archive/` - zipped snapshots of earlier documentation.
- `references/upstream-repository/` - separate upstream Git checkout; it is not part of the app build.
- `scripts/` - local maintenance and staff-provisioning utilities.
- Root configuration files - stay at the root because Next.js, TypeScript, ESLint, Tailwind, PostCSS, npm, and Vercel discover them there.

Keep API route adapters in `src/app/api/` because the Next.js App Router discovers
handlers there. They should only re-export implementations from `src/backend/api/`.
Never import backend modules into client components or expose the database
connection string to browser code.
