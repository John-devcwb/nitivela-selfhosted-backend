import { CategoryName } from '../../shared/enums/index.js';
import { NotFoundError } from '../../shared/errors/app-error.js';
import { toCustomCategoryName } from '../../shared/utils/categoryHelpers.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CategoryStatsTarget {
  householdId: string;
  categoryName: string;
}

/**
 * Resolve which household a stats request may read. Unknown categories and
 * categories in households the user does not belong to fail identically
 * (404), so the endpoint cannot be used to probe other households (IDOR).
 */
export function resolveCategoryStatsTarget(input: {
  id: string;
  requestedHouseholdId?: string;
  personalHouseholdId?: string;
  customCategoryHouseholdId?: string | null;
  memberHouseholdIds: readonly string[];
}): CategoryStatsTarget {
  const members = new Set(input.memberHouseholdIds);

  if (Object.values(CategoryName).includes(input.id as CategoryName)) {
    const householdId = input.requestedHouseholdId ?? input.personalHouseholdId;
    if (!householdId || !members.has(householdId)) {
      throw new NotFoundError('Category');
    }
    return { householdId, categoryName: input.id };
  }

  if (
    UUID_RE.test(input.id) &&
    input.customCategoryHouseholdId &&
    members.has(input.customCategoryHouseholdId) &&
    (!input.requestedHouseholdId || input.requestedHouseholdId === input.customCategoryHouseholdId)
  ) {
    return {
      householdId: input.customCategoryHouseholdId,
      categoryName: toCustomCategoryName(input.id),
    };
  }

  throw new NotFoundError('Category');
}

/** Shape consumed by the frontend hook useCategoryStats. */
export function buildCategoryStats(aggregate: {
  count: number;
  total: number | null;
  average: number | null;
  lastUsed: Date | null;
}): {
  transactionCount: number;
  totalAmount: number;
  averageAmount: number;
  lastUsed?: string;
} {
  return {
    transactionCount: aggregate.count,
    totalAmount: aggregate.total ?? 0,
    averageAmount: aggregate.average ?? 0,
    ...(aggregate.lastUsed ? { lastUsed: aggregate.lastUsed.toISOString() } : {}),
  };
}
