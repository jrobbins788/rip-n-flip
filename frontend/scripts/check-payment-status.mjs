/**
 * Run with: node frontend/scripts/check-payment-status.mjs
 *
 * The helper is ESM inside the CRA package, which Node treats as CommonJS.
 * Copy it to a temp .mjs module so the assertions run without installing
 * the frontend toolchain.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const sourceUrl = new URL('../src/lib/paymentStatus.js', import.meta.url);
const dir = mkdtempSync(join(tmpdir(), 'payment-status-'));
const modulePath = join(dir, 'paymentStatus.mjs');
writeFileSync(modulePath, readFileSync(sourceUrl));

const { classifyPaymentPoll, PAYMENT_POLL_LIMIT } = await import(pathToFileURL(modulePath));

assert.equal(
  classifyPaymentPoll({ paymentStatus: 'paid', sessionStatus: 'complete', attempts: 0 }),
  'success',
);

assert.equal(
  classifyPaymentPoll({ paymentStatus: 'unpaid', sessionStatus: 'expired', attempts: 0 }),
  'failed',
);

assert.equal(
  classifyPaymentPoll({ paymentStatus: 'unpaid', sessionStatus: 'failed', attempts: 2 }),
  'failed',
);

// Delayed methods land here: checkout is done, the bank has not captured yet.
assert.equal(
  classifyPaymentPoll({ paymentStatus: 'unpaid', sessionStatus: 'complete', attempts: 0 }),
  'poll',
);

assert.equal(
  classifyPaymentPoll({ paymentStatus: 'unpaid', sessionStatus: 'open', attempts: 3 }),
  'poll',
);

assert.equal(
  classifyPaymentPoll({
    paymentStatus: 'unpaid',
    sessionStatus: 'complete',
    attempts: PAYMENT_POLL_LIMIT - 1,
  }),
  'processing',
);

// A status endpoint that is down is not proof the charge failed.
assert.equal(
  classifyPaymentPoll({ attempts: PAYMENT_POLL_LIMIT - 1, requestFailed: true }),
  'processing',
);

assert.equal(
  classifyPaymentPoll({ attempts: 0, requestFailed: true }),
  'poll',
);

console.log('payment status classifier: ok');
