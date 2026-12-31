import { createHmac } from 'node:crypto';
import nextEnv from '@next/env';
import pg from 'pg';
import { databaseConfig } from '../src/backend/server/database-config.mjs';

nextEnv.loadEnvConfig(process.cwd());

if (process.env.NODE_ENV === 'production') {
  throw new Error('Local test users cannot be created in a production environment.');
}

const { DATABASE_URL, STAFF_PIN_PEPPER } = process.env;
if (!DATABASE_URL) throw new Error('Set DATABASE_URL before creating local test users.');
const host = new URL(DATABASE_URL).hostname;
if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) {
  throw new Error('Local test users can only be created in a loopback PostgreSQL database.');
}
if (!STAFF_PIN_PEPPER || STAFF_PIN_PEPPER.length < 32) {
  throw new Error('Set STAFF_PIN_PEPPER to a random secret of at least 32 characters.');
}

const testUsers = [
  { displayName: 'Local Test Staff', role: 'CASHIER', pin: '1234' },
  { displayName: 'Local Test Owner', role: 'OWNER', pin: '9999' },
];
const pool = new pg.Pool({ ...databaseConfig(), max: 1 });
try {
  for (const user of testUsers) {
    const pinMaterial = createHmac('sha256', STAFF_PIN_PEPPER).update(user.pin).digest('hex');
    const { rows } = await pool.query(
      `INSERT INTO public.staff_users (
         shop_id, display_name, role, is_active, pin_hash, pin_lookup_hash
       )
       SELECT id, $1, $2::public.staff_role, true, crypt($3, gen_salt('bf', 12)), $3
       FROM public.shops WHERE slug = 'murlidhar'
       ON CONFLICT (shop_id, pin_lookup_hash) WHERE pin_lookup_hash IS NOT NULL
       DO UPDATE SET
         display_name = EXCLUDED.display_name,
         role = EXCLUDED.role,
         is_active = true,
         pin_hash = EXCLUDED.pin_hash
       RETURNING id, display_name, role`,
      [user.displayName, user.role, pinMaterial]
    );
    if (!rows[0]) throw new Error('The Murlidhar shop was not found while creating local test users.');
  }
  console.log('Local test accounts ready: Staff PIN 1234; Owner PIN 9999.');
} finally {
  await pool.end();
}
