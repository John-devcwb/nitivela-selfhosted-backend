import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dashboardPeriod } from '../src/modules/dashboard/dashboard-period.js';
import { dashboardOverviewQuerySchema } from '../src/modules/dashboard/dashboard.schema.js';

test('periodo anual cobre janeiro a dezembro, nao so janeiro', () => {
  const p = dashboardPeriod('2026-01', 12);
  assert.equal(p.start.toISOString().slice(0, 10), '2026-01-01');
  assert.equal(p.end.toISOString().slice(0, 10), '2026-12-31');
  assert.equal(p.previousStart.toISOString().slice(0, 10), '2025-01-01');
  assert.equal(p.previousEnd.toISOString().slice(0, 10), '2025-12-31');
  assert.equal(p.endMonth, '2026-12');
});

test('periodo trimestral e mensal', () => {
  const q = dashboardPeriod('2026-04', 3);
  assert.equal(q.end.toISOString().slice(0, 10), '2026-06-30');
  assert.equal(q.previousStart.toISOString().slice(0, 10), '2026-01-01');
  const m = dashboardPeriod('2026-12', 1);
  assert.equal(m.end.toISOString().slice(0, 10), '2026-12-31');
  assert.equal(m.previousStart.toISOString().slice(0, 10), '2026-11-01');
});

test('query aceita months e rejeita fora de 1 a 12', () => {
  const id = '00000000-0000-4000-8000-000000000000';
  assert.equal(dashboardOverviewQuerySchema.parse({ householdId: id, month: '2026-01', months: '12' }).months, 12);
  assert.equal(dashboardOverviewQuerySchema.parse({ householdId: id, month: '2026-01' }).months, 1);
  assert.throws(() => dashboardOverviewQuerySchema.parse({ householdId: id, month: '2026-01', months: '13' }));
});

// Integration (CI PostgreSQL): annual overview sums every month of the year.
const hasDb = Boolean(process.env.DATABASE_URL);
test('overview anual soma meses diferentes do ano', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { getDashboardOverview } = await import('../src/modules/dashboard/dashboard.service.js');
  const household = await prisma.household.create({ data: { name: 'Dashboard period test' } });
  try {
    for (const [date, amount] of [['2026-01-10', 100], ['2026-06-10', 200], ['2026-12-10', 400], ['2025-12-10', 800]] as const) {
      await prisma.transaction.create({
        data: {
          householdId: household.id, type: 'EXPENSE', categoryName: 'OTHER_EXPENSES',
          amount, description: 'Ficticia', date: new Date(`${date}T00:00:00.000Z`),
        },
      });
    }
    const year = await getDashboardOverview({ householdId: household.id, month: '2026-01', months: 12 });
    assert.equal(year.summary.totalExpense, 700);
    assert.equal(year.monthlyComparison.length, 12);
    assert.equal(year.previousSummary.totalExpense, 800);
    const jan = await getDashboardOverview({ householdId: household.id, month: '2026-01', months: 1 });
    assert.equal(jan.summary.totalExpense, 100);
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.$disconnect();
  }
});
