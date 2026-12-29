// TEMPORARY: Razorpay test payment for harishankara.in. See ../README.md for removal.
const ORDERS_URL = 'https://api.razorpay.com/v1/orders';
const MIN_PAISE = 100;

const allowedOrigins = (env) => (env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);

function reply(status, body, origin) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

async function createOrder(env, origin) {
  // The server decides the amount. Anything the page sends is ignored.
  const amount = Number(env.AMOUNT_PAISE);
  if (!Number.isInteger(amount) || amount < MIN_PAISE)
    return reply(400, { error: `The amount must be at least ${MIN_PAISE} paise.` }, origin);

  let res;
  let order;
  try {
    res = await fetch(ORDERS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)}`,
      },
      body: JSON.stringify({ amount, currency: 'INR', receipt: `test_${crypto.randomUUID().slice(0, 18)}` }),
      signal: AbortSignal.timeout(15000),
    });
    order = await res.json();
  } catch (e) {
    console.error('Razorpay order request failed:', e.message);
    return reply(500, { error: 'Razorpay could not be reached. Please try again.' }, origin);
  }
  if (res.status === 401) return reply(401, { error: 'Razorpay rejected the server keys.' }, origin);
  if (!res.ok || !order.id) {
    console.error('Razorpay order error:', res.status, order?.error?.description);
    return reply(500, { error: 'Razorpay could not create the order.' }, origin);
  }
  // The Key ID is public by design. The key secret never leaves the Worker.
  return reply(200, { order_id: order.id, amount: order.amount, currency: order.currency, key_id: env.RAZORPAY_KEY_ID }, origin);
}

async function signatureValid(orderId, paymentId, signature, secret) {
  if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
  const bytes = Uint8Array.from(signature.match(/../g), (h) => parseInt(h, 16));
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, bytes, enc.encode(`${orderId}|${paymentId}`));
}

async function verifyPayment(request, env, origin) {
  const body = await request.json().catch(() => null);
  const fields = [body?.razorpay_order_id, body?.razorpay_payment_id, body?.razorpay_signature];
  if (!fields.every((f) => typeof f === 'string' && f))
    return reply(400, { verified: false, error: 'Payment details are missing.' }, origin);
  if (!(await signatureValid(...fields, env.RAZORPAY_KEY_SECRET)))
    return reply(400, { verified: false, error: 'The payment signature does not match.' }, origin);
  return reply(200, { verified: true, order_id: fields[0], payment_id: fields[1] }, origin);
}

export default {
  async fetch(request, env) {
    const requestOrigin = request.headers.get('Origin');
    const origin = allowedOrigins(env).includes(requestOrigin) ? requestOrigin : null;
    if (!origin) return reply(403, { error: 'This website is not allowed to use the payment test.' }, null);

    if (request.method === 'OPTIONS') {
      const res = reply(204, null, origin);
      res.headers.set('Access-Control-Allow-Methods', 'POST');
      res.headers.set('Access-Control-Allow-Headers', 'Content-Type');
      return res;
    }

    const { pathname } = new URL(request.url);
    if (pathname !== '/api/create-order' && pathname !== '/api/verify-payment')
      return reply(404, { error: 'Not found.' }, origin);
    if (request.method !== 'POST') return reply(405, { error: 'Use POST.' }, origin);
    if (!env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_KEY_ID)
      return reply(500, { error: 'The Razorpay keys are not set on the server.' }, origin);
    // Safety stop: this temporary test must never take real money.
    if (!env.RAZORPAY_KEY_ID.startsWith('rzp_test_'))
      return reply(500, { error: 'Only Razorpay test keys are allowed here.' }, origin);

    return pathname === '/api/create-order' ? createOrder(env, origin) : verifyPayment(request, env, origin);
  },
};
