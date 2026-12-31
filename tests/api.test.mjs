// Started by scripts/run-tests.mjs, which provides the running app and a fresh database.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { after, test } from 'node:test';
import pg from 'pg';

const { BASE_URL, DATABASE_URL } = process.env;
const db = new pg.Pool({ connectionString: DATABASE_URL, max: 2 });
after(() => db.end());

/** One browser: keeps its cookies and has its own IP address. */
function device(ip) {
  const cookies = new Map();
  return {
    cookies,
    async call(method, path, body) {
      const response = await fetch(BASE_URL + path, {
        method,
        headers: {
          'x-real-ip': ip,
          cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body && JSON.stringify(body),
      });
      for (const cookie of response.headers.getSetCookie()) {
        const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie);
        cookies.set(name, value);
      }
      return { status: response.status, headers: response.headers, body: await response.json().catch(() => null) };
    },
  };
}
const signIn = (browser, pin = '1234') => browser.call('POST', '/api/staff/login', { pin });
const ownerSignIn = (browser, password = 'first-password-123') =>
  browser.call('POST', '/api/owner/login', { username: 'owner', password });
const thali = [{ menuItemId: 'special-thali', qty: 1 }];
const paidOrders = async () =>
  Number((await db.query("SELECT count(*) FROM orders WHERE status = 'APPROVED_PAID'")).rows[0].count);

