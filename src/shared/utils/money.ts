import { z } from 'zod';

/**
 * Money validation (REC-008). Amounts are stored as Decimal(15,2); the API
 * must reject anything that cannot be represented exactly at cent precision
 * instead of letting the database round silently or overflow into a 500.
 * Sign convention: transaction amount is always positive; direction comes
 * from the transaction type/category, never from a negative amount.
 */
export const MAX_MONEY = 9_999_999_999_999.99; // Decimal(15,2) ceiling

const isCentPrecise = (val: number) =>
  Math.abs(Math.round(val * 100) - val * 100) < 1e-6;

const money = (opts: { positive?: boolean; allowZero?: boolean }) =>
  z.coerce
    .number()
    .finite('Amount must be finite')
    .refine((val) => Math.abs(val) <= MAX_MONEY, 'Amount exceeds supported range')
    .refine(isCentPrecise, 'Amount must have at most 2 decimal places')
    .refine(
      (val) => (opts.positive ? val > 0 : opts.allowZero ? true : val !== 0),
      opts.positive ? 'Amount must be positive' : 'Amount cannot be zero',
    );

/** Positive amount: transactions, transfers, allocations, limits, goals. */
export const moneyAmountSchema = money({ positive: true });

/** Signed amount: account balances (credit-card debt / overdraft can be < 0). */
export const signedMoneySchema = money({ allowZero: true });

/** Non-negative amount: accumulated goal progress. */
export const nonNegativeMoneySchema = signedMoneySchema.refine(
  (val) => val >= 0,
  'Amount cannot be negative',
);
