// TEMPORARY: Razorpay test payment. See payment-worker/README.md for removal.
const LIVE_API = ''; // the Worker's https://….workers.dev address, set after it is deployed
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const API = isLocal ? 'http://127.0.0.1:8787' : LIVE_API;

const payButton = document.querySelector('#pay');
const statusText = document.querySelector('#status');

function show(message, kind = '') {
    statusText.textContent = message;
    statusText.className = kind;
}

async function post(path, body = {}) {
    let res;
    try {
        res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
        throw new Error('The payment server could not be reached. Please try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
}

async function verify(payment) {
    show('Checking the payment…');
    try {
        const result = await post('/api/verify-payment', payment);
        show(`Test payment successful and verified. Payment ID: ${result.payment_id}`, 'ok');
    } catch (e) {
        show(`The payment could not be verified. ${e.message} Payment ID: ${payment.razorpay_payment_id}`, 'error');
    } finally {
        payButton.disabled = false;
    }
}

payButton.addEventListener('click', async () => {
    if (!API) return show('The payment server is not connected yet.', 'error');
    if (!window.Razorpay) return show('Razorpay could not be loaded. Check your connection and refresh the page.', 'error');
    payButton.disabled = true;
    show('Starting the payment…');
    try {
        const order = await post('/api/create-order');
        let failure = '';
        const checkout = new Razorpay({
            key: order.key_id,
            order_id: order.order_id,
            amount: order.amount,
            currency: order.currency,
            name: 'HariShankara Technologies',
            description: 'Test payment',
            theme: { color: '#0a5a2c' },
            handler: verify,
            modal: {
                ondismiss: () => {
                    show(failure || 'Payment cancelled. No payment was made.', 'error');
                    payButton.disabled = false;
                },
            },
        });
        // Razorpay keeps its window open after a failure so the visitor can try again.
        checkout.on('payment.failed', ({ error }) => {
            failure = `Payment failed. ${error?.description || 'Please try again.'}`;
            show(failure, 'error');
        });
        checkout.open();
        show('Complete the payment in the Razorpay window.');
    } catch (e) {
        show(e.message, 'error');
        payButton.disabled = false;
    }
});
