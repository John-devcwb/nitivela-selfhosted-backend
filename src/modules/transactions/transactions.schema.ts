import { z } from 'zod';
import { paginationSchema, monthFilterSchema } from '../../shared/utils/pagination.js';
import { CategoryName, TransactionType } from '../../shared/enums/index.js';
import { localDateSchema } from '../../shared/utils/dateSchema.js';
import { categoryNameSchema } from '../categories/categories.schema.js';
import { moneyAmountSchema } from '../../shared/utils/money.js';

/**
 * Transaction split input (for expense sharing)
 */
export const transactionSplitInputSchema = z.object({
  userId: z.string().uuid(),
  amount: moneyAmountSchema,
  accountId: z.string().uuid().optional(), // Account to pay from (optional, will be auto-selected if not provided)
});

export type TransactionSplitInput = z.infer<typeof transactionSplitInputSchema>;

/**
 * Create transaction request
 */
// Helper to preprocess UUID fields: convert empty string or null to undefined
const uuidOrEmpty = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : val),
  z.string().uuid().optional()
);

export const createTransactionSchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will create personal household if not provided
  type: z.nativeEnum(TransactionType).optional(), // Optional - will be inferred from category if not provided
  accountId: uuidOrEmpty, // Optional for TRANSFER/ALLOCATION, required for INCOME/EXPENSE
  categoryName: categoryNameSchema.optional(), // Optional for TRANSFER/ALLOCATION, required for INCOME/EXPENSE. Enum or "CUSTOM:uuid"
  amount: moneyAmountSchema,
  description: z.string().max(255).optional(),
  date: localDateSchema,
  notes: z.string().max(1000).optional(),
  paid: z.boolean().default(true),
  // Transfer fields
  fromAccountId: uuidOrEmpty, // Required for TRANSFER
  toAccountId: uuidOrEmpty, // Required for TRANSFER
  // Allocation fields
  relatedEntityId: uuidOrEmpty, // Required for ALLOCATION (credit card ID)
  recurringTransactionId: uuidOrEmpty,
  installmentId: z.string().optional(),
  installmentNumber: z.number().int().positive().optional(),
  totalInstallments: z.number().int().positive().optional(),
  // Reserved technical identifiers (invoice_pay:...) are server-generated only;
  // accepting them from clients would let a fake payment settle an invoice.
  // Only http(s) links: reserved invoice_pay: markers are server-generated,
  // and script/data schemes must never be stored for later rendering.
  attachmentUrl: z.string().max(500).refine(
    (val) => /^https?:\/\/[^\s]+$/.test(val),
    'attachmentUrl must be an http(s) URL',
  ).optional(),
  // Split expense fields (only for EXPENSE transactions in shared households)
  isSplit: z.boolean().optional().default(false),
  splits: z.array(transactionSplitInputSchema).optional(), // Array of splits when isSplit is true
}).refine((data) => {
  // If type is TRANSFER, fromAccountId and toAccountId are required
  if (data.type === TransactionType.TRANSFER) {
    return !!data.fromAccountId && !!data.toAccountId;
  }
  // If type is ALLOCATION, accountId and relatedEntityId are required
  if (data.type === TransactionType.ALLOCATION) {
    return !!data.accountId && !!data.relatedEntityId;
  }
  // If type is INCOME or EXPENSE, accountId and categoryName are required
  if (data.type === TransactionType.INCOME || data.type === TransactionType.EXPENSE) {
    return !!data.accountId && !!data.categoryName;
  }
  // If type is not specified, assume INCOME/EXPENSE and require accountId and categoryName
  return !!data.accountId && !!data.categoryName;
}, {
  message: 'Invalid combination of fields for transaction type',
}).refine((data) => {
  // If isSplit is true, splits array must be provided and not empty
  if (data.isSplit === true) {
    if (!data.splits || data.splits.length === 0) {
      return false;
    }
    // Validate that splits only apply to EXPENSE transactions
    // Cannot split TRANSFER, ALLOCATION, or INCOME
    if (data.type === TransactionType.TRANSFER || data.type === TransactionType.ALLOCATION || data.type === TransactionType.INCOME) {
      return false;
    }
    // If type is not specified, check categoryName to infer type (expense categories)
    const expenseCategories: CategoryName[] = [
      CategoryName.FOOD, CategoryName.TRANSPORTATION, CategoryName.HOUSING, CategoryName.HEALTHCARE,
      CategoryName.EDUCATION, CategoryName.ENTERTAINMENT, CategoryName.CLOTHING, CategoryName.UTILITIES,
      CategoryName.SUBSCRIPTIONS, CategoryName.ONLINE_SHOPPING, CategoryName.GROCERIES,
      CategoryName.RESTAURANT, CategoryName.FUEL, CategoryName.PHARMACY, CategoryName.OTHER_EXPENSES
    ];
    if (!data.type && data.categoryName) {
      // Custom categories require type to be set; system: must be expense
      if (typeof data.categoryName === 'string' && data.categoryName.startsWith('CUSTOM:')) return false;
      if (!expenseCategories.includes(data.categoryName as CategoryName)) return false;
    }
    // Validate that sum of splits equals transaction amount (with small tolerance for rounding)
    if (data.splits) {
      const totalSplits = data.splits.reduce((sum, split) => sum + split.amount, 0);
      const tolerance = 0.01; // 1 cent tolerance for rounding
      return Math.abs(totalSplits - Math.abs(data.amount)) <= tolerance;
    }
  }
  return true;
}, {
  message: 'Splits must be provided when isSplit is true, must sum to transaction amount, and only apply to EXPENSE transactions',
  path: ['splits'],
}).refine((data) => {
  // Installment fields are all-or-nothing and number must fit the total,
  // so parts can sum to the contracted amount (REC-010).
  const hasAny = data.installmentId !== undefined || data.installmentNumber !== undefined || data.totalInstallments !== undefined;
  if (!hasAny) return true;
  return !!data.installmentId && data.installmentNumber !== undefined &&
    data.totalInstallments !== undefined && data.installmentNumber <= data.totalInstallments;
}, {
  message: 'Installment fields must be complete and installmentNumber <= totalInstallments',
  path: ['installmentNumber'],
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

/**
 * Update transaction request
 */
export const updateTransactionSchema = z.object({
  accountId: z.string().uuid().optional(),
  categoryName: categoryNameSchema.optional(),
  type: z.nativeEnum(TransactionType).optional(), // Allow changing transaction type (INCOME/EXPENSE)
  amount: moneyAmountSchema.optional(),
  description: z.string().max(255).optional(),
  date: z.coerce.date().optional(),
  notes: z.string().max(1000).nullable().optional(),
  paid: z.boolean().optional(),
  recurringTransactionId: z.string().uuid().nullable().optional(),
  installmentId: z.string().nullable().optional(),
  installmentNumber: z.number().int().positive().nullable().optional(),
  totalInstallments: z.number().int().positive().nullable().optional(),
  attachmentUrl: z.string().max(500).refine(
    (val) => /^https?:\/\/[^\s]+$/.test(val),
    'attachmentUrl must be an http(s) URL',
  ).nullable().optional(),
});

export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;

/**
 * Transaction ID param
 */
export const transactionIdParamSchema = z.object({
  transactionId: z.string().uuid(),
});

export type TransactionIdParam = z.infer<typeof transactionIdParamSchema>;

/**
 * List transactions query
 */
export const listTransactionsQuerySchema = paginationSchema
  .merge(monthFilterSchema)
  .extend({
    householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
    accountId: z.string().uuid().optional(),
    categoryName: categoryNameSchema.optional(),
    type: z.nativeEnum(TransactionType).optional(), // Now supports TRANSFER and ALLOCATION
    startDate: localDateSchema.optional(),
    endDate: localDateSchema.optional(),
    search: z.string().max(100).optional(),
  });

export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

/**
 * Transaction summary query
 */
export const transactionSummaryQuerySchema = monthFilterSchema.extend({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export type TransactionSummaryQuery = z.infer<typeof transactionSummaryQuerySchema>;

/**
 * Batch create transactions
 */
export const batchCreateTransactionsSchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will create personal household if not provided
  transactions: z.array(
    z.object({
      accountId: z.string().uuid(),
      categoryName: categoryNameSchema,
      amount: moneyAmountSchema,
      description: z.string().max(255).optional(),
      date: localDateSchema,
      notes: z.string().max(1000).optional(),
      paid: z.boolean().default(true),
      recurringTransactionId: z.string().uuid().optional(),
      installmentId: z.string().optional(),
      installmentNumber: z.number().int().positive().optional(),
      totalInstallments: z.number().int().positive().optional(),
    })
  ).min(1).max(100),
}).superRefine((data, ctx) => {
  const seen = new Set<string>();
  data.transactions.forEach((t, i) => {
    const hasAny = t.installmentId !== undefined || t.installmentNumber !== undefined || t.totalInstallments !== undefined;
    if (hasAny && (!t.installmentId || t.installmentNumber === undefined ||
        t.totalInstallments === undefined || t.installmentNumber > t.totalInstallments)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['transactions', i, 'installmentNumber'],
        message: 'Installment fields must be complete and installmentNumber <= totalInstallments' });
    }
    if (t.installmentId && t.installmentNumber !== undefined) {
      const key = `${t.installmentId}:${t.installmentNumber}`;
      if (seen.has(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['transactions', i, 'installmentNumber'],
          message: 'Duplicate installment number for the same purchase' });
      }
      seen.add(key);
    }
  });
});

