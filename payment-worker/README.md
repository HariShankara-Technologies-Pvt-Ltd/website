# Razorpay test payment (temporary)

A Rs 1 test payment for harishankara.in, using Razorpay Standard Checkout in test mode.

- `../payment-test.html` and `../payment-test.js`: the test page
- `src/index.js`: Cloudflare Worker with `POST /api/create-order` and `POST /api/verify-payment`

The Worker refuses live keys, so it cannot take real money.

## Run locally

1. Copy `.env.example` to `.env` and fill in the Razorpay **test** keys. Git ignores `.env`.
2. `npm install`
3. In one terminal: `npm run dev` (Worker, port 8787)
4. In a second terminal: `npm run site` (website, port 5500)
5. Open http://localhost:5500/payment-test.html

`npm test` runs the automated tests.

## Go live

1. `npx wrangler login`
2. `npm run deploy`, then note the `workers.dev` address it prints
3. `npx wrangler secret put RAZORPAY_KEY_ID` and `npx wrangler secret put RAZORPAY_KEY_SECRET`
4. Put the `workers.dev` address in `LIVE_API` in `../payment-test.js`
5. Publish the website as usual

## Remove

1. `npx wrangler delete`
2. Delete `payment-worker/`, `payment-test.html` and `payment-test.js`
3. Remove the "Razorpay test payment" lines from `.gitignore`
