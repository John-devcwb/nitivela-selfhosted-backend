import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

const ISSUER = 'recta-selfhosted';
const AUDIENCE = 'recta-api';
export const LOCAL_TOKEN_TTL_SECONDS = 8 * 60 * 60;
const HEADER = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');

function sign(input: string): Buffer {
  if (env.AUTH_MODE !== 'local' || !env.AUTH_JWT_SECRET) {
    throw new Error('Local authentication is not configured');
  }
  return createHmac('sha256', env.AUTH_JWT_SECRET).update(input).digest();
}

export function issueLocalToken(uid: string): string {
  if (!uid) throw new Error('Missing subject');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    sub: uid, iss: ISSUER, aud: AUDIENCE, jti: randomUUID(), iat: now, exp: now + LOCAL_TOKEN_TTL_SECONDS,
  })).toString('base64url');
  const input = HEADER + '.' + payload;
  return input + '.' + sign(input).toString('base64url');
}

export function verifyLocalToken(token: string): string {
  if (token.length > 4096) throw new Error('Invalid token');
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some(part => !/^[A-Za-z0-9_-]+$/.test(part))) {
    throw new Error('Invalid token');
  }
  const [header, payload, signature] = parts;
  if (header !== HEADER || !payload || !signature) throw new Error('Invalid token');
  const expected = sign(header + '.' + payload);
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new Error('Invalid signature');
  }
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  const now = Math.floor(Date.now() / 1000);
  if (!claims || claims.iss !== ISSUER || claims.aud !== AUDIENCE ||
      typeof claims.sub !== 'string' || !claims.sub ||
      !Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp) ||
      claims.iat > now || claims.exp <= now ||
      claims.exp - claims.iat !== LOCAL_TOKEN_TTL_SECONDS) {
    throw new Error('Invalid token claims');
  }
  return claims.sub;
}
