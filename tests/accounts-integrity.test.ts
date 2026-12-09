import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyBalanceAdjustment, canChangeAccountType } from '../src/modules/accounts/adjustment.js';

test('balance adjustment is typed and amount is always positive', () => {
  assert.deepEqual(classifyBalanceAdjustment('CHECKING', 50),
    { type: 'INCOME', categoryName: 'OTHER_INCOME', amount: 50 });
  assert.deepEqual(classifyBalanceAdjustment('CHECKING', -50),
    { type: 'EXPENSE', categoryName: 'OTHER_EXPENSES', amount: 50 });
  // Credit-card balance is debt: increase is expense, decrease is income.
  assert.deepEqual(classifyBalanceAdjustment('CREDIT', 50),
    { type: 'EXPENSE', categoryName: 'OTHER_EXPENSES', amount: 50 });
  assert.deepEqual(classifyBalanceAdjustment('CREDIT', -50),
    { type: 'INCOME', categoryName: 'OTHER_INCOME', amount: 50 });
});

test('account type cannot change once it has history or balance', () => {
  assert.equal(canChangeAccountType({ transactionCount: 0, totalBalance: 0, allocatedBalance: 0 }), true);
  assert.equal(canChangeAccountType({ transactionCount: 1, totalBalance: 0, allocatedBalance: 0 }), false);
  assert.equal(canChangeAccountType({ transactionCount: 0, totalBalance: 10, allocatedBalance: 0 }), false);
  assert.equal(canChangeAccountType({ transactionCount: 0, totalBalance: 0, allocatedBalance: 5 }), false);
});
