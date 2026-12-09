import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTransactionSchema,
  batchCreateTransactionsSchema,
} from '../src/modules/transactions/transactions.schema.js';
import { assertInvoicePaymentAmount } from '../src/modules/transactions/invoice-payment.js';

const base = {
  accountId: '11111111-1111-4111-8111-111111111111',
  categoryName: 'FOOD',
  amount: 100,
  date: '2026-12-09',
};

test('client cannot forge the reserved invoice_pay attachment identifier', () => {
  assert.equal(createTransactionSchema.safeParse({ ...base, attachmentUrl: 'https://example.com/r.pdf' }).success, true);
  assert.equal(createTransactionSchema.safeParse({
    ...base, attachmentUrl: 'invoice_pay:11111111-1111-4111-8111-111111111111:2026-11',
  }).success, false);
});

test('installment number cannot exceed total installments', () => {
  assert.equal(createTransactionSchema.safeParse({
    ...base, installmentId: 'x', installmentNumber: 3, totalInstallments: 12,
  }).success, true);
  assert.equal(createTransactionSchema.safeParse({
    ...base, installmentId: 'x', installmentNumber: 13, totalInstallments: 12,
  }).success, false);
  assert.equal(createTransactionSchema.safeParse({
    ...base, installmentNumber: 3,
  }).success, false);
});

test('batch cannot contain duplicate installment numbers for one purchase', () => {
  const row = (n: number) => ({ ...base, installmentId: 'buy-1', installmentNumber: n, totalInstallments: 12 });
  assert.equal(batchCreateTransactionsSchema.safeParse({ transactions: [row(1), row(2)] }).success, true);
  assert.equal(batchCreateTransactionsSchema.safeParse({ transactions: [row(1), row(1)] }).success, false);
});

test('invoice payment cannot exceed the remaining invoice total (no double pay)', () => {
  assert.doesNotThrow(() => assertInvoicePaymentAmount(1000, 1000));
  assert.doesNotThrow(() => assertInvoicePaymentAmount(400, 1000)); // partial
  assert.throws(() => assertInvoicePaymentAmount(1000.01, 1000));
  assert.throws(() => assertInvoicePaymentAmount(500, 0)); // already paid
});
