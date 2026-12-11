import { z } from 'zod';
import { HouseholdRole } from '../../shared/enums/index.js';

/**
 * Household role enum
 */
export const householdRoleEnum = z.nativeEnum(HouseholdRole);

/**
 * Create household request
 */
export const createHouseholdSchema = z.object({
  name: z.string().min(1).max(100).trim(),
});

export type CreateHouseholdInput = z.infer<typeof createHouseholdSchema>;

/**
 * Update household request
 */
export const updateHouseholdSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
});

export type UpdateHouseholdInput = z.infer<typeof updateHouseholdSchema>;

/**
 * Invite member request
 */
export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.nativeEnum(HouseholdRole).refine(
    (val) => val === HouseholdRole.EDITOR || val === HouseholdRole.VIEWER,
    'Role must be EDITOR or VIEWER'
  ).default(HouseholdRole.VIEWER),
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

/**
 * Update member role request
 */
export const updateMemberRoleSchema = z.object({
  role: z.nativeEnum(HouseholdRole).refine(
    (val) => val === HouseholdRole.EDITOR || val === HouseholdRole.VIEWER,
    'Role must be EDITOR or VIEWER'
  ),
});

export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

/**
 * Household ID param
 */
export const householdIdParamSchema = z.object({
  householdId: z.string().uuid(),
});

export type HouseholdIdParam = z.infer<typeof householdIdParamSchema>;

/**
 * Member ID param
 */
export const memberIdParamSchema = z.object({
  householdId: z.string().uuid(),
  memberId: z.string().uuid(),
});

export type MemberIdParam = z.infer<typeof memberIdParamSchema>;

/**
 * Update member personal account access permission
 */
export const updatePersonalAccountAccessSchema = z.object({
  allowPersonalAccountAccess: z.boolean(),
});

export type UpdatePersonalAccountAccessInput = z.infer<typeof updatePersonalAccountAccessSchema>;

/**
 * Update shared account IDs request
 */
export const updateSharedAccountIdsSchema = z.object({
  sharedAccountIds: z.array(z.string().uuid()).default([]),
});

export type UpdateSharedAccountIdsInput = z.infer<typeof updateSharedAccountIdsSchema>;








/**
 * Create join code request (role granted to whoever redeems it)
 */
export const createJoinCodeSchema = z.object({
  role: z.enum(['EDITOR', 'VIEWER']).default('VIEWER'),
});
export type CreateJoinCodeInput = z.infer<typeof createJoinCodeSchema>;

export const joinCodeIdParamSchema = z.object({
  householdId: z.string().uuid(),
  joinCodeId: z.string().uuid(),
});

/**
 * Fastify response schemas with explicit properties. A bare
 * { type: 'object' } strips every field in serialization, and
 * additionalProperties: true would let sensitive fields through
 * (codeHash, localPasswordHash). Only screen fields are listed.
 */
const householdBody = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string', enum: ['OWNER', 'EDITOR', 'VIEWER'] },
    joinedAt: { type: 'string' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    _count: {
      type: 'object',
      properties: {
        members: { type: 'number' },
        accounts: { type: 'number' },
        transactions: { type: 'number' },
      },
    },
  },
} as const;

const memberBody = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    householdId: { type: 'string' },
    userId: { type: 'string' },
    role: { type: 'string', enum: ['OWNER', 'EDITOR', 'VIEWER'] },
    allowPersonalAccountAccess: { type: 'boolean' },
    sharedAccountIds: {
      anyOf: [
        { type: 'array', items: { type: 'string' } },
        { type: 'null' },
      ],
    },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    user: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        displayName: { type: 'string', nullable: true },
        createdAt: { type: 'string' },
      },
    },
  },
} as const;

const invitePersonBody = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    email: { type: 'string' },
    displayName: { type: 'string', nullable: true },
  },
} as const;

const inviteBody = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    householdId: { type: 'string' },
    inviterId: { type: 'string' },
    inviteeId: { type: 'string', nullable: true },
    email: { type: 'string' },
    role: { type: 'string', enum: ['OWNER', 'EDITOR', 'VIEWER'] },
    status: { type: 'string', enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED'] },
    expiresAt: { type: 'string' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    acceptedAt: { type: 'string', nullable: true },
    rejectedAt: { type: 'string', nullable: true },
    household: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        createdAt: { type: 'string' },
      },
    },
    inviter: invitePersonBody,
    invitee: invitePersonBody,
  },
} as const;

const joinCodeBody = {
  type: 'object',
  nullable: true,
  properties: {
    id: { type: 'string' },
    code: { type: 'string', nullable: true },
    role: { type: 'string', enum: ['EDITOR', 'VIEWER'] },
    expiresAt: { type: 'string' },
    createdAt: { type: 'string' },
  },
} as const;

function dataResponse(data: unknown) {
  return {
    type: 'object',
    properties: { success: { type: 'boolean' }, data },
  } as const;
}

export const householdResponseSchema = {
  200: dataResponse(householdBody),
  201: dataResponse(householdBody),
} as const;

export const householdListResponseSchema = {
  200: dataResponse({ type: 'array', items: householdBody }),
} as const;

export const householdMemberResponseSchema = {
  200: dataResponse(memberBody),
} as const;

export const householdMemberListResponseSchema = {
  200: dataResponse({ type: 'array', items: memberBody }),
} as const;

export const householdInviteResponseSchema = {
  200: dataResponse(inviteBody),
  201: dataResponse(inviteBody),
} as const;

export const householdInviteListResponseSchema = {
  200: dataResponse({ type: 'array', items: inviteBody }),
} as const;

export const joinCodeResponseSchema = {
  200: dataResponse(joinCodeBody),
  201: dataResponse(joinCodeBody),
} as const;

export const joinCodePreviewResponseSchema = {
  200: dataResponse({
    type: 'object',
    properties: {
      householdId: { type: 'string' },
      householdName: { type: 'string' },
      inviterName: { type: 'string' },
      role: { type: 'string', enum: ['EDITOR', 'VIEWER'] },
      expiresAt: { type: 'string' },
      alreadyMember: { type: 'boolean' },
    },
  }),
} as const;

export const joinCodeRedeemResponseSchema = {
  200: dataResponse({
    type: 'object',
    properties: {
      householdId: { type: 'string' },
      householdName: { type: 'string' },
      role: { type: 'string', enum: ['EDITOR', 'VIEWER'] },
    },
  }),
} as const;
