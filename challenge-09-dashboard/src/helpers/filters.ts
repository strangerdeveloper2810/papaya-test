import type { Claim, Filters } from "../types";

/**
 * Builds an array of filter predicate functions from the active filter state.
 * Each predicate returns `true` if the claim passes that filter,
 * or `true` if the filter is inactive (meaning "include all").
 * All predicates must pass (`every`) for a claim to be included.
 *
 * @param f — current filter values from the filter bar
 * @returns array of predicate functions `(claim) => boolean`
 */
export const buildFilterPredicates = (f: Filters): ((c: Claim) => boolean)[] => [
  (c) => !f.dateFrom || c.submitted_date >= f.dateFrom,
  (c) => !f.dateTo || c.submitted_date <= f.dateTo,
  (c) => !f.claimType || c.claim_type === f.claimType,
  (c) => !f.insurer || c.insurer === f.insurer,
  (c) => !f.country || c.country === f.country,
  (c) => !f.status || c.status === f.status,
];
