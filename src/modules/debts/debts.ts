/**
 * Debts & reimbursements (REC-015, decision D08): separate module, manual
 * conciliation. Spec rules: a loan received is not income, a loan granted
 * is not consumption, a reimbursement is not income. Settling with an
 * account chosen records a TRANSFER cash movement on that account, so the
 * balance and cash flow move without becoming income or expense. Without
 * an account it only records the settlement.
 * Pure helpers: no I/O.
 */
export type DebtStatusValue = 'OPEN' | 'PARTIALLY_SETTLED' | 'SETTLED' | 'CANCELLED';

const cents = (value: number) => Math.round(value * 100);

export function remainingAmount(amount: number, settledAmount: number): number {
  return (cents(amount) - cents(settledAmount)) / 100;
}

export function statusAfterSettlement(amount: number, settledAmount: number): DebtStatusValue {
  if (cents(settledAmount) <= 0) return 'OPEN';
  if (cents(settledAmount) >= cents(amount)) return 'SETTLED';
  return 'PARTIALLY_SETTLED';
}

/** Cash effect of a settlement on the chosen account (D08: never income/expense). */
export function settlementBalanceChange(
  kind: 'RECEIVABLE' | 'PAYABLE',
  amount: number,
  hasAccount: boolean,
): number {
  if (!hasAccount) return 0;
  return kind === 'RECEIVABLE' ? amount : -amount;
}

/** Marker on the TRANSFER row a settlement creates. */
export function isDebtSettlementCash(t: { attachmentUrl?: string | null }): boolean {
  return t.attachmentUrl?.startsWith('debt_settle:') ?? false;
}
