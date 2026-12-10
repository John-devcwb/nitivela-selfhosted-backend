/**
 * Period covered by the overview: `months` months starting at `month`
 * (1 = month, 3 = quarter, 12 = year), plus the same length right before
 * it for comparison. Bounds in UTC, matching transaction dates.
 */
export function dashboardPeriod(month: string, months: number) {
  const [year, monthNum] = month.split('-').map(Number);
  const start = new Date(Date.UTC(year, monthNum - 1, 1));
  const end = new Date(Date.UTC(year, monthNum - 1 + months, 1) - 1);
  const previousStart = new Date(Date.UTC(year, monthNum - 1 - months, 1));
  const previousEnd = new Date(start.getTime() - 1);
  const endDate = new Date(Date.UTC(year, monthNum - 1 + months - 1, 1));
  const endMonth = `${endDate.getUTCFullYear()}-${String(endDate.getUTCMonth() + 1).padStart(2, '0')}`;
  return { start, end, previousStart, previousEnd, endMonth };
}
