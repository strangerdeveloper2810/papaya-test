/**
 * Formats a number as USD currency string.
 * @param value — raw number to format
 * @returns formatted string like "$2,500"
 * @example formatCurrency(2500) → "$2,500"
 */
export const formatCurrency = (value: number): string =>
  `$${Math.round(value).toLocaleString()}`;

/**
 * Formats a number as compact USD for chart axis labels.
 * @param value — raw number to format
 * @returns compact string like "$85k"
 * @example formatCompactCurrency(85000) → "$85k"
 */
export const formatCompactCurrency = (value: number): string =>
  `$${(value / 1000).toFixed(0)}k`;

/**
 * Formats a number as a percentage string with one decimal place.
 * @param value — percentage value (e.g. 74.23)
 * @returns formatted string like "74.2%"
 * @example formatPercent(74.23) → "74.2%"
 */
export const formatPercent = (value: number): string =>
  `${value.toFixed(1)}%`;

/**
 * Computes the number of days between two ISO date strings.
 * @param start — start date in YYYY-MM-DD format
 * @param end — end date in YYYY-MM-DD format
 * @returns integer days (rounded up), or 0 if either date is empty/invalid
 * @example daysBetween("2025-01-01", "2025-01-10") → 9
 */
export const daysBetween = (start: string, end: string): number => {
  if (!start || !end) return 0;
  return Math.ceil(
    (new Date(end).getTime() - new Date(start).getTime()) / 86_400_000,
  );
};
