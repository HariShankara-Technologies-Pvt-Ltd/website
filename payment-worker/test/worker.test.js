import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/index.js';

const ORIGIN = 'https://harishankara.in';
const env = { RAZORPAY_KEY_ID: 'rzp_test_dummy', RAZORPAY_KEY_SECRET: 'dummy-secret', AMOUNT_PAISE: '100', ALLOWED_ORIGINS: ORIGIN };
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const call = (path, { body = {}, method = 'POST', origin = ORIGIN, vars = {} } = {}) =>
  worker.fetch(
    new Request(`https://worker.test${path}`, {
      method,
      headers: origin ? { Origin: origin } : {},
      body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    }),
    { ...env, ...vars },
  );
const razorpay = (status, body) => { globalThis.fetch = async () => Response.json(body, { status }); };
const sign = (o, p, secret = env.RAZORPAY_KEY_SECRET) => createHmac('sha256', secret).update(`${o}|${p}`).digest('hex');
const payment = (signature) => ({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: signature });

test('creates an order with the server amount and never returns the secret', async () => {
  let sent;
  globalThis.fetch = async (_url, init) => { sent = JSON.parse(init.body); return Response.json({ id: 'order_1', amount: 100, currency: 'INR' }); };
  const res = await call('/api/create-order', { body: { amount: 999999 } });
  const text = await res.text();
  assert.equal(res.status, 200);
  assert.equal(sent.amount, 100);
  assert.deepEqual(JSON.parse(text), { order_id: 'order_1', amount: 100, currency: 'INR', key_id: 'rzp_test_dummy' });
  assert.ok(!text.includes(env.RAZORPAY_KEY_SECRET));
});

test('create-order failures use the right status', async () => {
  assert.equal((await call('/api/create-order', { vars: { AMOUNT_PAISE: '99' } })).status, 400);
  razorpay(401, { error: {} });
  assert.equal((await call('/api/create-order')).status, 401);
  razorpay(400, { error: { description: 'bad' } });
  assert.equal((await call('/api/create-order')).status, 500);
  globalThis.fetch = async () => { throw new Error('offline'); };
  assert.equal((await call('/api/create-order')).status, 500);
});

test('refuses live or missing keys', async () => {
  assert.equal((await call('/api/create-order', { vars: { RAZORPAY_KEY_ID: 'rzp_live_x' } })).status, 500);
  assert.equal((await call('/api/create-order', { vars: { RAZORPAY_KEY_SECRET: '' } })).status, 500);
});

test('verifies only a matching signature', async () => {
  const good = await call('/api/verify-payment', { body: payment(sign('order_1', 'pay_1')) });
  assert.equal(good.status, 200);
  assert.equal((await good.json()).verified, true);
  for (const bad of [sign('order_1', 'pay_2'), sign('order_1', 'pay_1', 'other'), 'abc', 'z'.repeat(64)]) {
    const res = await call('/api/verify-payment', { body: payment(bad) });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).verified, false);
  }
});

test('missing fields or bad JSON return 400', async () => {
  for (const body of [{}, payment(''), 'not json', 'null'])
    assert.equal((await call('/api/verify-payment', { body })).status, 400);
});

test('only allowed websites, POST and known paths', async () => {
  assert.equal((await call('/api/create-order', { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('/api/create-order', { origin: null })).status, 403);
  assert.equal((await call('/api/create-order', { method: 'GET' })).status, 405);
  assert.equal((await call('/other')).status, 404);
  const pre = await call('/api/create-order', { method: 'OPTIONS' });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), ORIGIN);
});
