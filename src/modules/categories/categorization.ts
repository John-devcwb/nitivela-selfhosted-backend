/**
 * Adaptive categorization (REC-014, decision D07): deterministic rules that
 * learn from the household's own categorized history — i.e. from the user's
 * corrections — with no paid AI. Pure module: no I/O.
 *
 * Supervised by design: this only *suggests*. Callers surface the suggestion
 * (import preview, suggest endpoint) and the user confirms; nothing is
 * recategorized silently. Generic buckets (OTHER_*, TRANSFER, ALLOCATION)
 * are never learned, and an ambiguous tie suggests nothing.
 */
export interface CategorizationHistoryItem {
  description: string | null;
  categoryName: string | null;
  type: 'INCOME' | 'EXPENSE';
}

export interface CategorySuggestion {
  categoryName: string;
  basis: 'exact' | 'tokens';
  support: number;
}

const GENERIC = new Set(['OTHER_INCOME', 'OTHER_EXPENSES', 'TRANSFER', 'ALLOCATION']);

export function normalizeDescription(description: string): string {
  return description
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(normalized: string): Set<string> {
  return new Set(normalized.split(' ').filter((t) => t.length >= 3));
}

function topCategory(counts: Map<string, number>): { name: string; count: number } | null {
  let best: { name: string; count: number } | null = null;
  let tied = false;
  for (const [name, count] of counts) {
    if (!best || count > best.count) { best = { name, count }; tied = false; }
    else if (count === best.count) tied = true;
  }
  return tied ? null : best;
}

export function suggestCategory(
  history: CategorizationHistoryItem[],
  description: string,
  type: 'INCOME' | 'EXPENSE',
): CategorySuggestion | null {
  const target = normalizeDescription(description);
  if (!target) return null;
  const usable = history.filter(
    (h) => h.type === type && h.description && h.categoryName && !GENERIC.has(h.categoryName),
  );

  // Exact normalized description: strongest signal, one past correction is enough.
  const exact = new Map<string, number>();
  for (const h of usable) {
    if (normalizeDescription(h.description!) === target) {
      exact.set(h.categoryName!, (exact.get(h.categoryName!) ?? 0) + 1);
    }
  }
  const exactTop = topCategory(exact);
  if (exactTop) return { categoryName: exactTop.name, basis: 'exact', support: exactTop.count };
  if (exact.size > 0) return null; // exact but ambiguous: do not guess

  // Token overlap: needs at least half the target tokens matched and a clear
  // majority category among the supporting history.
  const targetTokens = tokens(target);
  if (targetTokens.size === 0) return null;
  const votes = new Map<string, number>();
  for (const h of usable) {
    const hTokens = tokens(normalizeDescription(h.description!));
    const overlap = [...targetTokens].filter((t) => hTokens.has(t)).length;
    if (overlap > 0 && overlap * 2 >= targetTokens.size) {
      votes.set(h.categoryName!, (votes.get(h.categoryName!) ?? 0) + 1);
    }
  }
  const top = topCategory(votes);
  if (!top) return null;
  const total = [...votes.values()].reduce((a, b) => a + b, 0);
  if (top.count * 2 <= total) return null; // no clear majority
  return { categoryName: top.name, basis: 'tokens', support: top.count };
}
