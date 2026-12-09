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