test('visitors get the menu, no session, and protective headers', async () => {
  const visitor = device('10.0.0.1');
  const menu = await visitor.call('GET', '/api/menu');
  assert.equal(menu.body.items.length, 57);
  assert.match(menu.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.deepEqual((await visitor.call('GET', '/api/staff/session')).body, { staff: null });
});

test('private routes refuse visitors, and owner routes refuse cashiers', async () => {
  const visitor = device('10.0.0.2');
  assert.equal((await visitor.call('GET', '/api/counter/queue')).status, 401);
  assert.equal((await visitor.call('POST', '/api/counter/walk-in', { items: thali, paymentMode: 'CASH' })).status, 401);
  const cashier = device('10.0.0.3');
  assert.equal((await signIn(cashier)).status, 200);
  assert.equal((await cashier.call('GET', '/api/counter/queue')).status, 200);
  assert.equal((await cashier.call('GET', '/api/owner/closeout')).status, 403);
  assert.equal((await cashier.call('POST', '/api/owner/customers/erase', { phone: '9876543210' })).status, 403);
});

test('a retried walk-in order is charged once', async () => {
  const cashier = device('10.0.0.4');
  await signIn(cashier);
  const order = { items: thali, paymentMode: 'CASH', requestId: randomBytes(16).toString('hex') };
  const before = await paidOrders();
  const replies = await Promise.all([1, 2, 3].map(() => cashier.call('POST', '/api/counter/walk-in', order)));
  assert.deepEqual(replies.map((reply) => reply.status), [201, 201, 201]);
  assert.equal(new Set(replies.map((reply) => reply.body.orderId)).size, 1);
  assert.equal(await paidOrders(), before + 1);

  const changed = await cashier.call('POST', '/api/counter/walk-in', { ...order, paymentMode: 'COUNTER_UPI' });
  assert.equal(changed.status, 409);
  assert.match(changed.body.error, /already saved/);
  assert.equal(await paidOrders(), before + 1);
});

test('strangers guessing PINs cannot lock out a device the shop uses', async () => {
  const counter = device('10.0.1.1');
  await signIn(counter);
  for (let guess = 0; guess < 26; guess += 1) await signIn(device(`10.9.0.${Math.floor(guess / 4)}`), '0000');
  assert.equal((await signIn(device('10.0.1.2'))).status, 429, 'unknown devices are paused');
  assert.equal((await signIn(counter)).status, 200, 'the shop device still works');

  const forged = device('10.0.1.3');
  forged.cookies.set('toi_device', `${'A'.repeat(43)}.${'0'.repeat(64)}`);
  assert.equal((await signIn(forged)).status, 429, 'a forged device cookie does not help');

  const owner = device('10.0.1.4');
  await ownerSignIn(owner);
  assert.equal((await signIn(owner)).status, 200, 'an owner sign-in clears a new device');
});

test('the right owner password stops working after too many guesses', async () => {
  const attacker = device('10.0.2.1');
  for (let guess = 0; guess < 5; guess += 1) {
    assert.equal((await ownerSignIn(attacker, 'wrong-password-123')).status, 401);
  }
  assert.equal((await ownerSignIn(attacker)).status, 429);
});

test('the owner can close a past day but not a future one', async () => {
  const owner = device('10.0.3.1');
  assert.equal((await ownerSignIn(owner)).status, 200);
  const totals = { openingFloatInr: 0, countedCashInr: 0, countedUpiInr: 0 };
  const { today } = (await owner.call('GET', '/api/owner/closeout')).body;
  const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
  assert.equal((await owner.call('POST', '/api/owner/closeout', { date: yesterday, ...totals })).status, 200);
  assert.ok((await owner.call('GET', `/api/owner/closeout?date=${yesterday}`)).body.savedCloseout);
  assert.equal((await owner.call('POST', '/api/owner/closeout', { date: '2999-01-01', ...totals })).status, 400);
});

test('orders and stamps count for an account only after staff approve them', async () => {
  const owner = device('10.0.6.1');
  assert.equal((await ownerSignIn(owner)).status, 200);
  const approve = (id) => owner.call('POST', `/api/counter/tokens/${id}/approve`, { paymentMode: 'CASH' });
  const customer = device('10.0.6.2');
  const phone = '9876511001';
  const counts = async () => (await customer.call('GET', '/api/account')).body.customer;
  assert.equal(await counts(), null);

  const guestOrder = await customer.call('POST', '/api/tokens', { items: thali, phone });
  assert.equal(guestOrder.status, 201, 'anyone can order, with no security check');
  assert.equal((await approve(guestOrder.body.orderId)).body.stampDelta, 0, 'no account, no stamp');

  const waiting = await customer.call('POST', '/api/tokens', { items: thali, phone });
  assert.equal((await customer.call('POST', '/api/account', { name: 'Asha Patil', phone })).status, 200);
  assert.deepEqual(await counts(), { name: 'Asha Patil', orders: 0, stamps: 0 }, 'nothing counts before approval');
  assert.equal((await approve(waiting.body.orderId)).body.stampDelta, 1);
  assert.deepEqual(await counts(), { name: 'Asha Patil', orders: 1, stamps: 1 });

  const signedInOrder = await customer.call('POST', '/api/tokens', { items: thali });
  assert.equal(signedInOrder.status, 201, 'a signed-in customer does not type the number again');
  const queued = (await owner.call('GET', '/api/counter/queue')).body.orders
    .find((order) => order.id === signedInOrder.body.orderId);
  assert.equal(queued.customerName, 'Asha Patil');
  await owner.call('POST', `/api/counter/tokens/${queued.id}/reject`, { reason: 'UNPAID' });
  assert.equal((await counts()).orders, 1, 'a rejected order does not count');

  assert.equal((await customer.call('DELETE', '/api/account')).status, 200);
  assert.equal(await counts(), null);
  assert.equal((await customer.call('POST', '/api/tokens', { items: thali })).status, 400, 'signed out needs a number');
});

test('account sign-in checks the name and limits guesses', async () => {
  const phone = '9876511002';
  const asha = device('10.0.7.1');
  const taps = await Promise.all([1, 2, 3].map(() => asha.call('POST', '/api/account', { name: 'Asha', phone })));
  assert.deepEqual(taps.map((tap) => tap.status), [200, 200, 200], 'tapping twice still signs in');
  const again = await device('10.0.7.2').call('POST', '/api/account', { name: '  asha   PATIL ', phone });
  assert.deepEqual(again.body.customer, { name: 'Asha', orders: 0, stamps: 0 }, 'the first name is enough');

  const stranger = device('10.0.7.3');
  for (let guess = 0; guess < 5; guess += 1) {
    const reply = await stranger.call('POST', '/api/account', { name: `Guess ${guess}`, phone });
    assert.equal(reply.status, 401);
    assert.doesNotMatch(JSON.stringify(reply.body), /asha/i);
  }
  assert.equal((await stranger.call('POST', '/api/account', { name: 'Asha', phone })).status, 429);
  assert.equal((await asha.call('GET', '/api/account')).body.customer.name, 'Asha', 'the signed-in customer is not affected');
  assert.equal((await stranger.call('GET', '/api/counter/queue')).status, 401);
  assert.equal((await asha.call('GET', '/api/counter/queue')).status, 401, 'a customer is not staff');
});

test('erasing a customer keeps the bill and the queue working', async () => {
  const owner = device('10.0.4.1');
  await ownerSignIn(owner);
  await owner.call('POST', '/api/counter/walk-in', { items: thali, paymentMode: 'CASH', phone: '9876500099' });
  const before = await paidOrders();
  const erased = await owner.call('POST', '/api/owner/customers/erase', { phone: '9876500099' });
  assert.deepEqual(erased.body, { found: true, orders: 1 });
  assert.equal(await paidOrders(), before);
  assert.equal((await owner.call('GET', '/api/counter/queue')).status, 200);
  assert.equal((await owner.call('GET', '/api/owner/closeout')).status, 200);
});

test('resetting the owner password signs out old sessions', async () => {
  const owner = device('10.0.5.1');
  await ownerSignIn(owner);
  const reset = spawnSync(process.execPath, ['scripts/provision-owner.mjs', '--reset'], {
    env: { ...process.env, OWNER_USERNAME: 'owner', OWNER_PASSWORD: 'second-password-456' },
    encoding: 'utf8',
  });
  assert.equal(reset.status, 0, reset.stderr);
  assert.equal((await owner.call('GET', '/api/owner/staff')).status, 401);
  assert.equal((await ownerSignIn(owner)).status, 401);
  assert.equal((await ownerSignIn(owner, 'second-password-456')).status, 200);
});
