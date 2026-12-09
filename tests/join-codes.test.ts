import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  JOIN_CODE_LENGTH,
  JOIN_CODE_RATE_LIMITS,
  evaluateJoinCode,
  generateJoinCode,
  hashJoinCode,
  normalizeJoinCode,
} from '../src/modules/households/join-codes.js';

test('join codes carry 80 bits from an unambiguous alphabet', () => {
  assert.equal(JOIN_CODE_LENGTH, 16);
  const code = generateJoinCode(new Uint8Array(16).fill(0));
  assert.equal(code, 'AAAAAAAAAAAAAAAA');
  assert.match(generateJoinCode(), /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/);
  assert.notEqual(generateJoinCode(), generateJoinCode());
});

test('normalization accepts formatted/pasted codes and rejects weak or malformed ones', () => {
  assert.equal(normalizeJoinCode('abcd-efgh-jkmn-pqrs'), 'ABCDEFGHJKMNPQRS');
  assert.equal(normalizeJoinCode('https://example.test/join/ABCD-EFGH-JKMN-PQRS'), 'ABCDEFGHJKMNPQRS');
  for (const bad of ['ABCD2345', 'ABCD-EFGH-JKMN-PQR', 'ABCD-EFGH-JKMN-PQR0', 'ABCD-EFGH-JKMN-PQRI', '', 'x'.repeat(500)]) {
    assert.equal(normalizeJoinCode(bad), null, bad);
  }
});

test('only the hash is stored and it does not reveal the code', () => {
  const code = 'ABCDEFGHJKMNPQRS';
  const hash = hashJoinCode(code);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, code);
  assert.equal(hash, hashJoinCode(code.toLowerCase()));
  assert.notEqual(hash, hashJoinCode('ABCDEFGHJKMNPQRT'));
});

test('expired, used, revoked and unknown codes are all generically invalid', () => {
  const now = new Date('2026-01-02T00:00:00Z');
  const base = { expiresAt: new Date('2026-01-03T00:00:00Z'), usedAt: null, revokedAt: null };
  assert.equal(evaluateJoinCode(base, now), 'valid');
  assert.equal(evaluateJoinCode(null, now), 'invalid');
  assert.equal(evaluateJoinCode({ ...base, expiresAt: now }, now), 'invalid');
  assert.equal(evaluateJoinCode({ ...base, usedAt: now }, now), 'invalid');
  assert.equal(evaluateJoinCode({ ...base, revokedAt: now }, now), 'invalid');
});

test('creation and redemption attempts are tightly rate limited', () => {
  assert.ok(JOIN_CODE_RATE_LIMITS.create.max <= 5);
  assert.ok(JOIN_CODE_RATE_LIMITS.redeem.max <= 10);
  assert.ok(JOIN_CODE_RATE_LIMITS.preview.max <= 10);
});
