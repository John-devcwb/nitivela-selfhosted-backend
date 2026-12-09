import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moneyAmountSchema, signedMoneySchema, MAX_MONEY } from '../src/shared/utils/money.js';
import { createTransactionSchema } from '../src/modules/transactions/transactions.schema.js';

const base = {
  accountId: '11111111-1111-4111-8111-111111111111',
  categoryName: 'FOOD',
  date: '2026-12-09',
};

test('money amount must be positive, finite, 2dp and within Decimal(15,2)', () => {
  for (const ok of [0.01, 500, 1234.56, MAX_MONEY]) {
    assert.equal(moneyAmountSchema.safeParse(ok).success, true, String(ok));
  }
  for (const bad of [0, -10, 10.999, Number.NaN, Number.POSITIVE_INFINITY, MAX_MONEY + 1, 'abc']) {
    assert.equal(moneyAmountSchema.safeParse(bad).success, false, String(bad));
  }
});

test('signed money allows negative balances but not zero-precision abuse', () => {
  assert.equal(signedMoneySchema.safeParse(-250.5).success, true);
  assert.equal(signedMoneySchema.safeParse(0).success, true);
  assert.equal(signedMoneySchema.safeParse(1.001).success, false);
  assert.equal(signedMoneySchema.safeParse(Number.POSITIVE_INFINITY).success, false);
});

test('transaction amount cannot be negative (sign comes from type)', () => {
  assert.equal(createTransactionSchema.safeParse({ ...base, amount: 100 }).success, true);
  assert.equal(createTransactionSchema.safeParse({ ...base, amount: -100 }).success, false);
  assert.equal(createTransactionSchema.safeParse({ ...base, amount: 100.999 }).success, false);
});

// Integration against the disposable PostgreSQL in CI (REC-006 service).
// Skipped locally where DATABASE_URL / generated Prisma client are absent.
const hasDb = Boolean(process.env.DATABASE_URL);
test('transfer preserves patrimony and balance invariant; concurrent updates do not lose money', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { applyTransfer, updateBalanceForNormalTransaction } =
    await import('../src/shared/services/balance.service.js');
  const household = await prisma.household.create({ data: { name: 'REC-008 test' } });
  try {
    const mk = (name: string, balance: number) => prisma.account.create({
      data: {
        householdId: household.id, name, type: 'CHECKING',
        balance, totalBalance: balance, availableBalance: balance, allocatedBalance: 0,
      },
    });
    const a = await mk('A', 1000);
    const b = await mk('B', 0);

    // Spec acceptance: R$500 own transfer preserves patrimony.
    await prisma.$transaction((tx) => applyTransfer(tx, a.id, b.id, 500));
    const [a2, b2] = await Promise.all([
      prisma.account.findUniqueOrThrow({ where: { id: a.id } }),
      prisma.account.findUniqueOrThrow({ where: { id: b.id } }),
    ]);
    assert.equal(a2.availableBalance.toNumber(), 500);
    assert.equal(b2.availableBalance.toNumber(), 500);
    assert.equal(a2.totalBalance.toNumber() + b2.totalBalance.toNumber(), 1000);
    for (const acc of [a2, b2]) {
      assert.equal(
        acc.totalBalance.toNumber(),
        acc.availableBalance.toNumber() + acc.allocatedBalance.toNumber(),
      );
    }

    // 20 concurrent +10 credits must all land (no lost update).
    await Promise.all(Array.from({ length: 20 }, () =>
      prisma.$transaction((tx) => updateBalanceForNormalTransaction(tx, b.id, 10))));
    const b3 = await prisma.account.findUniqueOrThrow({ where: { id: b.id } });
    assert.equal(b3.availableBalance.toNumber(), 700);
    assert.equal(b3.totalBalance.toNumber(), 700);
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.$disconnect();
  }
});
