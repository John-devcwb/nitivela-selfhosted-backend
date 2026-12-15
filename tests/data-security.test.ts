import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toPublicUser } from '../src/modules/users/public-user.js';
import { LOGGER_REDACT_PATHS } from '../src/shared/config/logger.js';
import { createTransactionSchema } from '../src/modules/transactions/transactions.schema.js';
import { updateUserPreferencesSchema } from '../src/modules/users/users.schema.js';

test('public user never carries password hash or unknown fields', () => {
  const pub = toPublicUser({
    id: 'u1', email: 'a@exemplo.test', firebaseUid: 'local:u1',
    localPasswordHash: 'scrypt-v1$segredo', internalNote: 'x',
    displayName: 'Pessoa Ficticia', createdAt: new Date(0), updatedAt: new Date(0),
  } as never);
  assert.equal('localPasswordHash' in pub, false);
  assert.equal('internalNote' in pub, false);
  assert.equal(pub.email, 'a@exemplo.test');
});

test('logger redacts credentials and tokens', () => {
  for (const path of ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.localPasswordHash', '*.token']) {
    assert.ok(LOGGER_REDACT_PATHS.includes(path), path);
  }
});

test('attachmentUrl rejects script and reserved schemes', () => {
  const base = { type: 'EXPENSE', amount: 10, date: '2026-12-01', accountId: '00000000-0000-4000-8000-000000000001', categoryName: 'FOOD' };
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'invoice_pay:fake', '//evil.example/x']) {
    assert.equal(createTransactionSchema.safeParse({ ...base, attachmentUrl: bad }).success, false, bad);
  }
  assert.equal(createTransactionSchema.safeParse({ ...base, attachmentUrl: 'https://exemplo.test/recibo' }).success, true);
});

test('preferences payload cannot grant premium to itself', () => {
  const parsed = updateUserPreferencesSchema.parse({ isPremium: true, theme: 'dark' });
  assert.equal('isPremium' in parsed, false);
  assert.equal(parsed.theme, 'dark');
});

// Integration against the disposable PostgreSQL in CI.
const hasDb = Boolean(process.env.DATABASE_URL);
test('cross-household access is indistinguishable from not found, export and delete work', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { requireHouseholdMember } = await import('../src/shared/middleware/authorization.middleware.js');
  const { exportUserData, deleteUser } = await import('../src/modules/users/users.service.js');
  const suffix = Date.now().toString(36);
  const owner = await prisma.user.create({ data: { email: `dono-${suffix}@exemplo.test`, firebaseUid: `local:dono-${suffix}`, localPasswordHash: 'scrypt-v1$ficticio' } });
  const outsider = await prisma.user.create({ data: { email: `fora-${suffix}@exemplo.test`, firebaseUid: `local:fora-${suffix}` } });
  const household = await prisma.household.create({ data: { name: 'Casa ficticia' } });
  await prisma.householdMember.create({ data: { householdId: household.id, userId: owner.id, role: 'OWNER' } });
  const account = await prisma.account.create({ data: { householdId: household.id, name: 'Conta ficticia', type: 'CHECKING', balance: 100, totalBalance: 100, availableBalance: 100 } });
  try {
    const fakeRequest = (uid: string, email: string) => ({ authUser: { uid, email, emailVerified: false } }) as never;
    const crossError = await requireHouseholdMember(fakeRequest(outsider.firebaseUid, outsider.email), household.id).catch((e: Error & { statusCode?: number }) => e);
    const missingError = await requireHouseholdMember(fakeRequest(outsider.firebaseUid, outsider.email), '00000000-0000-4000-8000-000000000099').catch((e: Error & { statusCode?: number }) => e);
    assert.equal(crossError.statusCode, 404);
    assert.equal(crossError.message, missingError.message);
    // The owner still gets in.
    const membership = await requireHouseholdMember(fakeRequest(owner.firebaseUid, owner.email), household.id);
    assert.equal(membership.role, 'OWNER');

    const exported = await exportUserData(owner.id);
    assert.equal(exported.accounts.length, 1);
    assert.equal(exported.accounts[0].id, account.id);
    assert.equal(JSON.stringify(exported).includes('localPasswordHash'), false);
    assert.equal(JSON.stringify(exported).includes(outsider.email), false);

    await deleteUser(owner.id);
    assert.equal(await prisma.user.findUnique({ where: { id: owner.id } }), null);
    assert.equal(await prisma.household.findUnique({ where: { id: household.id } }), null);
    assert.equal(await prisma.account.findUnique({ where: { id: account.id } }), null);
  } finally {
    await prisma.household.deleteMany({ where: { id: household.id } });
    await prisma.user.deleteMany({ where: { id: { in: [owner.id, outsider.id] } } });
  }
});