export type BatchCreateTransactionsInput = z.infer<typeof batchCreateTransactionsSchema>;

/**
 * Batch delete transactions
 */
export const batchDeleteTransactionsSchema = z.object({
  householdId: z.string().uuid(),
  transactionIds: z.array(z.string().uuid()).min(1).max(100),
});

export type BatchDeleteTransactionsInput = z.infer<typeof batchDeleteTransactionsSchema>;

/**
 * Pay credit card invoice request
 */
export const payInvoiceSchema = z.object({
  accountId: z.string().uuid().optional(), // Credit card account ID (from params)
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  sourceAccountId: z.string().uuid(), // Conta bancária que vai pagar
  amount: moneyAmountSchema.optional(), // Valor a pagar (opcional, se não fornecido usa o total da fatura)
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in format YYYY-MM'), // "YYYY-MM"
  description: z.string().max(255).optional(),
});

export type PayInvoiceInput = z.infer<typeof payInvoiceSchema>;

/**
 * Credit card account ID and month params
 */
export const creditCardInvoiceParamsSchema = z.object({
  accountId: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in format YYYY-MM'),
});

export type CreditCardInvoiceParams = z.infer<typeof creditCardInvoiceParamsSchema>;

/**
 * Undo payment params
 */
export const undoPaymentParamsSchema = z.object({
  accountId: z.string().uuid(),
  transactionId: z.string().uuid(),
});

