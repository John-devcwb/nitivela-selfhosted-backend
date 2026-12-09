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

  const unauthenticated = await app.inject('/auth/me');
  assert.equal(unauthenticated.statusCode, 401);
  const issuedAt = Date.now() - 9 * 60 * 60 * 1000;
  const clock = context.mock.method(Date, 'now', () => issuedAt);
  const expiredToken = issueLocalToken(firstUser.firebaseUid);
  clock.mock.restore();
  const expired = await app.inject({ url: '/auth/me', headers: authorization(expiredToken) });
  assert.equal(expired.statusCode, 401);
});
