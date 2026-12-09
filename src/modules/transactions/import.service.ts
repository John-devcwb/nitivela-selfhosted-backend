import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { BadRequestError, NotFoundError } from '../../shared/errors/index.js';
import { AccountType, CategoryName, TransactionType } from '../../shared/enums/index.js';
import { updateBalanceForNormalTransaction, recalculateCreditCardLimit } from '../../shared/services/balance.service.js';
import { parseImportCsv, importFingerprint } from './csv-import.js';
import { suggestCategory } from '../categories/categorization.js';
import { loadCategorizationHistory } from '../categories/categories.service.js';

/**
 * CSV import with preview -> confirm (REC-011) and fingerprint
 * deduplication (REC-012). Confirm re-parses the same payload (stateless),
 * rejects the whole file if any row is invalid (divergences block
 * confirmation), and skips rows whose fingerprint already exists, so
 * reimporting the same file creates nothing (idempotent).
 */
export interface ImportInput {
  householdId: string;
  accountId: string;
  csv: string;
}

async function loadAccount(input: ImportInput) {
  const account = await prisma.account.findFirst({
    where: { id: input.accountId, householdId: input.householdId, isActive: true },
    select: { id: true, type: true },
  });
  if (!account) throw new NotFoundError('Account');
  return account;
}

async function annotate(input: ImportInput) {
  const account = await loadAccount(input);
  const { rows, errors } = parseImportCsv(input.csv);
  const fingerprints = rows.map((row) => importFingerprint(input.householdId, input.accountId, row));
  const existing = fingerprints.length
    ? await prisma.transaction.findMany({
        where: { householdId: input.householdId, accountId: input.accountId, importFingerprint: { in: fingerprints } },
        select: { importFingerprint: true },
      })
    : [];
  const existingSet = new Set(existing.map((t) => t.importFingerprint));
  const seenInFile = new Set<string>();
  // REC-014: supervised suggestion per row, learned from this household's
  // history and shown in the preview; confirm applies what preview showed.
  const history = await loadCategorizationHistory(input.householdId);
  const annotated = rows.map((row, i) => {
    const fingerprint = fingerprints[i];
    const duplicate = existingSet.has(fingerprint) || seenInFile.has(fingerprint);
    seenInFile.add(fingerprint);
    const suggestedCategoryName =
      suggestCategory(history, row.description, row.type)?.categoryName ?? null;
    return { ...row, fingerprint, duplicate, suggestedCategoryName };
  });
  return { account, rows: annotated, errors };
}

export async function previewCsvImport(input: ImportInput) {
  const { rows, errors } = await annotate(input);
  return {
    rows,
    errors,
    summary: {
      total: rows.length,
      new: rows.filter((r) => !r.duplicate).length,
      duplicates: rows.filter((r) => r.duplicate).length,
      invalid: errors.length,
      suggested: rows.filter((r) => r.suggestedCategoryName).length,
    },
  };
}

export async function confirmCsvImport(input: ImportInput) {
  const { account, rows, errors } = await annotate(input);
  if (errors.length > 0) {
    throw new BadRequestError(
      `Import blocked: ${errors.length} invalid row(s) at line(s) ${errors.map((e) => e.line).join(', ')}`,
    );
  }
  const fresh = rows.filter((r) => !r.duplicate);
  if (fresh.length === 0) return { created: 0, skippedDuplicates: rows.length };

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
        notes: 'Importação CSV',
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

  return { created: fresh.length, skippedDuplicates: rows.length - fresh.length };
}
