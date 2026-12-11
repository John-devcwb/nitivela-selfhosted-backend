import { z } from 'zod';
import { RecurrenceFrequency } from '../../shared/enums/index.js';
import { localDateSchema } from '../../shared/utils/dateSchema.js';
import { categoryNameSchema } from '../categories/categories.schema.js';
import { moneyAmountSchema } from '../../shared/utils/money.js';

/**
 * Recurrence frequency enum
 */
export const recurrenceFrequencyEnum = z.nativeEnum(RecurrenceFrequency);

/**
 * Create recurring transaction request
 */
export const createRecurringTransactionSchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will create personal household if not provided
  accountId: z.string().uuid(),
  categoryName: categoryNameSchema,
  amount: moneyAmountSchema,
  description: z.string().max(255).optional(),
  frequency: recurrenceFrequencyEnum,
  startDate: localDateSchema,
  endDate: localDateSchema.optional(),
  nextRunAt: localDateSchema,
  isActive: z.boolean().default(true),
});

export type CreateRecurringTransactionInput = z.infer<
  typeof createRecurringTransactionSchema
>;

/**
 * Update recurring transaction request
 */
export const updateRecurringTransactionSchema = z.object({
  accountId: z.string().uuid().optional(),
  categoryName: categoryNameSchema.optional(),
  amount: moneyAmountSchema.optional(),
  description: z.string().max(255).optional(),
  frequency: recurrenceFrequencyEnum.optional(),
  startDate: localDateSchema.optional(),
  endDate: localDateSchema.nullable().optional(),
  nextRunAt: localDateSchema.optional(),
  isActive: z.boolean().optional(),
});

export type UpdateRecurringTransactionInput = z.infer<
  typeof updateRecurringTransactionSchema
>;

/**
 * Recurring transaction ID param
 */
export const recurringTransactionIdParamSchema = z.object({
  recurringId: z.string().uuid(),
});

export type RecurringTransactionIdParam = z.infer<
  typeof recurringTransactionIdParamSchema
>;

/**
 * List recurring transactions query
 */
export const listRecurringTransactionsQuerySchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  isActive: z.coerce.boolean().optional(),
});

export type ListRecurringTransactionsQuery = z.infer<
  typeof listRecurringTransactionsQuerySchema
>;

/**
 * Projected occurrences query (frontend useRecurringProjections contract)
 */
export const recurringProjectionsQuerySchema = z.object({
  householdId: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/**
 * Execute recurring transaction
 * REGRA DE NEGÓCIO:
 * - paid: true para cartão de crédito (consome limite imediatamente)
 * - paid: false para conta bancária (pendente para revisão)
 */
export const executeRecurringTransactionSchema = z.object({
  date: localDateSchema.optional(),
  paid: z.boolean().optional(), // Se não fornecido, usa false (padrão seguro)
});

export type ExecuteRecurringTransactionInput = z.infer<
  typeof executeRecurringTransactionSchema
>;


/**
 * Fastify response schemas with explicit properties: a bare
 * { type: 'object' } strips every field, and additionalProperties: true
 * would let account balances and other extras through.
 */
const recurringBody = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    householdId: { type: 'string' },
    accountId: { type: 'string' },
    categoryName: { type: 'string' },
    amount: { anyOf: [{ type: 'number' }, { type: 'string' }] },
    description: { type: 'string', nullable: true },
    frequency: { type: 'string' },
    startDate: { type: 'string' },
    endDate: { type: 'string', nullable: true },
    nextRunAt: { type: 'string' },
    lastRunDate: { type: 'string', nullable: true },
    isActive: { type: 'boolean' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    account: {
      type: 'object',
      nullable: true,
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        type: { type: 'string' },
      },
    },
  },
} as const;

function recurringDataResponse(data: unknown) {
  return {
    type: 'object',
    properties: { success: { type: 'boolean' }, data },
  } as const;
}

export const recurringResponseSchema = {
  200: recurringDataResponse(recurringBody),
  201: recurringDataResponse(recurringBody),
} as const;

export const recurringListResponseSchema = {
  200: recurringDataResponse({ type: 'array', items: recurringBody }),
} as const;

export const recurringProjectionListResponseSchema = {
  200: recurringDataResponse({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        projected: { type: 'boolean' },
        isNext: { type: 'boolean' },
        recurringTransactionId: { type: 'string' },
        date: { type: 'string' },
        type: { type: 'string', enum: ['INCOME', 'EXPENSE'] },
        amount: { type: 'number' },
        categoryName: { type: 'string' },
        description: { type: 'string', nullable: true },
        accountId: { type: 'string' },
        account: {
          type: 'object',
          nullable: true,
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            type: { type: 'string' },
          },
        },
        frequency: { type: 'string' },
      },
    },
  }),
} as const;

export const recurringDeletedResponseSchema = {
  200: recurringDataResponse({
    type: 'object',
    properties: { deleted: { type: 'boolean' } },
  }),
} as const;

export const recurringExecuteResponseSchema = {
  200: recurringDataResponse({
    type: 'object',
    properties: {
      transaction: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          householdId: { type: 'string' },
          type: { type: 'string' },
          accountId: { type: 'string', nullable: true },
          categoryName: { type: 'string', nullable: true },
          amount: { anyOf: [{ type: 'number' }, { type: 'string' }] },
          description: { type: 'string', nullable: true },
          date: { type: 'string' },
          notes: { type: 'string', nullable: true },
          paid: { type: 'boolean' },
          recurringTransactionId: { type: 'string', nullable: true },
          createdAt: { type: 'string' },
          updatedAt: { type: 'string' },
          account: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              type: { type: 'string' },
            },
          },
        },
      },
      nextRunAt: { type: 'string' },
    },
  }),
  201: recurringDataResponse({
    type: 'object',
    properties: {
      transaction: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          householdId: { type: 'string' },
          type: { type: 'string' },
          accountId: { type: 'string', nullable: true },
          categoryName: { type: 'string', nullable: true },
          amount: { anyOf: [{ type: 'number' }, { type: 'string' }] },
          description: { type: 'string', nullable: true },
          date: { type: 'string' },
          notes: { type: 'string', nullable: true },
          paid: { type: 'boolean' },
          recurringTransactionId: { type: 'string', nullable: true },
          createdAt: { type: 'string' },
          updatedAt: { type: 'string' },
          account: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              type: { type: 'string' },
            },
          },
        },
      },
      nextRunAt: { type: 'string' },
    },
  }),
} as const;
