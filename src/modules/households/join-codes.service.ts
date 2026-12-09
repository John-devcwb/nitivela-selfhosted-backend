import { prisma } from '../../shared/db/prisma.js';
import { AppError, NotFoundError } from '../../shared/errors/app-error.js';
import {
  JOIN_CODE_TTL_MS,
  MAX_HOUSEHOLD_MEMBERS,
  evaluateJoinCode,
  generateJoinCode,
  hashJoinCode,
  normalizeJoinCode,
} from './join-codes.js';

type JoinRole = 'EDITOR' | 'VIEWER';

function invalidCode(): AppError {
  // Same response for unknown, expired, used and revoked codes.
  return new AppError('Invalid or expired join code', 404, 'JOIN_CODE_INVALID');
}

async function assertHouseholdNotFull(householdId: string): Promise<void> {
  const count = await prisma.householdMember.count({ where: { householdId } });
  if (count >= MAX_HOUSEHOLD_MEMBERS) {
    throw new AppError('Household is full', 409, 'HOUSEHOLD_FULL');
  }
}

/**
 * Create the household's single active join code, revoking any previous
 * unused one. The plaintext code is returned only here, exactly once.
 */
export async function createJoinCode(householdId: string, createdById: string, role: JoinRole) {
  await assertHouseholdNotFull(householdId);
  const code = generateJoinCode();
  const now = new Date();
  const record = await prisma.$transaction(async (tx) => {
    await tx.householdJoinCode.updateMany({
      where: { householdId, usedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
    return tx.householdJoinCode.create({
      data: {
        householdId,
        createdById,
        codeHash: hashJoinCode(code),
        role,
        expiresAt: new Date(now.getTime() + JOIN_CODE_TTL_MS),
      },
    });
  });
  return {
    id: record.id,
    code,
    role: record.role as JoinRole,
    expiresAt: record.expiresAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
  };
}

/** Active code metadata for the owner; the code itself is never stored. */
export async function getActiveJoinCode(householdId: string) {
  const record = await prisma.householdJoinCode.findFirst({
    where: { householdId, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!record) return null;
  return {
    id: record.id,
    code: null,
    role: record.role as JoinRole,
    expiresAt: record.expiresAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
  };
}

export async function revokeJoinCode(householdId: string, joinCodeId: string): Promise<void> {
  const result = await prisma.householdJoinCode.updateMany({
    where: { id: joinCodeId, householdId, usedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (result.count === 0) {
    throw new NotFoundError('Join code');
  }
}

async function findValidJoinCode(rawCode: string) {
  const code = normalizeJoinCode(rawCode);
  if (!code) throw invalidCode();
  const record = await prisma.householdJoinCode.findUnique({
    where: { codeHash: hashJoinCode(code) },
    include: {
      household: { select: { id: true, name: true } },
      createdBy: { select: { displayName: true } },
    },
  });
  if (!record || evaluateJoinCode(record) !== 'valid') throw invalidCode();
  return record;
}

export async function previewJoinCode(rawCode: string, userId: string) {
  const record = await findValidJoinCode(rawCode);
  const membership = await prisma.householdMember.findUnique({
    where: { householdId_userId: { householdId: record.householdId, userId } },
    select: { id: true },
  });
  return {
    householdId: record.household.id,
    householdName: record.household.name,
    // Never leak the inviter's email to whoever holds the code.
    inviterName: record.createdBy.displayName ?? 'Usuário',
    role: record.role as JoinRole,
    expiresAt: record.expiresAt.toISOString(),
    alreadyMember: Boolean(membership),
  };
}

/**
 * Redeem a code exactly once. The claim is a conditional update inside the
 * transaction, so two concurrent redemptions cannot both succeed; already
 * member / full household abort without consuming the code.
 */
export async function redeemJoinCode(rawCode: string, userId: string) {
  const record = await findValidJoinCode(rawCode);

  const existing = await prisma.householdMember.findUnique({
    where: { householdId_userId: { householdId: record.householdId, userId } },
    select: { id: true },
  });
  if (existing) {
    throw new AppError('Already a member of this household', 409, 'HOUSEHOLD_MEMBER_EXISTS');
  }
  await assertHouseholdNotFull(record.householdId);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.householdJoinCode.updateMany({
      where: {
        id: record.id,
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now, usedById: userId },
    });
    if (claimed.count === 0) throw invalidCode();
    await tx.householdMember.create({
      data: { householdId: record.householdId, userId, role: record.role },
    });
  });

  return {
    householdId: record.household.id,
    householdName: record.household.name,
    role: record.role as JoinRole,
  };
}
