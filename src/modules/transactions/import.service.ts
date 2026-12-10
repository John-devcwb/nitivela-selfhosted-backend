import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { BadRequestError, NotFoundError } from '../../shared/errors/index.js';
import { AccountType, CategoryName, TransactionType } from '../../shared/enums/index.js';
import { updateBalanceForNormalTransaction, recalculateCreditCardLimit } from '../../shared/services/balance.service.js';
import { parseImportCsv, importFingerprint, importCandidateKey } from './csv-import.js';
import {
  parseNubankCsv,
  parseNubankOfx,
  parseNubankPdfLines,
  parseSantanderPdfPages,
  parseOpenInvoiceText,
  type BankImportResult,
  type BankImportRow,
} from './bank-import.js';
import { extractPdfPages, pdfPagesToLines } from './pdf-text.js';
import { suggestCategory } from '../categories/categorization.js';
import { loadCategorizationHistory } from '../categories/categories.service.js';

/**
 * Invoice/file import with preview -> confirm (REC-011), fingerprint
 * deduplication (REC-012) and adaptive categorization suggestions
 * (REC-014). Confirm re-parses the same payload (stateless) and blocks on:
 * invalid rows, invoice-total reconciliation divergence, and ambiguous
 * duplicates unless the user explicitly includes those lines (grill-me
 * decision: marked in preview, default not imported, decided line by
 * line). Invoice payment rows are never imported as income.
 */
export type ImportFormat = 'csv' | 'nubank-csv' | 'nubank-ofx' | 'nubank-pdf' | 'santander-pdf' | 'open-invoice';

export interface ImportInput {
  householdId: string;
  accountId: string;
  format?: ImportFormat;
  /** Text content (csv/ofx) or base64 (pdf). */
  content?: string;
  /** Legacy field for generic CSV. */
  csv?: string;
  /** Lines the user explicitly chose to import despite ambiguity. */
  includeLines?: number[];
  /** Lines the user explicitly chose to skip. */
  excludeLines?: number[];
}

async function parseInput(input: ImportInput): Promise<BankImportResult> {
  const format = input.format ?? 'csv';
  const content = input.content ?? input.csv ?? '';
  switch (format) {
    case 'csv': {
      const { rows, errors } = parseImportCsv(content);
      return {
        rows: rows.map((r) => ({ ...r, kind: 'transaction' as const })),
        errors,
        expectedNetCents: null,
      };
    }
    case 'nubank-csv':
      return parseNubankCsv(content);
    case 'nubank-ofx':
      return parseNubankOfx(content);
    case 'nubank-pdf': {
      const pages = await extractPdfPages(content);
      return parseNubankPdfLines(pdfPagesToLines(pages));
    }
    case 'santander-pdf': {
      const pages = await extractPdfPages(content);
      return parseSantanderPdfPages(pages);
    }
    case 'open-invoice':
      // Fatura aberta colada: sem total fechado, sem reconciliacao.
      return parseOpenInvoiceText(content);
    default:
      throw new BadRequestError('Unsupported import format');
  }
}

async function loadAccount(input: ImportInput) {
  const account = await prisma.account.findFirst({
    where: { id: input.accountId, householdId: input.householdId, isActive: true },
    select: { id: true, type: true },
  });
  if (!account) throw new NotFoundError('Account');
  return account;
}

function netCents(rows: BankImportRow[]): number {
  return rows
    .filter((r) => r.kind === 'transaction')
    .reduce((sum, r) => sum + (r.type === 'EXPENSE' ? 1 : -1) * Math.round(r.amount * 100), 0);
}

