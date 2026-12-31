import { createHmac } from 'node:crypto';
import nextEnv from '@next/env';
import pg from 'pg';
import { databaseConfig } from '../src/backend/server/database-config.mjs';

nextEnv.loadEnvConfig(process.cwd());

const {
  DATABASE_URL,
  OWNER_PASSWORD_PEPPER,
  OWNER_DISPLAY_NAME,
  OWNER_USERNAME,
  OWNER_PASSWORD,
} = process.env;

if (!DATABASE_URL) throw new Error('Set DATABASE_URL before provisioning an owner.');
if (!OWNER_PASSWORD_PEPPER || OWNER_PASSWORD_PEPPER.length < 32) {
  throw new Error('Set OWNER_PASSWORD_PEPPER to a random secret of at least 32 characters.');
}
// With --reset, sets a new password for an existing owner and signs them out everywhere.
const reset = process.argv.includes('--reset');
if (!reset && !OWNER_DISPLAY_NAME?.trim()) throw new Error('Set OWNER_DISPLAY_NAME.');
if (!OWNER_USERNAME || !/^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/.test(OWNER_USERNAME)) {
  throw new Error('Set OWNER_USERNAME to 3-32 letters, numbers, dots, underscores, or hyphens.');
}
if (!OWNER_PASSWORD || OWNER_PASSWORD.length < 12 || OWNER_PASSWORD.length > 128) {
  throw new Error('Set OWNER_PASSWORD to a password between 12 and 128 characters.');
}

const passwordMaterial = createHmac('sha256', OWNER_PASSWORD_PEPPER)
  .update(OWNER_PASSWORD)
  .digest('hex');
const pool = new pg.Pool({ ...databaseConfig(), max: 1 });
try {
  const username = OWNER_USERNAME.toLowerCase();
  const { rows } = reset
    ? await pool.query(
      'SELECT public.reset_owner_password($1, $2, $3) AS staff',
      ['murlidhar', username, passwordMaterial]
    )
    : await pool.query(
      'SELECT public.provision_owner_user($1, $2, $3, $4) AS staff',
      ['murlidhar', OWNER_DISPLAY_NAME.trim(), username, passwordMaterial]
    );
  const staff = rows[0]?.staff;
  if (!staff) throw new Error('Owner provisioning returned no account.');
  console.log(`${reset ? 'Reset the password for' : 'Created'} owner account ${staff.username} (${staff.id}).`);
} finally {
  await pool.end();
}
