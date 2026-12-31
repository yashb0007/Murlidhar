import { createHmac } from 'node:crypto';
import nextEnv from '@next/env';
import pg from 'pg';
import { databaseConfig } from '../src/backend/server/database-config.mjs';

nextEnv.loadEnvConfig(process.cwd());

const { DATABASE_URL, STAFF_PIN_PEPPER, STAFF_PIN, STAFF_DISPLAY_NAME, STAFF_ROLE } = process.env;
if (!DATABASE_URL) throw new Error('Set DATABASE_URL before provisioning staff.');
if (!STAFF_PIN_PEPPER || STAFF_PIN_PEPPER.length < 32) {
  throw new Error('Set STAFF_PIN_PEPPER to a random secret of at least 32 characters.');
}
if (!STAFF_PIN || !/^\d{4}$/.test(STAFF_PIN)) {
  throw new Error('Set STAFF_PIN to a 4-digit PIN.');
}
if (!STAFF_DISPLAY_NAME?.trim()) {
  throw new Error('Set STAFF_DISPLAY_NAME.');
}
if (STAFF_ROLE !== 'CASHIER') {
  throw new Error('Staff PIN provisioning is for CASHIER accounts only. Use owner:provision for owners.');
}

const pinMaterial = createHmac('sha256', STAFF_PIN_PEPPER).update(STAFF_PIN).digest('hex');
const pool = new pg.Pool({ ...databaseConfig(), max: 1 });
try {
  const { rows } = await pool.query(
    'SELECT public.provision_staff_user($1, $2, $3::public.staff_role, $4) AS staff',
    ['murlidhar', STAFF_DISPLAY_NAME.trim(), STAFF_ROLE, pinMaterial]
  );
  const staff = rows[0]?.staff;
  if (!staff) throw new Error('Staff provisioning returned no account.');
  console.log(`Created ${staff.role} account for ${staff.display_name} (${staff.id}).`);
} finally {
  await pool.end();
}
