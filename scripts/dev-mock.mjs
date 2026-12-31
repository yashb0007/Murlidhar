// Runs the whole app with no database, keys or internet: npm run dev:mock
// These values win over .env.local, so mock mode can never reach your real database.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const secret = () => randomBytes(32).toString('hex');
const env = {
  ...process.env,
  MOCK_API: 'true',
  DATABASE_URL: 'postgresql://mock@localhost/mock',
  DATABASE_CA_CERT: '',
  STAFF_PIN_PEPPER: secret(),
  OWNER_PASSWORD_PEPPER: secret(),
  RATE_LIMIT_PEPPER: secret(),
  CRON_SECRET: '',
  WHATSAPP_ACCESS_TOKEN: '',
  WHATSAPP_APP_SECRET: '',
};

console.log(`
Mock mode: sample data in memory, cleared when you stop the server.
  Cashier   /counter/login   PIN 1234
  Owner     /owner-login     owner / mock-password   (or PIN 9999 on /counter/login)
  Customer  /account         Asha / 98000 00005      (5 stamps, reward ready)
`);

const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', ...process.argv.slice(2)], {
  env,
  stdio: 'inherit',
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.kill(signal));
app.once('exit', (code) => process.exit(code ?? 0));
