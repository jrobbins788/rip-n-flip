// How many status reads to take before showing "still processing".
// Two seconds apart, so this is about half a minute of waiting for Stripe
// to move a card, Klarna, Afterpay, or Affirm payment to "paid".
export const PAYMENT_POLL_LIMIT = 15;
export const PAYMENT_POLL_INTERVAL_MS = 2000;

/**
 * Decide what the payment-success page should do with one status read.
 *
 * Stripe sends Klarna, Afterpay, and Affirm buyers to the success URL while
 * `payment_status` is still `unpaid` and the Checkout Session is `complete`.
 * A card payment can also still be `open` for a few seconds. Those are not
 * failed charges: the listing stays on hold and a later webhook can mark it
 * sold. Only an expired or failed session is a real failure.
 *
 * @returns {'success' | 'failed' | 'processing' | 'poll'}
 */
export function classifyPaymentPoll({
  paymentStatus,
  sessionStatus,
  attempts,
  maxAttempts = PAYMENT_POLL_LIMIT,
  requestFailed = false,
}) {
  if (!requestFailed) {
    if (paymentStatus === 'paid') {
      return 'success';
    }
    if (sessionStatus === 'expired' || sessionStatus === 'failed') {
      return 'failed';
    }
  }
  if (attempts + 1 >= maxAttempts) {
    return 'processing';
  }
  return 'poll';
}
