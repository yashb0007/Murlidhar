// Runs every database and API test against a temporary database, which is removed afterwards.
// Needs a local PostgreSQL (npm run db:start) and a build (npm run build).
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import path from 'node:path';
import nextEnv from '@next/env';
import pg from 'pg';

nextEnv.loadEnvConfig(process.cwd());

const adminUrl = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? 'postgresql://toi_app@127.0.0.1:54329/toi');
if (!['localhost', '127.0.0.1', '[::1]'].includes(adminUrl.hostname)) {
  throw new Error('Tests only run against a local PostgreSQL server.');
}
if (!existsSync('.next/BUILD_ID')) throw new Error('Run npm run build before npm test.');

const testsDirectory = path.join('database', 'tests');
const databaseName = `murlidhar_test_${randomBytes(4).toString('hex')}`;
const testUrl = new URL(adminUrl);
testUrl.pathname = `/${databaseName}`;
const env = {
  ...process.env,
  NODE_ENV: 'production',
  DATABASE_URL: testUrl.toString(),
  DATABASE_CA_CERT: '',
  STAFF_PIN_PEPPER: randomBytes(32).toString('hex'),
  OWNER_PASSWORD_PEPPER: randomBytes(32).toString('hex'),
  RATE_LIMIT_PEPPER: randomBytes(32).toString('hex'),
};

function run(script, args = [], extraEnv = {}) {
  const result = spawnSync(process.execPath, [...args, script], { env: { ...env, ...extraEnv }, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${script} failed.\n${result.stdout}${result.stderr}`);
  return result.stdout;
}

/** Inlines psql's \ir so the files work here as well as in psql. */
async function readSql(file) {
  const sql = await readFile(file, 'utf8');
  const parts = await Promise.all(sql.split('\n').map((line) => {
    const include = /^\\ir (\S+)\s*$/.exec(line);
    return include ? readSql(path.join(path.dirname(file), include[1])) : line;
  }));
  return parts.join('\n');
}

async function runSqlTest(name) {
  const client = new pg.Client({ connectionString: testUrl.toString() });
  await client.connect();
  let passed = 0;
  client.on('notice', (notice) => { if (notice.message?.startsWith('ok: ')) passed += 1; });
  try {
    await client.query(await readSql(path.join(testsDirectory, name)));
    if (passed === 0) throw new Error('no checks ran');
    console.log(`${name}: ${passed} checks passed`);
  } catch (error) {
    throw new Error(`${name}: ${error.message}`);
  } finally {
    await client.end();
  }
}

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

const admin = new pg.Client({ connectionString: adminUrl.toString() });
await admin.connect().catch((error) => {
  throw new Error('No local PostgreSQL. Start it with npm run db:start.', { cause: error });
});
await admin.query(`CREATE DATABASE ${databaseName}`);
let app;
try {
  run('scripts/migrate-database.mjs');
  for (const name of (await readdir(testsDirectory)).filter((file) => file.endsWith('.sql')).sort()) {
    await runSqlTest(name);
  }

  run('scripts/provision-staff.mjs', [], { STAFF_DISPLAY_NAME: 'Test Cashier', STAFF_ROLE: 'CASHIER', STAFF_PIN: '1234' });
  run('scripts/provision-owner.mjs', [], {
    OWNER_DISPLAY_NAME: 'Test Owner', OWNER_USERNAME: 'owner', OWNER_PASSWORD: 'first-password-123',
  });

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let log = '';
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], { env });
  for (const stream of [app.stdout, app.stderr]) stream.on('data', (data) => { log += data; });
  for (let attempt = 0; ; attempt += 1) {
    if (await fetch(`${baseUrl}/api/menu`).then((response) => response.ok, () => false)) break;
    if (attempt === 100 || app.exitCode !== null) throw new Error(`The app did not start.\n${log}`);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  const apiTests = spawn(process.execPath, ['--test', 'tests/api.test.mjs'], {
    env: { ...env, NODE_ENV: 'test', BASE_URL: baseUrl },
    stdio: 'inherit',
  });
  const status = await new Promise((resolve) => apiTests.once('exit', resolve));
  if (status !== 0) throw new Error(`API tests failed.\n${log}`);
  console.log('All tests passed.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (app && app.exitCode === null) {
    app.kill();
    await new Promise((resolve) => app.once('exit', resolve));
  }
  await admin.query(`DROP DATABASE ${databaseName} WITH (FORCE)`);
  await admin.end();
}
