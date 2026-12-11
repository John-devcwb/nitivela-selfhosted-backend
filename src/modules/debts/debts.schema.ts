import { z } from 'zod';
import { localDateSchema } from '../../shared/utils/dateSchema.js';
import { moneyAmountSchema } from '../../shared/utils/money.js';

/** RECEIVABLE: owed to the household (reimbursement, loan granted).
 *  PAYABLE: owed by the household (loan received, bill to settle). */
export const debtKindEnum = z.enum(['RECEIVABLE', 'PAYABLE']);
export const debtStatusEnum = z.enum(['OPEN', 'PARTIALLY_SETTLED', 'SETTLED', 'CANCELLED']);

export const createDebtSchema = z.object({
  householdId: z.string().uuid().optional(),
  kind: debtKindEnum,
  counterparty: z.string().trim().min(1).max(100),
  description: z.string().max(255).trim().optional(),
  amount: moneyAmountSchema,
  dueDate: localDateSchema.optional(),
  notes: z.string().max(1000).optional(),
});
export type CreateDebtInput = z.infer<typeof createDebtSchema>;

export const settleDebtSchema = z.object({
  amount: moneyAmountSchema,
  date: localDateSchema.optional(),
  // Manual conciliation: link to an existing transaction of the same household.
  transactionId: z.string().uuid().optional(),
  // Account where the money entered (receivable) or left (payable). When
  // chosen, settling moves that balance as a transfer, never income/expense.
  accountId: z.string().uuid().optional(),
  notes: z.string().max(1000).optional(),
});
export type SettleDebtInput = z.infer<typeof settleDebtSchema>;

/** Link cash to a settlement recorded without an account. */
export const linkSettlementCashSchema = z.object({
  accountId: z.string().uuid(),
});
export type LinkSettlementCashInput = z.infer<typeof linkSettlementCashSchema>;

export const listDebtsQuerySchema = z.object({
  householdId: z.string().uuid().optional(),
  kind: debtKindEnum.optional(),
  status: debtStatusEnum.optional(),
});
export type ListDebtsQuery = z.infer<typeof listDebtsQuerySchema>;

export const debtIdParamSchema = z.object({ debtId: z.string().uuid() });

export const settlementParamSchema = z.object({
  debtId: z.string().uuid(),
  settlementId: z.string().uuid(),
});

/**
 * Fastify response schemas. additionalProperties is required: without it
 * the serializer strips every field and debts reach the UI as {}.
 */
export const debtResponseSchema = {
  200: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      data: { type: 'object', additionalProperties: true },
    },
  },
} as const;

export const debtListResponseSchema = {
  200: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      data: { type: 'array', items: { type: 'object', additionalProperties: true } },
    },
  },
} as const;
