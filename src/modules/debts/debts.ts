/**
 * Debts & reimbursements (REC-015, decision D08): separate module, manual
 * conciliation. Spec rules: a loan received is not income, a loan granted
 * is not consumption, a reimbursement is not income — so settling a debt
 * never creates an income/expense transaction and never changes a balance
 * silently; it only records the settlement, optionally linked to an
 * existing transaction of the same household for manual conciliation.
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