export type UndoPaymentParams = z.infer<typeof undoPaymentParamsSchema>;

/**
 * Create transfer request
 */
export const createTransferSchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  fromAccountId: z.string().uuid(),
  toAccountId: z.string().uuid(),
  amount: moneyAmountSchema,
  description: z.string().max(255).optional(),
  date: localDateSchema,
  notes: z.string().max(1000).optional(),
});

export type CreateTransferInput = z.infer<typeof createTransferSchema>;

/**
 * Create allocation request
 */
export const createAllocationSchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  accountId: z.string().uuid(), // Source account (bank account)
  creditCardId: z.string().uuid(), // Credit card to allocate to
  amount: moneyAmountSchema,
  description: z.string().max(255).optional(),
  date: localDateSchema,
  notes: z.string().max(1000).optional(),
});

export type CreateAllocationInput = z.infer<typeof createAllocationSchema>;

/**
 * Create deallocation request
 */
export const createDeallocationSchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  accountId: z.string().uuid(), // Source account (bank account)
  creditCardId: z.string().uuid(), // Credit card to deallocate from
  amount: moneyAmountSchema,
  description: z.string().max(255).optional(),
  date: localDateSchema,
  notes: z.string().max(1000).optional(),
});

export type CreateDeallocationInput = z.infer<typeof createDeallocationSchema>;

/**
 * Monthly recap query
 */
export const monthlyRecapQuerySchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in format YYYY-MM').optional(), // Optional, defaults to current month
});

export type MonthlyRecapQuery = z.infer<typeof monthlyRecapQuerySchema>;

/**
 * Heatmap query - get daily spending for a month
 */
export const heatmapQuerySchema = z.object({
  householdId: z.string().uuid().optional(), // Optional - will use personal household if not provided
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in format YYYY-MM').optional(), // Optional, defaults to current month
});

export type HeatmapQuery = z.infer<typeof heatmapQuerySchema>;




/**
 * CSV import request (REC-011): payload is the file content as text,
 * bounded in size; parsing/row limits live in csv-import.ts.
 */
export const importCsvSchema = z.object({
  householdId: z.string().uuid().optional(),
  accountId: z.string().uuid(),
  format: z
    .enum(['csv', 'nubank-csv', 'nubank-ofx', 'nubank-pdf', 'santander-pdf', 'open-invoice'])
    .optional(),
  // Text content (csv/ofx) or base64 (pdf, bounded again in pdf-text.ts).
  content: z.string().min(1).max(7_000_000).optional(),
  csv: z.string().min(1).max(1_000_000).optional(),
  includeLines: z.array(z.number().int().positive()).max(1000).optional(),
  excludeLines: z.array(z.number().int().positive()).max(1000).optional(),
}).refine((v) => Boolean(v.content ?? v.csv), {
  message: 'content (or legacy csv) is required',
}).refine((v) => v.format !== 'open-invoice' || (v.content ?? '').length <= 200_000, {
  message: 'pasted open invoice text is too large',
});
export type ImportCsvInput = z.infer<typeof importCsvSchema>;
