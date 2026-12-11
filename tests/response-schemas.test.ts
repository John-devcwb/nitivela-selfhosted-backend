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

// Same defect audited in households, recurring, categories, goals and
// feedback: data { type: 'object' } without properties stripped every
// field, and additionalProperties: true let any future sensitive field
// through. Explicit schemas keep screen fields and drop the rest.
import {
  householdResponseSchema,
  householdMemberResponseSchema,
  householdInviteResponseSchema,
  joinCodeResponseSchema,
  joinCodePreviewResponseSchema,
} from '../src/modules/households/households.schema.js';
import {
  recurringResponseSchema,
  recurringExecuteResponseSchema,
} from '../src/modules/recurring-transactions/recurring-transactions.schema.js';
import {
  categoryResponseSchema,
  categorySuggestResponseSchema,
} from '../src/modules/categories/categories.schema.js';
import { savingsGoalResponseSchema } from '../src/modules/savings-goals/savings-goals.schema.js';
import { feedbackResponseSchema } from '../src/modules/feedback/feedback.schema.js';

test('audited responses keep screen fields and drop sensitive extras', async () => {
  const app = Fastify();
  const secret = { localPasswordHash: 'fictional-hash', codeHash: 'fictional-hash', firebaseUid: 'fictional-uid' };
  app.post('/households', { schema: { response: householdResponseSchema } },
    async () => ({ success: true, data: { id: 'h1', name: 'Casa ficticia', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', _count: { members: 1, accounts: 2, transactions: 3 }, ...secret } }));
  app.patch('/members', { schema: { response: householdMemberResponseSchema } },
    async () => ({ success: true, data: { id: 'm1', householdId: 'h1', userId: 'u1', role: 'EDITOR', allowPersonalAccountAccess: false, sharedAccountIds: [], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', user: { id: 'u1', email: 'ficticio@exemplo.test', displayName: 'Ficticio', createdAt: '2026-01-01T00:00:00.000Z', ...secret } } }));
  app.post('/invite', { schema: { response: householdInviteResponseSchema } },
    async () => ({ success: true, data: { id: 'i1', householdId: 'h1', inviterId: 'u1', inviteeId: 'u2', email: 'ficticio@exemplo.test', role: 'VIEWER', status: 'PENDING', expiresAt: '2026-01-08T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', acceptedAt: null, rejectedAt: null, household: { id: 'h1', name: 'Casa ficticia', createdAt: '2026-01-01T00:00:00.000Z' }, inviter: { id: 'u1', email: 'ficticio@exemplo.test', displayName: null, ...secret } } }));
  app.post('/join-code', { schema: { response: joinCodeResponseSchema } },
    async () => ({ success: true, data: { id: 'j1', code: 'AAAA-BBBB-CCCC-DDDD', role: 'VIEWER', expiresAt: '2026-01-03T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', ...secret } }));
  app.get('/join-preview', { schema: { response: joinCodePreviewResponseSchema } },
    async () => ({ success: true, data: { householdId: 'h1', householdName: 'Casa ficticia', inviterName: 'Ficticio', role: 'VIEWER', expiresAt: '2026-01-03T00:00:00.000Z', alreadyMember: false, ...secret } }));
  app.post('/recurring', { schema: { response: recurringResponseSchema } },
    async () => ({ success: true, data: { id: 'r1', householdId: 'h1', accountId: 'a1', categoryName: 'HOUSING', amount: 900, description: 'Aluguel ficticio', frequency: 'MONTHLY', startDate: '2026-01-01T00:00:00.000Z', endDate: null, nextRunAt: '2026-02-01T00:00:00.000Z', lastRunDate: null, isActive: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', account: { id: 'a1', name: 'Conta ficticia', type: 'CHECKING', balance: 999 }, ...secret } }));
  app.post('/execute', { schema: { response: recurringExecuteResponseSchema } },
    async () => ({ success: true, data: { transaction: { id: 't1', householdId: 'h1', type: 'EXPENSE', accountId: 'a1', categoryName: 'HOUSING', amount: '900.00', description: 'Aluguel ficticio', date: '2026-02-01T00:00:00.000Z', paid: false, recurringTransactionId: 'r1', importFingerprint: 'fictional-fingerprint', account: { id: 'a1', name: 'Conta ficticia', type: 'CHECKING' } }, nextRunAt: '2026-03-01T00:00:00.000Z' } }));
  app.get('/category', { schema: { response: categoryResponseSchema } },
    async () => ({ success: true, data: { id: 'c1', householdId: 'h1', name: 'Categoria ficticia', type: 'EXPENSE', color: '#123456', icon: null, isSystem: false, ...secret } }));
  app.post('/suggest', { schema: { response: categorySuggestResponseSchema } },
    async () => ({ success: true, data: { categoryName: 'FOOD', basis: 'exact', support: 3, ...secret } }));
  app.post('/goal', { schema: { response: savingsGoalResponseSchema } },
    async () => ({ success: true, data: { id: 'g1', householdId: 'h1', accountId: null, name: 'Meta ficticia', targetAmount: 1000, currentAmount: 250, targetDate: null, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...secret } }));
  app.post('/feedback', { schema: { response: feedbackResponseSchema } },
    async (_req, reply) => reply.status(201).send({ success: true, data: { id: 'f1', email: 'ficticio@exemplo.test', score: 5, feedbackContent: 'Texto ficticio', createdAt: '2026-01-01T00:00:00.000Z', ...secret } }));

  const household = (await app.inject({ method: 'POST', url: '/households' })).json();
  assert.equal(household.data.name, 'Casa ficticia');
  assert.equal(household.data._count.members, 1);
  const member = (await app.inject({ method: 'PATCH', url: '/members' })).json();
  assert.equal(member.data.role, 'EDITOR');
  assert.equal(member.data.user.email, 'ficticio@exemplo.test');
  const invite = (await app.inject({ method: 'POST', url: '/invite' })).json();
  assert.equal(invite.data.status, 'PENDING');
  assert.equal(invite.data.household.name, 'Casa ficticia');
  const joinCode = (await app.inject({ method: 'POST', url: '/join-code' })).json();
  assert.equal(joinCode.data.code, 'AAAA-BBBB-CCCC-DDDD');
  const preview = (await app.inject({ url: '/join-preview' })).json();
  assert.equal(preview.data.householdName, 'Casa ficticia');
  assert.equal(preview.data.alreadyMember, false);
  const recurring = (await app.inject({ method: 'POST', url: '/recurring' })).json();
  assert.equal(recurring.data.amount, 900);
  assert.equal(recurring.data.account.name, 'Conta ficticia');
  assert.equal(recurring.data.account.balance, undefined);
  const executed = (await app.inject({ method: 'POST', url: '/execute' })).json();
  assert.equal(executed.data.transaction.categoryName, 'HOUSING');
  assert.equal(executed.data.transaction.importFingerprint, undefined);
  assert.equal(executed.data.nextRunAt, '2026-03-01T00:00:00.000Z');
  const category = (await app.inject({ url: '/category' })).json();
  assert.equal(category.data.name, 'Categoria ficticia');
  const suggest = (await app.inject({ method: 'POST', url: '/suggest' })).json();
  assert.equal(suggest.data.categoryName, 'FOOD');
  const goal = (await app.inject({ method: 'POST', url: '/goal' })).json();
  assert.equal(goal.data.targetAmount, 1000);
  assert.equal(goal.data.currentAmount, 250);
  const feedback = (await app.inject({ method: 'POST', url: '/feedback' })).json();
  assert.equal(feedback.data.score, 5);

  for (const body of [household, member, invite, joinCode, preview, recurring, category, suggest, goal, feedback]) {
    const text = JSON.stringify(body);
    assert.equal(text.includes('fictional-hash'), false);
    assert.equal(text.includes('fictional-uid'), false);
  }
  await app.close();
});
