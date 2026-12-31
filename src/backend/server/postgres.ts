import 'server-only';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';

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
] as const;

type DatabaseFunction = (typeof DATABASE_FUNCTIONS)[number];

let pool: Pool | undefined;

export function getPostgresPool() {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not configured.');

  pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  pool.on('error', (error) => console.error('Unexpected PostgreSQL pool error:', error));
  return pool;
}

export function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = []
): Promise<QueryResult<Row>> {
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
