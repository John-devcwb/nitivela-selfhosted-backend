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
  counterparty: z.string().min(1).max(100).trim(),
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
  notes: z.string().max(1000).optional(),
});
export type SettleDebtInput = z.infer<typeof settleDebtSchema>;

export const listDebtsQuerySchema = z.object({
  householdId: z.string().uuid().optional(),
  kind: debtKindEnum.optional(),
  status: debtStatusEnum.optional(),
});
export type ListDebtsQuery = z.infer<typeof listDebtsQuerySchema>;

export const debtIdParamSchema = z.object({ debtId: z.string().uuid() });
