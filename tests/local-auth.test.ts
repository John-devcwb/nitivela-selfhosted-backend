import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { hashPassword, verifyPassword } from '../src/shared/auth/password.js';

process.env.AUTH_MODE = 'local';
process.env.AUTH_JWT_SECRET = 'test-only-secret-not-for-production-123456789';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
const { issueLocalToken, verifyLocalToken } = await import('../src/shared/auth/token.js');

test('password hashes are salted and verify only the correct password', async () => {
  const password = 'test-password-123';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword('wrong-password-123', first), false);
  assert.equal(await verifyPassword(password, 'invalid'), false);
  await assert.rejects(hashPassword('short'));
  await assert.rejects(hashPassword('é'.repeat(513)));
});

test('JWT round trip and tampering rejection', () => {
  const token = issueLocalToken('local:test-user');
  assert.equal(verifyLocalToken(token), 'local:test-user');
  const [header, payload, signature] = token.split('.');
  const changed = (signature[0] === 'A' ? 'B' : 'A') + signature.slice(1);
  assert.throws(() => verifyLocalToken([header, payload, changed].join('.')));
  assert.throws(() => verifyLocalToken('invalid'));
  assert.throws(() => issueLocalToken(''));
});

test('correctly signed expired and wrong-audience tokens are rejected', () => {
  const [header, payload] = issueLocalToken('local:test-user').split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
  const now = Math.floor(Date.now() / 1000);
  for (const modified of [
    { ...claims, iat: now - 28801, exp: now - 1 },
    { ...claims, aud: 'wrong-audience' },
    { ...claims, iat: now + 1, exp: now + 28801 },
  ]) {
    const body = header + '.' + Buffer.from(JSON.stringify(modified)).toString('base64url');
    const signature = createHmac('sha256', process.env.AUTH_JWT_SECRET!).update(body).digest('base64url');
    assert.throws(() => verifyLocalToken(body + '.' + signature));
  }
});

const { resolveIdentity } = await import('../src/shared/auth/identity.js');

test('identity resolution never rebinds an existing email to a different uid', () => {
  assert.equal(resolveIdentity({ firebaseUid: 'uid-a' }, { firebaseUid: 'uid-a' }), 'existing');
  assert.equal(resolveIdentity(null, { firebaseUid: 'uid-a' }), 'conflict');
  assert.equal(resolveIdentity(null, null), 'create');
});
