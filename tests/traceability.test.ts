import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBalanceAdjustment, isCashMovementMarker } from '../src/modules/transactions/invoice-payment.js';

// Rastreabilidade: ajuste de saldo e pagamento de fatura movem caixa e
// aparecem em linha propria, nunca como receita ou despesa.
test('cash movement markers are recognized', () => {
  assert.equal(isBalanceAdjustment({ attachmentUrl: 'balance_adjust:abc' }), true);
  assert.equal(isCashMovementMarker({ attachmentUrl: 'balance_adjust:abc' }), true);
  assert.equal(isCashMovementMarker({ attachmentUrl: 'invoice_pay:abc:2026-11' }), true);
  assert.equal(isCashMovementMarker({ attachmentUrl: 'https://example.com/r.pdf' }), false);
  assert.equal(isCashMovementMarker({ attachmentUrl: null }), false);
});

// Integration against the disposable PostgreSQL in CI (REC-006 service).
const hasDb = Boolean(process.env.DATABASE_URL);
test('traceability: settlement and adjustment close the cash and export readable', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { createDebt, settleDebt } = await import('../src/modules/debts/debts.service.js');
  const { adjustBalance } = await import('../src/modules/accounts/accounts.service.js');
  const { getDashboardOverview } = await import('../src/modules/dashboard/dashboard.service.js');
  const { exportUserData } = await import('../src/modules/users/users.service.js');

  const household = await prisma.household.create({ data: { name: 'traceability test' } });
  const user = await prisma.user.create({
    data: { email: `trace-${household.id}@example.test`, firebaseUid: `trace-${household.id}`, displayName: 'Trace' },
  });
  try {
    await prisma.householdMember.create({
      data: { householdId: household.id, userId: user.id, role: 'OWNER' },
    });
    const checking = await prisma.account.create({
      data: { householdId: household.id, name: 'Conta ficticia', type: 'CHECKING', balance: 1000, totalBalance: 1000, availableBalance: 1000, allocatedBalance: 0 },
    });
    const debt = await createDebt({
      householdId: household.id, kind: 'RECEIVABLE', counterparty: 'Pessoa ficticia', amount: 250,
    } as never);
    await settleDebt(debt.id, household.id, { amount: 250, accountId: checking.id } as never);
    await adjustBalance(checking.id, household.id, { newBalance: 1300, reason: 'Ajuste ficticio' } as never);

    const account = await prisma.account.findUniqueOrThrow({ where: { id: checking.id } });
    assert.equal(account.totalBalance.toNumber(), 1300, '1000 + 250 reembolso + 50 ajuste');

    const month = new Date().toISOString().slice(0, 7);
    const overview = await getDashboardOverview({ householdId: household.id, month } as never);
    assert.equal(overview.summary.totalIncome, 250, 'reembolso conta como renda, ajuste nao');
    assert.equal(overview.summary.totalExpense, 0);

    const exported = await exportUserData(user.id);
    const kinds = exported.transactions.map((t) => t.movementKind).sort();
    assert.deepEqual(kinds, ['BALANCE_ADJUSTMENT', 'REIMBURSEMENT_SETTLEMENT']);
    for (const t of exported.transactions) {
      assert.ok(!String(t.attachmentUrl ?? '').includes('debt_settle'));
      assert.ok(!String(t.attachmentUrl ?? '').includes('balance_adjust'));
      assert.equal(t.accountName, 'Conta ficticia');
    }
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