async function annotate(input: ImportInput) {
  const account = await loadAccount(input);
  const { rows, errors, expectedNetCents, invoice } = await parseInput(input);
  const fingerprints = rows.map((row) => importFingerprint(input.householdId, input.accountId, row));
  const existing = fingerprints.length
    ? await prisma.transaction.findMany({
        where: { householdId: input.householdId, accountId: input.accountId, importFingerprint: { in: fingerprints } },
        select: { importFingerprint: true },
      })
    : [];
  const existingSet = new Set(existing.map((t) => t.importFingerprint));

  // Ambiguous duplicates: same date+amount+type already in the account but
  // not an exact fingerprint match (e.g. manually entered). Marked in the
  // preview and skipped by default; the user decides line by line.
  const candidates = rows.length
    ? await prisma.transaction.findMany({
        where: {
          householdId: input.householdId,
          accountId: input.accountId,
          date: { in: [...new Set(rows.map((r) => new Date(`${r.date}T00:00:00.000Z`)))] },
        },
        select: { date: true, amount: true, type: true, importFingerprint: true },
        take: 5000,
      })
    : [];
  const candidateKeys = new Set(
    candidates.map(
      (t) => importCandidateKey(t.date.toISOString().slice(0, 10), t.type, t.amount.toNumber()),
    ),
  );

  const seenInFile = new Set<string>();
  const history = await loadCategorizationHistory(input.householdId);
  const annotated = rows.map((row, i) => {
    const fingerprint = fingerprints[i];
    const duplicate = existingSet.has(fingerprint) || seenInFile.has(fingerprint);
    seenInFile.add(fingerprint);
    const ambiguousDuplicate =
      !duplicate &&
      row.kind === 'transaction' &&
      candidateKeys.has(importCandidateKey(row.date, row.type, row.amount));
    const suggestedCategoryName =
      row.kind === 'transaction'
        ? suggestCategory(history, row.description, row.type)?.categoryName ?? null
        : null;
    return { ...row, fingerprint, duplicate, ambiguousDuplicate, suggestedCategoryName };
  });

  const rowsNetCents = netCents(rows);
  const sumKind = (kind: string, type: string) => rows
    .filter((r) => r.kind === kind && r.type === type)
    .reduce((sum, r) => sum + Math.round(r.amount * 100), 0);
  // 1-cent tolerance: bank OFX ledger balances can round a cent off the sum.
  const reconciles =
    expectedNetCents === null ? null : Math.abs(rowsNetCents - expectedNetCents) <= 1;
  return {
    account,
    rows: annotated,
    errors,
    reconciliation: {
      expectedNetCents,
      rowsNetCents,
      reconciles,
      expenseCents: sumKind('transaction', 'EXPENSE'),
      creditCents: sumKind('transaction', 'INCOME'),
      paymentCents: sumKind('payment', 'INCOME'),
      invoiceTotalCents: invoice?.totalCents ?? null,
      previousBalanceCents: invoice?.previousBalanceCents ?? null,
      previousPaymentCents: invoice?.previousPaymentCents ?? null,
    },
  };
}

export async function previewImport(input: ImportInput) {
  const { rows, errors, reconciliation } = await annotate(input);
  return {
    rows,
    errors,
    reconciliation,
    summary: {
      total: rows.length,
      new: rows.filter((r) => !r.duplicate && !r.ambiguousDuplicate && r.kind === 'transaction').length,
      duplicates: rows.filter((r) => r.duplicate).length,
      ambiguous: rows.filter((r) => r.ambiguousDuplicate).length,
      payments: rows.filter((r) => r.kind === 'payment').length,
      invalid: errors.length,
      suggested: rows.filter((r) => r.suggestedCategoryName).length,
    },
  };
}

export async function confirmImport(input: ImportInput) {
  const { account, rows, errors, reconciliation } = await annotate(input);
  if (errors.length > 0) {
    throw new BadRequestError(
      `Import blocked: ${errors.length} invalid row(s) at line(s) ${errors.map((e) => e.line).join(', ')}`,
    );
  }
  if (reconciliation.reconciles === false) {
    throw new BadRequestError(
      'Import blocked: rows do not reconcile with the invoice total',
    );
  }
  const include = new Set(input.includeLines ?? []);
  const exclude = new Set(input.excludeLines ?? []);
  const fresh = rows.filter(
    (r) =>
      r.kind === 'transaction' &&
      !r.duplicate &&
      !exclude.has(r.line) &&
      (!r.ambiguousDuplicate || include.has(r.line)),
  );
  const skippedAmbiguous = rows.filter(
    (r) => r.ambiguousDuplicate && !include.has(r.line),
  ).length;
  if (fresh.length === 0) {
    return {
      created: 0,
      skippedDuplicates: rows.filter((r) => r.duplicate).length,
      skippedAmbiguous,
      skippedPayments: rows.filter((r) => r.kind === 'payment').length,
    };
  }

  const balanceChange = fresh.reduce((sum, row) => {
    const signed = row.type === TransactionType.INCOME ? row.amount : -row.amount;
    return sum + (account.type === AccountType.CREDIT ? -signed : signed);
  }, 0);

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.transaction.createMany({
      data: fresh.map((row) => ({
        householdId: input.householdId,
        type: row.type,
        accountId: input.accountId,
        categoryName: row.suggestedCategoryName ?? (row.type === TransactionType.INCOME
          ? CategoryName.OTHER_INCOME
          : CategoryName.OTHER_EXPENSES),
        amount: new Prisma.Decimal(row.amount),
        description: row.description,
        date: new Date(`${row.date}T00:00:00.000Z`),
        notes: `Importação ${input.format ?? 'csv'}`,
        paid: true,
        importFingerprint: row.fingerprint,
      })),
      skipDuplicates: true,
    });
    await updateBalanceForNormalTransaction(tx, input.accountId, balanceChange);
    if (account.type === AccountType.CREDIT) {
      await recalculateCreditCardLimit(tx, input.accountId);
    }
  });

  return {
    created: fresh.length,
    skippedDuplicates: rows.filter((r) => r.duplicate).length,
    skippedAmbiguous,
    skippedPayments: rows.filter((r) => r.kind === 'payment').length,
  };
}

// Legacy generic-CSV entry points (existing tests/callers).
export const previewCsvImport = previewImport;
export const confirmCsvImport = confirmImport;
