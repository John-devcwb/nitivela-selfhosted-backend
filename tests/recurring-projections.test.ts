import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildProjections, parseProjectionRange } from '../src/modules/recurring-transactions/projections.js';

const rule = {
  id: '11111111-1111-4111-8111-111111111111',
  accountId: '22222222-2222-4222-8222-222222222222',
  account: { id: '22222222-2222-4222-8222-222222222222', name: 'Conta', type: 'CHECKING' },
  categoryName: 'HOUSING',
  amount: -1500,
  description: 'Aluguel',
  frequency: 'MONTHLY' as const,
  nextRunAt: new Date('2026-01-10T00:00:00Z'),
  endDate: new Date('2026-03-10T00:00:00Z'),
  isActive: true,
};

test('projections match the frontend contract, inclusive range and endDate', () => {
  const { from, to } = parseProjectionRange('2026-01-01', '2026-12-31');
  const items = buildProjections([rule], from, to);
  assert.deepEqual(items.map((p) => p.date), ['2026-01-10', '2026-02-10', '2026-03-10']);
  assert.deepEqual(items[0], {
    id: `${rule.id}:2026-01-10`,
    projected: true,
    isNext: true,
    recurringTransactionId: rule.id,
    date: '2026-01-10',
    type: 'EXPENSE',
    amount: 1500,
    categoryName: 'HOUSING',
    description: 'Aluguel',
    accountId: rule.accountId,
    account: rule.account,
    frequency: 'MONTHLY',
  });
  assert.equal(items[1].isNext, false);
});

test('projections step from nextRunAt into a later window and skip inactive rules', () => {
  const { from, to } = parseProjectionRange('2026-02-01', '2026-02-28');
  assert.deepEqual(buildProjections([rule], from, to).map((p) => p.date), ['2026-02-10']);
  assert.deepEqual(buildProjections([{ ...rule, isActive: false }], from, to), []);
});

test('income and custom categories resolve type; invalid ranges are rejected', () => {
  const { from, to } = parseProjectionRange('2026-01-01', '2026-01-31');
  const income = { ...rule, categoryName: 'SALARY', endDate: null };
  assert.equal(buildProjections([income], from, to)[0].type, 'INCOME');
  const custom = { ...rule, categoryName: 'CUSTOM:abc', endDate: null };
  assert.equal(buildProjections([custom], from, to, new Map([['abc', 'INCOME']]))[0].type, 'INCOME');
  assert.throws(() => parseProjectionRange('2026-02-30', '2026-03-01'));
  assert.throws(() => parseProjectionRange('2026-03-02', '2026-03-01'));
  assert.throws(() => parseProjectionRange('2026-01-01', '2027-02-06'));
});
