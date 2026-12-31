# 9. Local & Production Setup Guide

## 9.1 Prerequisites
- Node.js 20+ and npm
- Docker Desktop for the local PostgreSQL database
- Meta Developer App with WhatsApp Business Cloud API access

### Mock mode, with nothing to set up
```powershell
npm ci
npm run dev:mock
```

This runs the real API routes and migrations on an in-memory PostgreSQL with sample
orders. It needs no Docker, `.env.local`, keys or internet. The sign-ins are printed at the start, and all data is cleared when you stop it.
It ignores `DATABASE_URL`, so it cannot touch Supabase. Mock mode does not exist in
production builds.

## 9.2 Local database and app
```powershell
npm ci
Copy-Item .env.example .env.local
npm run db:start
npm run db:migrate
npm run dev
```

The local database is PostgreSQL 15, bound to `127.0.0.1:54329`, with its own
Docker volume. It does not stop or alter other Docker projects. The migration
runner creates the schema and seeds the shop plus all 57 menu items once; later
runs do not overwrite menu changes.

Menu photos are served from `public/images/menu/<menu-item-id>.webp`. Replace
those files with restaurant photos using the same item IDs before deployment.
The current third-party photo credits are available at `/image-credits`.

Set `STAFF_PIN_PEPPER`, `OWNER_PASSWORD_PEPPER`, and `RATE_LIMIT_PEPPER` in
`.env.local` to separate random secrets of at least 32 characters. Keep them
server-only; never prefix them with `NEXT_PUBLIC_`. Fill the cron
and WhatsApp secrets before enabling those integrations.

For local testing only, seed the test accounts:

```powershell
npm run db:seed-test-users
```

The local counter login in development offers Staff and Owner selection. Use staff PIN
`1234` or owner PIN `9999`; the customer order form pre-fills `9876543210`.
These test accounts can only be seeded into a loopback database, and owner PIN
login is rejected in production.

Create the initial owner from a trusted local shell by setting
`OWNER_DISPLAY_NAME`, `OWNER_USERNAME`, and `OWNER_PASSWORD` in `.env.local`,
then run:

```bash
npm run owner:provision
```

Owner passwords must be 12-128 characters. The script sends a peppered HMAC to
PostgreSQL, where only a bcrypt hash is stored; it never prints the password.
Sign in at `/owner-login`. Every `/owner/*` page validates the owner session on
the server. Owner accounts use username/password and do not have cashier PINs.

If an owner forgets the password, set `OWNER_USERNAME` and a new `OWNER_PASSWORD`,
then run `npm run owner:reset-password`. This also signs them out everywhere.

Cashier PINs use 4 digits. Set `STAFF_DISPLAY_NAME`, `STAFF_ROLE=CASHIER`, and
`STAFF_PIN`, then run `npm run staff:provision`. PINs are peppered and bcrypt
hashed; the PIN is never stored in plaintext. Do not use demo credentials in
production.

## 9.3 Backend routes
- `GET /api/menu?shop=murlidhar`
- `POST /api/tokens` and `GET /api/tokens/{uuid}`
- `GET`, `POST` and `DELETE /api/account`
- `GET /api/counter/queue`
- `POST /api/counter/tokens/{id}/approve`, `/reject`, `/revive`; `PATCH .../adjust`
- `POST /api/counter/walk-in` and `/api/counter/rewards/quote`
- `POST /api/owner/menu`, `PATCH /api/owner/menu/{id}`, and `GET /api/owner/closeout?date=YYYY-MM-DD`
- `POST /api/owner/login`
- `GET /api/cron/expire-tokens`, `GET /api/cron/winback`
- `GET/POST /api/webhooks/whatsapp`

Staff routes verify the HttpOnly session cookie and active role server-side.
Customer order creation recomputes prices inside PostgreSQL. Approval, reward redemption, audit writes, and stamp updates run
transactionally in database functions.

## 9.4 Supabase-hosted PostgreSQL
For production, keep using these PostgreSQL migrations and provide the
Supabase project's server-only PostgreSQL connection string as `DATABASE_URL`.
For Vercel, use one of the Supabase pooler connection strings when a direct
database connection is unavailable. Supabase signs its certificates itself, so
download the certificate from the project's database settings and put its full text in
`DATABASE_CA_CERT`. Without it the connection fails with a self-signed
certificate error. Never turn certificate checking off to get around that. Do not
configure a browser Supabase key: this application connects from the server
and performs owner/cashier authorization itself. Keep all peppers and database
credentials out of client-visible variables.

The migrations remove all table and function access from Supabase's `anon` and
`authenticated` roles. The app does not use the Supabase Data API, so also turn
it off in the project's API settings.

Run `npm run db:migrate` against the production database from a trusted
deployment environment before deploying the app. Migrations keep working with the
previously deployed version, so always migrate first. Provision the production
owner with `npm run owner:provision` using strong unique credentials and
secrets. Provision cashiers separately with `npm run staff:provision`.

## 9.5 Vercel deployment
Set the server-only variables from `.env.example` in Vercel Project Settings.
`vercel.json` schedules token cleanup daily at 00:00 IST (18:30 UTC) and the
WhatsApp win-back job daily at 10:00 AM IST (04:30 UTC). Expiry is enforced
immediately by order reads and approval, independent of the cleanup schedule.
