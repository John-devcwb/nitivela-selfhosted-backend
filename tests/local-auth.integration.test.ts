import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

const databaseUrl = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/invalid');
assert.ok(['localhost', '127.0.0.1'].includes(databaseUrl.hostname));
assert.equal(databaseUrl.pathname, '/nitivela_test');
process.env.NODE_ENV = 'test';
process.env.AUTH_MODE = 'local';
process.env.AUTH_JWT_SECRET = 'integration-only-secret-not-for-production-123456789';

const { buildApp } = await import('../src/app.js');
const { issueLocalToken } = await import('../src/shared/auth/token.js');
const { disconnectDatabase } = await import('../src/shared/db/prisma.js');

test('local identities and account permissions work against PostgreSQL', async (context) => {
  const app = await buildApp();
  context.after(async () => {
    await app.close();
    await disconnectDatabase();
  });

  const ready = await app.inject('/ready');
  assert.equal(ready.statusCode, 200);

  const password = 'integration-password-123';
  const firstEmail = `first-${randomUUID()}@example.test`;
  const secondEmail = `second-${randomUUID()}@example.test`;
  const authorization = (token: string) => ({ authorization: `Bearer ${token}` });
  const register = (email: string) => app.inject({
    method: 'POST', url: '/auth/register', payload: { email, password },
  });
  const login = (email: string, value: string) => app.inject({
    method: 'POST', url: '/auth/login', payload: { email, password: value },
  });

  const registrations = await Promise.all([
    register(firstEmail.toUpperCase()),
    register(firstEmail),
  ]);
  assert.deepEqual(registrations.map(result => result.statusCode).sort(), [201, 409]);

  const firstLogin = await login(firstEmail, password);
  assert.equal(firstLogin.statusCode, 200);
  const firstHeaders = authorization(firstLogin.json().data.token);
  const wrongPassword = await login(firstEmail, 'different-password-123');
  assert.equal(wrongPassword.statusCode, 401);

  const secondRegistration = await register(secondEmail);
  assert.equal(secondRegistration.statusCode, 201);
  const secondHeaders = authorization(secondRegistration.json().data.token);
  const firstMe = await app.inject({ url: '/auth/me', headers: firstHeaders });
  const secondMe = await app.inject({ url: '/auth/me', headers: secondHeaders });
  assert.equal(firstMe.statusCode, 200);
  assert.equal(secondMe.statusCode, 200);
  const firstUser = firstMe.json().data;
  const secondUser = secondMe.json().data;
  assert.equal(firstUser.email, firstEmail);
  assert.equal(secondUser.email, secondEmail);
  assert.notEqual(firstUser.id, secondUser.id);
  assert.equal(firstUser.households.length, 1);
  assert.equal(secondUser.households.length, 1);
  assert.notEqual(firstUser.households[0].id, secondUser.households[0].id);

  const created = await app.inject({
    method: 'POST', url: '/accounts', headers: firstHeaders,
    payload: { name: 'Integration checking account', type: 'CHECKING', balance: 125 },
  });
  assert.equal(created.statusCode, 201);
  const accountId = created.json().data.id;
  assert.ok(accountId);
  const accountUrl = `/accounts/${accountId}`;
  const ownRead = await app.inject({ url: accountUrl, headers: firstHeaders });
  assert.equal(ownRead.statusCode, 200);
  const otherRead = await app.inject({ url: accountUrl, headers: secondHeaders });
  assert.equal(otherRead.statusCode, 403);
  const otherUpdate = await app.inject({
    method: 'PATCH', url: accountUrl, headers: secondHeaders, payload: { balance: 1 },
  });
  assert.equal(otherUpdate.statusCode, 403);
  const afterRejectedUpdate = await app.inject({ url: accountUrl, headers: firstHeaders });
  assert.equal(afterRejectedUpdate.statusCode, 200);
  assert.equal(Number(afterRejectedUpdate.json().data.balance), 125);
  const otherHousehold = await app.inject({
    url: `/accounts?householdId=${firstUser.households[0].id}`, headers: secondHeaders,
  });
  assert.equal(otherHousehold.statusCode, 403);

  const date = '2026-12-01';
  const resources = [
    {
      path: '/transactions',
      create: { type: 'EXPENSE', accountId, categoryName: 'GROCERIES', amount: -25, date },
      update: { amount: -75 },
      field: 'amount',
      value: -25,
    },
    {
      path: '/budgets',
      create: { categoryName: 'GROCERIES', monthlyLimit: 400, month: date, type: 'EXPENSE' },
      update: { monthlyLimit: 900 },
      field: 'monthlyLimit',
      value: 400,
    },
    {
      path: '/savings-goals',
      create: { name: 'Integration savings goal', targetAmount: 800, currentAmount: 80 },
      update: { targetAmount: 900 },
      field: 'targetAmount',
      value: 800,
    },
  ];

  for (const resource of resources) {
    const { path, create, update, field, value } = resource;
    await context.test(`${path} only exposes financial records to their household`, async () => {
      const created = await app.inject({
        method: 'POST', url: path, headers: firstHeaders, payload: create,
      });
      assert.equal(created.statusCode, 201);
      const recordId = created.json().data.id;
      assert.ok(recordId);
      const recordUrl = `${path}/${recordId}`;

      const ownList = await app.inject({ url: path, headers: firstHeaders });
      assert.equal(ownList.statusCode, 200);
      assert.deepEqual(ownList.json().data.map((row: { id: string }) => row.id), [recordId]);

      const otherList = await app.inject({ url: path, headers: secondHeaders });
      assert.equal(otherList.statusCode, 200);
      assert.deepEqual(otherList.json().data, []);
      const otherHouseholdList = await app.inject({
        url: `${path}?householdId=${firstUser.households[0].id}`, headers: secondHeaders,
      });
      assert.equal(otherHouseholdList.statusCode, 403);

      const otherRead = await app.inject({ url: recordUrl, headers: secondHeaders });
      assert.equal(otherRead.statusCode, 403);
      const otherUpdate = await app.inject({
        method: 'PATCH', url: recordUrl, headers: secondHeaders, payload: update,
      });
      assert.equal(otherUpdate.statusCode, 403);
      const otherDelete = await app.inject({
        method: 'DELETE', url: recordUrl, headers: secondHeaders,
      });
      assert.equal(otherDelete.statusCode, 403);

      const ownRead = await app.inject({ url: recordUrl, headers: firstHeaders });
      assert.equal(ownRead.statusCode, 200);
      assert.equal(Number(ownRead.json().data[field]), value);
    });
  }

  await context.test('budget summaries include only the active household totals', async () => {
    const url = '/budgets/summary';
    const ownSummary = await app.inject({ url, headers: firstHeaders });
    assert.equal(ownSummary.statusCode, 200);
    const { budgets, totalLimit, totalSpending } = ownSummary.json().data;
    assert.equal(budgets.length, 1);
    assert.equal(totalLimit, 400);
    assert.equal(totalSpending, 25);

    const otherSummary = await app.inject({ url, headers: secondHeaders });
    assert.equal(otherSummary.statusCode, 200);
    assert.deepEqual(otherSummary.json().data, { budgets: [], totalLimit: 0, totalSpending: 0 });
    const otherHouseholdSummary = await app.inject({
      url: `${url}?householdId=${firstUser.households[0].id}`, headers: secondHeaders,
    });
    assert.equal(otherHouseholdSummary.statusCode, 403);
  });

  await context.test('logout revokes only the initiating session', async () => {
    const registration = registrations.find(result => result.statusCode === 201);
    assert.ok(registration);
    const concurrentHeaders = authorization(registration.json().data.token);
    assert.notEqual(concurrentHeaders.authorization, firstHeaders.authorization);
    assert.equal((await app.inject({ url: '/auth/me', headers: concurrentHeaders })).statusCode, 200);

    const logout = await app.inject({ method: 'POST', url: '/auth/logout', headers: firstHeaders });
    assert.equal(logout.statusCode, 204);
    assert.equal((await app.inject({ url: '/auth/me', headers: firstHeaders })).statusCode, 401);
    assert.equal((await app.inject({ url: accountUrl, headers: firstHeaders })).statusCode, 401);
    assert.equal((await app.inject({ url: '/auth/me', headers: concurrentHeaders })).statusCode, 200);
    assert.equal((await app.inject({ url: '/auth/me', headers: secondHeaders })).statusCode, 200);
  });

  const unauthenticated = await app.inject('/auth/me');
  assert.equal(unauthenticated.statusCode, 401);
  const issuedAt = Date.now() - 9 * 60 * 60 * 1000;
  const clock = context.mock.method(Date, 'now', () => issuedAt);
  const expiredToken = issueLocalToken(firstUser.firebaseUid);
  clock.mock.restore();
  const expired = await app.inject({ url: '/auth/me', headers: authorization(expiredToken) });
  assert.equal(expired.statusCode, 401);
});
