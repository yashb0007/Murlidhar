import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import nextEnv from '@next/env';
import pg from 'pg';
import { databaseConfig } from '../src/backend/server/database-config.mjs';

nextEnv.loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env.local before migrating.');

const migrationsDirectory = fileURLToPath(new URL('../database/supabase/migrations/', import.meta.url));
const seedPath = fileURLToPath(new URL('../database/supabase/seed.sql', import.meta.url));
const pool = new pg.Pool({ ...databaseConfig(), max: 1 });
const client = await pool.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const migrations = (await readdir(migrationsDirectory))
    .filter((name) => name.endsWith('.sql'))
    .sort();

  for (const migration of migrations) {
    const alreadyApplied = await client.query(
      'SELECT 1 FROM public.schema_migrations WHERE version = $1',
      [migration]
    );
    if (alreadyApplied.rowCount) continue;

    await client.query('BEGIN');
    try {
      const sql = await readFile(path.join(migrationsDirectory, migration), 'utf8');
      await client.query(sql);
      await client.query('INSERT INTO public.schema_migrations (version) VALUES ($1)', [migration]);
      await client.query('COMMIT');
      console.log(`Applied ${migration}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error(`Migration failed: ${migration}`, { cause: error });
    }
  }

  const seedApplied = await client.query(
    "SELECT 1 FROM public.schema_migrations WHERE version = 'seed.sql'"
  );
  if (!seedApplied.rowCount) {
    await client.query('BEGIN');
    try {
      await client.query(await readFile(seedPath, 'utf8'));
      await client.query("INSERT INTO public.schema_migrations (version) VALUES ('seed.sql')");
      await client.query('COMMIT');
      console.log('Seeded shop and menu data');
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error('Database seed failed.', { cause: error });
    }
  }
} finally {
  client.release();
  await pool.end();
}
