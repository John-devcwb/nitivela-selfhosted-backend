import { AccountType, CategoryName, TransactionType } from '../../shared/enums/index.js';

/**
 * Balance-adjustment classification (REC-009). The adjustment transaction
 * must carry an explicit type and a positive amount (sign comes from type).
 * For credit cards the balance is debt, so the direction inverts.
 */
export function classifyBalanceAdjustment(accountType: string, difference: number) {
  const isDebtIncrease = accountType === AccountType.CREDIT ? difference > 0 : difference < 0;
  return isDebtIncrease
    ? { type: TransactionType.EXPENSE, categoryName: CategoryName.OTHER_EXPENSES, amount: Math.abs(difference) }
    : { type: TransactionType.INCOME, categoryName: CategoryName.OTHER_INCOME, amount: Math.abs(difference) };
}

/**
 * Changing an account's type reinterprets every balance/transaction sign
 * (bank asset vs credit-card debt). Only allow it on a pristine account.
 */
export function canChangeAccountType(input: {
  transactionCount: number;
  totalBalance: number;
  allocatedBalance: number;
}): boolean {
  return input.transactionCount === 0 && input.totalBalance === 0 && input.allocatedBalance === 0;
}
