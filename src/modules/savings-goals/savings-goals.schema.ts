import { z } from 'zod';
import { localDateSchema } from '../../shared/utils/dateSchema.js';
import { moneyAmountSchema, nonNegativeMoneySchema } from '../../shared/utils/money.js';

/**
 * Create savings goal request
 */
export const createSavingsGoalSchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will create personal household if not provided
  accountId: z.string().uuid().optional(),
  name: z.string().min(1).max(100).trim(),
  targetAmount: moneyAmountSchema,
  currentAmount: nonNegativeMoneySchema.default(0),
  targetDate: localDateSchema.optional(),
});

export type CreateSavingsGoalInput = z.infer<typeof createSavingsGoalSchema>;

/**
 * Update savings goal request
 */
export const updateSavingsGoalSchema = z.object({
  accountId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(100).trim().optional(),
  targetAmount: moneyAmountSchema.optional(),
  currentAmount: nonNegativeMoneySchema.optional(),
  targetDate: z.coerce.date().nullable().optional(),
});

export type UpdateSavingsGoalInput = z.infer<typeof updateSavingsGoalSchema>;

/**
 * Add to savings goal
 */
export const addToSavingsGoalSchema = z.object({
  amount: moneyAmountSchema,
  description: z.string().max(255).optional(),
});

export type AddToSavingsGoalInput = z.infer<typeof addToSavingsGoalSchema>;

/**
 * Savings goal ID param
 */
export const savingsGoalIdParamSchema = z.object({
  goalId: z.string().uuid(),
});

export type SavingsGoalIdParam = z.infer<typeof savingsGoalIdParamSchema>;

/**
 * List savings goals query
 */
export const listSavingsGoalsQuerySchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
});

export type ListSavingsGoalsQuery = z.infer<typeof listSavingsGoalsQuerySchema>;


/**
 * Fastify response schemas with explicit properties: a bare
 * { type: 'object' } strips every field in serialization.
 */
const savingsGoalBody = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    householdId: { type: 'string' },
    accountId: { type: 'string', nullable: true },
    name: { type: 'string' },
    targetAmount: { anyOf: [{ type: 'number' }, { type: 'string' }] },
    currentAmount: { anyOf: [{ type: 'number' }, { type: 'string' }] },
    targetDate: { type: 'string', nullable: true },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    remaining: { type: 'number' },
    percentage: { type: 'number' },
    isCompleted: { type: 'boolean' },
    deleted: { type: 'boolean' },
  },
} as const;

function savingsGoalDataResponse(data: unknown) {
  return {
    type: 'object',
    properties: { success: { type: 'boolean' }, data },
  } as const;
}

export const savingsGoalResponseSchema = {
  200: savingsGoalDataResponse(savingsGoalBody),
  201: savingsGoalDataResponse(savingsGoalBody),
} as const;

export const savingsGoalListResponseSchema = {
  200: savingsGoalDataResponse({ type: 'array', items: savingsGoalBody }),
} as const;
