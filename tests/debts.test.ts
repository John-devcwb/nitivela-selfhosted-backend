import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remainingAmount, statusAfterSettlement } from '../src/modules/debts/debts.js';

test('REC-015 remaining and status transitions', () => {
  assert.equal(remainingAmount(300, 0), 300);
  assert.equal(remainingAmount(300, 120.5), 179.5);
  assert.equal(statusAfterSettlement(300, 0), 'OPEN');
  assert.equal(statusAfterSettlement(300, 100), 'PARTIALLY_SETTLED');
  assert.equal(statusAfterSettlement(300, 300), 'SETTLED');
});

// Integration against the disposable PostgreSQL in CI. Spec rules: a
// reimbursement of R$300 is not income; settling never creates a
// transaction, it only reconciles manually against an existing one.
const hasDb = Boolean(process.env.DATABASE_URL);
test('REC-015 reimbursement settles without becoming income', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const debts = await import('../src/modules/debts/debts.service.js');
  const household = await prisma.household.create({ data: { name: 'REC-015 test' } });
  const other = await prisma.household.create({ data: { name: 'REC-015 other' } });
  try {
    const debt = await debts.createDebt({
      householdId: household.id, kind: 'RECEIVABLE',
      counterparty: 'Colega ficticio', amount: 300,
      description: 'Reembolso ficticio',
    });
    assert.equal(debt.status, 'OPEN');
    assert.equal(debt.remainingAmount, 300);

    // Cross-household access is indistinguishable from not found.
    await assert.rejects(() => debts.getDebt(debt.id, other.id), /not found/i);

    const partial = await debts.settleDebt(debt.id, household.id, { amount: 100 });
    assert.equal(partial.status, 'PARTIALLY_SETTLED');
    assert.equal(partial.remainingAmount, 200);

    // Over-settlement is rejected (no silent balance change).
    await assert.rejects(
      () => debts.settleDebt(debt.id, household.id, { amount: 200.01 }),
      /exceeds|remaining/i,
    );

    const done = await debts.settleDebt(debt.id, household.id, { amount: 200 });
    assert.equal(done.status, 'SETTLED');
    assert.equal(done.remainingAmount, 0);

    // Settling created no income/expense transaction.
    assert.equal(await prisma.transaction.count({ where: { householdId: household.id } }), 0);
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.household.delete({ where: { id: other.id } });
    await prisma.$disconnect();
  }
});
