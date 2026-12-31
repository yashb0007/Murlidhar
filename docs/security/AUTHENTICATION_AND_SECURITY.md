# 11. Authentication, Authorization & Security

## 11.1 Role-Based Access Control
- **Customers:** UUIDv4 token URLs expose only that order's status and item details. They do not expose customer stamp balances or visit history. Customers sign in on `/account` with a name and phone number, which does not prove who they are, so it returns only the number of approved orders and stamps.
- Online orders link to the account with the typed phone, if there is one. Staff approval decides whether the order counts, and staff check who the customer is before giving a reward. Neither an order nor an account creates WhatsApp consent.
- **Cashiers (`CASHIER`):** Authenticated with a 4-digit shift PIN. A bcrypt PIN hash and peppered lookup hash stay server-side; successful logins receive an opaque, HttpOnly, SameSite=Strict, 8-hour session cookie. Can view active queue, adjust items, approve/reject/revive tokens, and redeem rewards.
- **Owner (`OWNER`):** Full access to `/owner`, `/owner/closeout`, menu pricing edits, and WhatsApp campaign triggers.

## 11.2 Database Access and RLS
- The migrations enable RLS and revoke `PUBLIC` table privileges, but do not define policies using `auth.uid()`.
- The application connects to PostgreSQL from server routes using the server-only `DATABASE_URL`; browser requests are authorized by those routes and database functions.
- Supabase's `anon` and `authenticated` API roles are denied every table and function, including ones added later by the same database role. `database/tests/api_role_permissions.sql` checks this. The functions are `SECURITY DEFINER`, so never grant them to an API role.
- Do not treat RLS as the current tenant boundary. Protect the connection string, use a dedicated least-privilege database role, and add policies if browser-side Supabase access is introduced.

## 11.3 Abuse & Spam Mitigations
- `POST /api/tokens` is open to everyone, with no security check. Unapproved orders count for nothing and expire after 30 minutes.
- Customer sign-in: `5` wrong names per phone and `30` per IP within 15 minutes, and `30` new accounts per IP per hour.
- Rate limit: Max `3` orders per phone and max `30` per IP within 30 minutes. The IP limit leaves room for customers sharing the shop Wi-Fi or a mobile network.
- Meta webhook (`POST /api/webhooks/whatsapp`) verifies `X-Hub-Signature-256` HMAC before processing opt-outs.

## 11.4 Implemented server controls
- API handlers use a server-only PostgreSQL connection and never expose its credentials to the browser.
- Staff session cookies are hashed before database lookup and mapped to an active `staff_users` row before counter or owner access. Failed sign-ins are limited before the PIN or password is checked: 5 per 15 minutes per IP, and 25 per 15 minutes and 50 per day across all unknown devices. A device that has signed in before carries a signed `toi_device` cookie and has its own limit (5 per 15 minutes, 30 per day), so strangers cannot lock the shop out. The cookie grants no access. An owner sign-in also clears a new device for cashier PINs; proxy-provided client IP headers must only be trusted behind a configured trusted proxy.
- Public token reads return order details only; customer profiles, stamp balances, visit history, audit data, and campaigns are not returned by public APIs.
- Counter orders, reward redemption, stamp credits, owner menu changes, and audit records are committed through PostgreSQL functions.
- `next.config.ts` sends a Content-Security-Policy and other protective headers. Add any new third-party script or frame there.
- WhatsApp STOP/UNSUBSCRIBE/CANCEL messages require a valid Meta HMAC signature before opt-out is applied.
