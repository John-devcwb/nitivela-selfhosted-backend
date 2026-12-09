import { createHash, randomBytes } from 'node:crypto';

/**
 * Household join codes (REC-006 anti-abuse design).
 * 16 chars from a 32-symbol unambiguous alphabet = 80 bits of entropy.
 * Only the SHA-256 hash is stored; the plaintext is returned once at
 * creation and can never be read back (including by the owner).
 */
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const JOIN_CODE_LENGTH = 16;
export const JOIN_CODE_TTL_MS = 48 * 60 * 60 * 1000;
export const MAX_HOUSEHOLD_MEMBERS = 2;

export const JOIN_CODE_RATE_LIMITS = {
  create: { max: 5, timeWindow: '1 hour' },
  preview: { max: 10, timeWindow: '10 minutes' },
  redeem: { max: 10, timeWindow: '10 minutes' },
} as const;

export function generateJoinCode(bytes: Uint8Array = randomBytes(JOIN_CODE_LENGTH)): string {
  if (bytes.length < JOIN_CODE_LENGTH) {
    throw new Error('Not enough entropy for join code');
  }
  // 256 is a multiple of 32, so masking is unbiased.
  return Array.from(bytes.slice(0, JOIN_CODE_LENGTH), (b) => JOIN_CODE_ALPHABET[b & 31]).join('');
}

/** Canonical code from user input (formatted, pasted link, lowercase), or null. */
export function normalizeJoinCode(raw: string): string | null {
  if (typeof raw !== 'string' || raw.length > 200) return null;
  const tail = raw.trim().split('/').pop() ?? '';
  const code = tail.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== JOIN_CODE_LENGTH) return null;
  for (const ch of code) {
    if (!JOIN_CODE_ALPHABET.includes(ch)) return null;
  }
  return code;
}

export function hashJoinCode(code: string): string {
  const normalized = normalizeJoinCode(code);
  if (!normalized) throw new Error('Invalid join code');
  return createHash('sha256').update(normalized).digest('hex');
}

export interface JoinCodeState {
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

/** Unknown, expired, used and revoked are indistinguishable to callers. */
export function evaluateJoinCode(
  record: JoinCodeState | null | undefined,
  now: Date = new Date()
): 'valid' | 'invalid' {
  if (!record || record.usedAt || record.revokedAt || record.expiresAt <= now) {
    return 'invalid';
  }
  return 'valid';
}
