import 'server-only';
import { Pool, type QueryResultRow } from 'pg';
import { databaseConfig } from '@/backend/server/database-config.mjs';

const DATABASE_FUNCTIONS = [
  'create_customer_order',
  'approve_counter_order',
  'create_walk_in_order',
  'adjust_counter_order',
  'reject_counter_order',
  'link_order_customer',
  'create_menu_item',
  'update_menu_item',
  'expire_order_tokens',
  'create_staff_pin_session',
  'create_local_test_staff_session',
  'resolve_staff_session',
  'revoke_staff_session',
  'manage_staff_user',
  'provision_staff_user',
  'void_counter_order',
  'owner_dashboard_summary',
  'save_daily_closeout',
  'create_owner_password_session',
  'provision_owner_user',
  'erase_customer',
  'customer_sign_in',
  'customer_account',
  'customer_sign_out',
] as const;

type DatabaseFunction = (typeof DATABASE_FUNCTIONS)[number];

let pool: Pool | undefined;

function getPostgresPool() {
  if (pool) return pool;

  pool = new Pool({
    ...databaseConfig(),
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  pool.on('error', (error) => console.error('Unexpected PostgreSQL pool error:', error));
  return pool;
}

export async function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = []
): Promise<{ rows: Row[] }> {
  // Set by npm run dev:mock. Production builds drop this branch and the mock code with it.
  if (process.env.NODE_ENV !== 'production' && process.env.MOCK_API === 'true') {
    const { getMockDatabase } = await import('@/backend/server/mock-database');
    return (await getMockDatabase()).query<Row>(text, values);
  }
  return getPostgresPool().query<Row>(text, values);
}

export async function callDatabaseFunction<Result>(
  name: DatabaseFunction,
  values: unknown[] = []
): Promise<Result> {
  if (!DATABASE_FUNCTIONS.includes(name)) throw new Error('Database function is not allowed.');

  const args = values.map((_, index) => `$${index + 1}`).join(', ');
  const { rows } = await query<{ result: Result }>(
    `SELECT public.${name}(${args}) AS result`,
    // pg sends JS arrays as Postgres arrays, but these functions take lists as jsonb.
    values.map((value) => (Array.isArray(value) ? JSON.stringify(value) : value))
  );
  if (!rows[0]) throw new Error(`Database function ${name} returned no result.`);
  return rows[0].result;
}
