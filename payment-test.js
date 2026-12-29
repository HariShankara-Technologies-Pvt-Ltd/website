// TEMPORARY: Razorpay test payment. To remove it, delete payment-test.html and payment-test.js.
// Browser only: there is no server, so the payment is not verified. Never use this for real payments.
const KEY_ID = 'rzp_test_UHk3x8RDa9is0s'; // the public Key ID (test mode). Never put the key secret here.
const AMOUNT_PAISE = 100;

const payButton = document.querySelector('#pay');
const statusText = document.querySelector('#status');

function show(message, kind = '') {
    statusText.textContent = message;
    statusText.className = kind;
}

payButton.addEventListener('click', () => {
    if (!window.Razorpay) return show('Razorpay could not be loaded. Check your connection and refresh the page.', 'error');
    payButton.disabled = true;
    let failure = '';
    const checkout = new Razorpay({
        key: KEY_ID,
        amount: AMOUNT_PAISE,
        currency: 'INR',
        name: 'HariShankara Technologies',
        description: 'Test payment',
        theme: { color: '#0a5a2c' },
        handler: (payment) => {
            show(`Test payment completed. Payment ID: ${payment.razorpay_payment_id}`, 'ok');
            payButton.disabled = false;
        },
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
});
