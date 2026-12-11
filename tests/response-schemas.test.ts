import { test } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import {
  createDebtSchema,
  debtListResponseSchema,
  debtResponseSchema,
} from '../src/modules/debts/debts.schema.js';
import { budgetDataResponseSchema } from '../src/modules/budgets/budgets.schema.js';

// Regression: a Fastify response schema of { type: 'object' } without
// additionalProperties strips every field during serialization. Debts came
// back as {} (shown as "A pagar", R$ 0,00, no counterparty) and the budget
// summary came back empty (spending always zero on /app/budgets).
test('debt responses keep kind, counterparty and amounts', async () => {
  const app = Fastify();
  const receivable = {
    id: 'fictional-1', kind: 'RECEIVABLE', counterparty: 'Colega ficticio',
    description: 'Reembolso ficticio', amount: 300, settledAmount: 0,
    remainingAmount: 300, status: 'OPEN', dueDate: null,
  };
  const payable = { ...receivable, id: 'fictional-2', kind: 'PAYABLE', amount: 120, remainingAmount: 120 };
  app.post('/debts', { schema: { response: debtResponseSchema } },
    async () => ({ success: true, data: receivable }));
  app.get('/debts', { schema: { response: debtListResponseSchema } },
    async () => ({ success: true, data: [receivable, payable] }));

  const created = (await app.inject({ method: 'POST', url: '/debts' })).json();
  assert.equal(created.data.kind, 'RECEIVABLE');
  assert.equal(created.data.counterparty, 'Colega ficticio');
  assert.equal(created.data.amount, 300);

  const listed = (await app.inject({ url: '/debts' })).json();
  assert.deepEqual(listed.data.map((d: { kind: string }) => d.kind), ['RECEIVABLE', 'PAYABLE']);
  assert.equal(listed.data[0].remainingAmount, 300);
  assert.equal(listed.data[1].remainingAmount, 120);
  await app.close();
});

test('budget summary response keeps spending per budget', async () => {
  const app = Fastify();
  app.get('/budgets/summary', { schema: { response: budgetDataResponseSchema } },
    async () => ({
      success: true,
      data: {
        budgets: [{ budgetId: 'fictional-1', categoryName: 'FOOD', monthlyLimit: 500, spending: 180.5, remaining: 319.5, percentage: 36.1, isOverBudget: false }],
        totalLimit: 500,
        totalSpending: 180.5,
      },
    }));
  const summary = (await app.inject({ url: '/budgets/summary' })).json();
  assert.equal(summary.data.budgets[0].spending, 180.5);
  assert.equal(summary.data.totalSpending, 180.5);
  await app.close();
});

test('debt creation rejects zero amount and empty counterparty', () => {
  assert.equal(createDebtSchema.safeParse({ kind: 'RECEIVABLE', counterparty: 'X', amount: 0 }).success, false);
  assert.equal(createDebtSchema.safeParse({ kind: 'RECEIVABLE', counterparty: '  ', amount: 10 }).success, false);
  assert.equal(createDebtSchema.safeParse({ kind: 'RECEIVABLE', counterparty: 'X', amount: 10 }).success, true);
});
