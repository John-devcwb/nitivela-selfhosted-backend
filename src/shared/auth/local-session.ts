import { createHash } from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { issueLocalToken, LOCAL_TOKEN_TTL_SECONDS } from './token.js';

export function localTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createLocalSession(user: { id: string; firebaseUid: string }): Promise<string> {
  const now = new Date();
  const token = issueLocalToken(user.firebaseUid);
  const expiresAt = new Date(now.getTime() + LOCAL_TOKEN_TTL_SECONDS * 1000);
  await prisma.$transaction([
    prisma.localSession.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } }),
    prisma.localSession.create({ data: { tokenHash: localTokenHash(token), userId: user.id, expiresAt } }),
  ]);
  return token;
}
