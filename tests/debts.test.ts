import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remainingAmount, statusAfterSettlement, settlementBalanceChange } from '../src/modules/debts/debts.js';

test('REC-015 remaining and status transitions', () => {
  assert.equal(remainingAmount(300, 0), 300);
  assert.equal(remainingAmount(300, 120.5), 179.5);
  assert.equal(statusAfterSettlement(300, 0), 'OPEN');
  assert.equal(statusAfterSettlement(300, 100), 'PARTIALLY_SETTLED');
  assert.equal(statusAfterSettlement(300, 300), 'SETTLED');
});

test('settlement cash effect: receivable in, payable out, no account no move', () => {
  assert.equal(settlementBalanceChange('RECEIVABLE', 300, true), 300);
  assert.equal(settlementBalanceChange('PAYABLE', 300, true), -300);
  assert.equal(settlementBalanceChange('RECEIVABLE', 300, false), 0);
  assert.equal(settlementBalanceChange('PAYABLE', 300, false), 0);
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

    // Settling without an account created no transaction and moved no balance.
    assert.equal(await prisma.transaction.count({ where: { householdId: household.id } }), 0);

    const account = await prisma.account.create({
      data: { householdId: household.id, name: 'Conta ficticia', type: 'CHECKING', balance: 1000, totalBalance: 1000, availableBalance: 1000 },
    });
    const receivable = await debts.createDebt({
      householdId: household.id, kind: 'RECEIVABLE', counterparty: 'Colega ficticio', amount: 300,
    });
    const settledIn = await debts.settleDebt(receivable.id, household.id, { amount: 300, accountId: account.id });
    assert.equal(settledIn.status, 'SETTLED');
    let after = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(after.availableBalance.toNumber(), 1300);
    // Cash movement is a transfer, never income.
    const cashIn = await prisma.transaction.findMany({ where: { householdId: household.id } });
    assert.equal(cashIn.length, 1);
    assert.equal(cashIn[0].type, 'TRANSFER');

    const payable = await debts.createDebt({
      householdId: household.id, kind: 'PAYABLE', counterparty: 'Colega ficticio', amount: 120,
    });
    await debts.settleDebt(payable.id, household.id, { amount: 120, accountId: account.id });
    after = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(after.availableBalance.toNumber(), 1180);
    const types = (await prisma.transaction.findMany({ where: { householdId: household.id } })).map((t) => t.type);
    assert.deepEqual(types, ['TRANSFER', 'TRANSFER']);

    // Settlement recorded without an account can receive its cash later,
    // exactly once: linking again must not move the balance twice.
    const late = await debts.createDebt({
      householdId: household.id, kind: 'RECEIVABLE', counterparty: 'Colega ficticio', amount: 90,
    });
    await debts.settleDebt(late.id, household.id, { amount: 90 });
    after = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(after.availableBalance.toNumber(), 1180);
    const lateWithSettlements = await debts.getDebt(late.id, household.id);
    const settlementId = lateWithSettlements.settlements[0].id;
    await assert.rejects(
      () => debts.linkSettlementCash(late.id, settlementId, other.id, { accountId: account.id }),
      /not found/i,
    );
    const linked = await debts.linkSettlementCash(late.id, settlementId, household.id, { accountId: account.id });
    assert.equal(linked.cashBalanceChange, 90);
    after = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(after.availableBalance.toNumber(), 1270);
    await assert.rejects(
      () => debts.linkSettlementCash(late.id, settlementId, household.id, { accountId: account.id }),
      /already|linked/i,
    );
    after = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(after.availableBalance.toNumber(), 1270);
    const cashRows = await prisma.transaction.findMany({
      where: { householdId: household.id, attachmentUrl: { startsWith: 'debt_settle:' } },
    });
    assert.equal(cashRows.length, 3);
    assert.ok(cashRows.every((t) => t.type === 'TRANSFER'));
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.household.delete({ where: { id: other.id } });
    await prisma.$disconnect();
  }
});
