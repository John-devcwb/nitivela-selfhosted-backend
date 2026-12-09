import { CategoryType, getCategoriesByType } from '../../shared/enums/index.js';
import { isCustomCategoryName, toCustomCategoryId } from '../../shared/utils/categoryHelpers.js';

export type RecurrenceFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'YEARLY';

export interface ProjectionRule {
  id: string;
  accountId: string;
  account?: { id: string; name: string; type: string } | null;
  categoryName: string;
  amount: number;
  description: string | null;
  frequency: RecurrenceFrequency;
  nextRunAt: Date;
  endDate: Date | null;
  isActive: boolean;
}

/** Shape consumed by the frontend hook useRecurringProjections (REC-005). */
export interface RecurringProjection {
  id: string;
  projected: true;
  isNext: boolean;
  recurringTransactionId: string;
  date: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  categoryName: string;
  description: string | null;
  accountId: string;
  account: { id: string; name: string; type: string } | null;
  frequency: RecurrenceFrequency;
}

const DAY_MS = 86_400_000;
export const MAX_PROJECTION_RANGE_DAYS = 400;

function parseDay(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error('Invalid date, expected YYYY-MM-DD');
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.toISOString().slice(0, 10) !== value) throw new Error('Invalid date');
  return date;
}

/** Inclusive YYYY-MM-DD range, at most 400 days (frontend contract). */
export function parseProjectionRange(from: string, to: string): { from: Date; to: Date } {
  const start = parseDay(from);
  const end = parseDay(to);
  if (end < start) throw new Error('Invalid range: to before from');
  if ((end.getTime() - start.getTime()) / DAY_MS > MAX_PROJECTION_RANGE_DAYS) {
    throw new Error(`Invalid range: exceeds ${MAX_PROJECTION_RANGE_DAYS} days`);
  }
  return { from: start, to: end };
}

/** Same stepping executeRecurringTransaction uses to advance nextRunAt. */
export function calculateNextRunDate(currentDate: Date, frequency: RecurrenceFrequency): Date {
  const next = new Date(currentDate);
  switch (frequency) {
    case 'DAILY': next.setUTCDate(next.getUTCDate() + 1); break;
    case 'WEEKLY': next.setUTCDate(next.getUTCDate() + 7); break;
    case 'BIWEEKLY': next.setUTCDate(next.getUTCDate() + 14); break;
    case 'MONTHLY': next.setUTCMonth(next.getUTCMonth() + 1); break;
    case 'YEARLY': next.setUTCFullYear(next.getUTCFullYear() + 1); break;
  }
  return next;
}

function dayOnly(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Future occurrences of active rules inside [from, to], stepping from each
 * rule's nextRunAt and respecting endDate. Read-only: never creates
 * transactions or touches balances.
 */
export function buildProjections(
  rules: ProjectionRule[],
  from: Date,
  to: Date,
  customCategoryTypes: Map<string, string> = new Map(),
): RecurringProjection[] {
  const incomeCategories = getCategoriesByType(CategoryType.INCOME) as string[];
  const items: RecurringProjection[] = [];

  for (const rule of rules) {
    if (!rule.isActive) continue;
    const nextRunAt = dayOnly(rule.nextRunAt);
    const endDate = rule.endDate ? dayOnly(rule.endDate) : null;
    const isIncome = isCustomCategoryName(rule.categoryName)
      ? customCategoryTypes.get(toCustomCategoryId(rule.categoryName)!) === CategoryType.INCOME
      : incomeCategories.includes(rule.categoryName);

    let date = nextRunAt;
    // Cap guards a daily rule whose nextRunAt is far in the past.
    for (let guard = 0; date <= to && guard < 10_000; guard++) {
      if (endDate && date > endDate) break;
      if (date >= from) {
        const day = date.toISOString().slice(0, 10);
        items.push({
          id: `${rule.id}:${day}`,
          projected: true,
          isNext: date.getTime() === nextRunAt.getTime(),
          recurringTransactionId: rule.id,
          date: day,
          type: isIncome ? 'INCOME' : 'EXPENSE',
          amount: Math.abs(rule.amount),
          categoryName: rule.categoryName,
          description: rule.description,
          accountId: rule.accountId,
          account: rule.account ?? null,
          frequency: rule.frequency,
        });
      }
      date = calculateNextRunDate(date, rule.frequency);
    }
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}
