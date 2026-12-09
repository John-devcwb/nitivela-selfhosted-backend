import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isInvoicePayment } from '../src/modules/transactions/invoice-payment.js';

// Competência (grill-me 2026-12-09): card purchase is expense on purchase
// date; invoice payment is a transfer, never expense. Legacy payments are
// EXPENSE rows carrying the invoice_pay: marker and must stay excluded.
test('invoice payment marker is recognized regardless of transaction type', () => {
  assert.equal(isInvoicePayment({ attachmentUrl: 'invoice_pay:abc:2026-11' }), true);
  assert.equal(isInvoicePayment({ attachmentUrl: 'https://example.com/r.pdf' }), false);
  assert.equal(isInvoicePayment({ attachmentUrl: null }), false);
  assert.equal(isInvoicePayment({}), false);
});

// Integration against the disposable PostgreSQL in CI (REC-006 service).
const hasDb = Boolean(process.env.DATABASE_URL);
test('competência: December card purchase counts in December, January payment is transfer only', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { getDashboardOverview } = await import('../src/modules/dashboard/dashboard.service.js');
  const { getTransactionSummary, payCreditCardInvoice } =
    await import('../src/modules/transactions/transactions.service.js');
  const household = await prisma.household.create({ data: { name: 'competencia test' } });
  try {
    const checking = await prisma.account.create({
      data: { householdId: household.id, name: 'Conta', type: 'CHECKING', balance: 5000, totalBalance: 5000, availableBalance: 5000, allocatedBalance: 0 },
    });
    const card = await prisma.account.create({
      data: { householdId: household.id, name: 'Cartão', type: 'CREDIT', balance: 1500, totalBalance: 1500, availableBalance: 1500, allocatedBalance: 0, creditLimit: 10000, totalLimit: 10000, availableLimit: 8500 },
    });
    // Purchase 2026-12-10 R$2000 on card + refund (estorno) 2026-12-20 R$500.
    await prisma.transaction.createMany({
      data: [
        { householdId: household.id, type: 'EXPENSE', accountId: card.id, categoryName: 'FOOD', amount: 2000, date: new Date(2026, 11, 10), paid: true },
        { householdId: household.id, type: 'INCOME', accountId: card.id, categoryName: 'FOOD', amount: 500, date: new Date(2026, 11, 20), paid: true },
      ],
    });
    await prisma.budget.create({
      data: { householdId: household.id, categoryName: 'FOOD', monthlyLimit: 3000, month: new Date(2026, 11, 1), type: 'EXPENSE' },
    });

    const dec = await getDashboardOverview({ householdId: household.id, month: '2026-12' } as any);
    assert.equal(dec.summary.totalExpense, 2000, 'purchase counts in December');
    assert.equal(dec.summary.totalIncome, 500, 'refund offsets net');
    const food = dec.budgetVsRealized.find((b: any) => b.category === 'FOOD');
    assert.equal(food?.spent, 1500, 'budget spent is net of refund');
    assert.equal(dec.heatmap.total, 1500, 'heatmap nets refund on its date');

    const decSummary = await getTransactionSummary({ householdId: household.id, month: '2026-12' } as any);
    assert.equal(decSummary.expenses, 2000);

    // Partial payment of the December invoice: transfer, source balance drops
    // only now (caixa), card debt drops, no new expense anywhere.
    const pay = await payCreditCardInvoice({
      householdId: household.id, accountId: card.id, sourceAccountId: checking.id, amount: 1000, month: '2026-12',
    } as any);
    assert.equal(pay.paymentTransaction.type, 'TRANSFER');
    assert.equal(pay.paymentTransaction.fromAccountId, checking.id);
    assert.equal(pay.paymentTransaction.toAccountId, card.id);
    assert.equal(pay.sourceAccount.availableBalance.toNumber(), 4000);
    assert.equal(pay.sourceAccount.totalBalance.toNumber(), 4000);
    assert.equal(pay.creditCardAccount.balance.toNumber(), 500);

    const payMonth = pay.paymentTransaction.date.toISOString().slice(0, 7);
    const paySummary = await getTransactionSummary({ householdId: household.id, month: payMonth } as any);
    const expectedExpense = payMonth === '2026-12' ? 2000 : 0;
    assert.equal(paySummary.expenses, expectedExpense, 'payment never counts as expense');
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.$disconnect();
  }
});
