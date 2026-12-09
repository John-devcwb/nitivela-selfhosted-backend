import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCategoryStats, resolveCategoryStatsTarget } from '../src/modules/categories/stats.js';
import { NotFoundError } from '../src/shared/errors/app-error.js';

const mine = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const customId = '33333333-3333-4333-8333-333333333333';

test('category stats shape matches frontend contract', () => {
  assert.deepEqual(
    buildCategoryStats({ count: 2, total: -300, average: -150, lastUsed: new Date('2026-01-02T00:00:00Z') }),
    { transactionCount: 2, totalAmount: -300, averageAmount: -150, lastUsed: '2026-01-02T00:00:00.000Z' },
  );
  assert.deepEqual(buildCategoryStats({ count: 0, total: null, average: null, lastUsed: null }), {
    transactionCount: 0,
    totalAmount: 0,
    averageAmount: 0,
  });
});

test('category stats target is scoped to a household the user belongs to', () => {
  assert.deepEqual(
    resolveCategoryStatsTarget({ id: 'FOOD', personalHouseholdId: mine, memberHouseholdIds: [mine] }),
    { householdId: mine, categoryName: 'FOOD' },
  );
  assert.deepEqual(
    resolveCategoryStatsTarget({
      id: customId,
      customCategoryHouseholdId: mine,
      memberHouseholdIds: [mine],
    }),
    { householdId: mine, categoryName: `CUSTOM:${customId}` },
  );
});

test('cross-household and unknown categories are indistinguishable (no IDOR leak)', () => {
  for (const input of [
    { id: customId, customCategoryHouseholdId: other, memberHouseholdIds: [mine] },
    { id: customId, customCategoryHouseholdId: null, memberHouseholdIds: [mine] },
    { id: 'FOOD', requestedHouseholdId: other, memberHouseholdIds: [mine] },
    { id: '../../etc/passwd', memberHouseholdIds: [mine] },
    { id: 'NOT_A_CATEGORY', memberHouseholdIds: [mine] },
  ]) {
    assert.throws(() => resolveCategoryStatsTarget(input), NotFoundError);
  }
});
