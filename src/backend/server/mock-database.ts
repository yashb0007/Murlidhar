import 'server-only';
import { createHmac } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';

// Kept across hot reloads. Everything is gone when the dev server stops.
const store = globalThis as typeof globalThis & { mockDatabase?: Promise<PGlite> };

/** PostgreSQL in memory, built from the real migrations and menu, plus sample orders. */
export function getMockDatabase() {
  store.mockDatabase ??= createMockDatabase();
  return store.mockDatabase;
}

async function createMockDatabase() {
  const { PGlite } = await import('@electric-sql/pglite');
  const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto');
  const db = await PGlite.create({ extensions: { pgcrypto } });

  const directory = path.join(process.cwd(), 'database', 'supabase');
  const migrations = (await readdir(path.join(directory, 'migrations')))
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => path.join('migrations', name));
  for (const file of [...migrations, 'seed.sql']) {
    await db.exec(await readFile(path.join(directory, file), 'utf8'));
  }
  await addSampleData(db);
  return db;
}

const keyed = (pepper: string | undefined, value: string) =>
  createHmac('sha256', pepper ?? '').update(value).digest('hex');

async function addSampleData(db: PGlite) {
  const { STAFF_PIN_PEPPER, OWNER_PASSWORD_PEPPER } = process.env;
  const { rows: [cashier] } = await db.query<{ id: string }>(
    `SELECT provision_staff_user('murlidhar', 'Mock Cashier', 'CASHIER', $1)->>'id' AS id`,
    [keyed(STAFF_PIN_PEPPER, '1234')]
  );
  const ownerPin = keyed(STAFF_PIN_PEPPER, '9999');
  await db.query(
    `SELECT provision_owner_user('murlidhar', 'Mock Owner', 'owner', $1)`,
    [keyed(OWNER_PASSWORD_PEPPER, 'mock-password')]
  );
  await db.query(
    `UPDATE staff_users SET pin_lookup_hash = $1, pin_hash = crypt($1, gen_salt('bf', 4)) WHERE username = 'owner'`,
    [ownerPin]
  );

  const order = (...items: [menuItemId: string, qty: number][]) =>
    JSON.stringify(items.map(([menuItemId, qty]) => ({ menuItemId, qty })));

  for (const [phone, name] of [['+919800000005', 'Asha'], ['+919800000006', 'Ravi']]) {
    await db.query(`SELECT customer_sign_in('murlidhar', $1, $2, 'mock-data', $1)`, [phone, name]);
  }

  // Paid today. The first customer then has five stamps, enough for a reward.
  const paid = [
    ['+919800000005', order(['special-thali', 1]), 'CASH'],
    ['+919800000006', order(['veg-thali', 1], ['butter-milk', 2]), 'COUNTER_UPI'],
    [null, order(['indori-poha', 2], ['samosa', 1]), 'CASH'],
  ] as const;
  for (const [phone, items, mode] of paid) {
    await db.query(`SELECT create_walk_in_order('murlidhar', $1, $2, $3, $4)`, [cashier.id, phone, items, mode]);
  }
  await db.query(
    `INSERT INTO stamp_ledger (shop_id, customer_id, delta, reason)
     SELECT shop_id, id, 1, 'MOCK_DATA' FROM customers, generate_series(1, 4) WHERE phone_e164 = '+919800000005'`
  );

  // Waiting at the counter.
  const waiting = [
    ['+919800000005', order(['veg-thali', 1], ['lassi', 1])],
    ['+919800000007', order(['indori-poha', 3], ['jalebi-100g', 1])],
    ['+919800000008', order(['paneer-butter-masala', 1], ['aaloo-paratha', 3])],
  ];
  for (const [phone, items] of waiting) {
    await db.query(`SELECT create_customer_order('murlidhar', $1, NULL, false, $2, 'mock-data')`, [phone, items]);
  }
}
