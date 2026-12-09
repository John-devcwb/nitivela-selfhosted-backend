import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.AUTH_MODE = 'local';
process.env.AUTH_JWT_SECRET = 'test-only-secret-not-for-production-123456789';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';

const { buildApp } = await import('../src/app.js');

test('the API loads its plugins and serves the local authentication contract', async (context) => {
  const app = await buildApp();
  context.after(() => app.close());

  const health = await app.inject('/health');
  assert.equal(health.statusCode, 200);
  assert.equal(health.json().status, 'ok');

  const mode = await app.inject('/auth/mode');
  assert.equal(mode.statusCode, 200);
  assert.deepEqual(mode.json(), { success: true, data: { mode: 'local' } });

  const login = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email: 'invalid', password: 'short' },
  });
  assert.equal(login.statusCode, 400);
  assert.deepEqual(login.json(), { success: false, error: 'Invalid credentials' });

  const spec = await app.inject('/docs/json');
  assert.equal(spec.statusCode, 200);
  assert.equal(spec.json().openapi, '3.0.0');
  assert.ok(spec.json().paths['/auth/me'].get);
});
