import { BadRequestError } from '../../shared/errors/app-error.js';

/**
 * Invoice payment guard (REC-010): a payment may be partial but never
 * exceeds what remains of the invoice, so paying an already-settled
 * invoice (double pay) is rejected instead of silently overpaying.
 */
export function assertInvoicePaymentAmount(amountToPay: number, invoiceRemaining: number): void {
  if (amountToPay > invoiceRemaining + 0.005) {
    throw new BadRequestError('Payment amount exceeds the remaining invoice total');
  }
}

/**
 * Invoice payment marker (competência, grill-me 2026-12-09): card purchases
 * count as expense on the purchase date, so paying the invoice is a transfer
 * between bank account and card and never counts as income/expense in
 * reports, budgets or stats. Legacy payments are EXPENSE rows carrying this
 * marker; new payments are TRANSFER rows also carrying it. Either way the
 * marker excludes the row from report aggregates.
 */
export function isInvoicePayment(t: { attachmentUrl?: string | null }): boolean {
  return t.attachmentUrl?.startsWith('invoice_pay:') ?? false;
}
