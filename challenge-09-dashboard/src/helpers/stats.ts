import type { Claim } from "../types";
import { daysBetween } from "./format";

/**
 * Computes the approval rate as a percentage.
 * Only counts claims with status "APPROVED".
 *
 * @param data — array of claims to compute from
 * @returns 0–100 percentage, or 0 if data is empty
 */
export const computeApprovalRate = (data: Claim[]): number => {
  if (data.length === 0) return 0;
  const approved = data.filter((c) => c.status === "APPROVED").length;
  return (approved / data.length) * 100;
};

/**
 * Computes average processing time in days.
 * Skips PENDING claims and claims with missing dates.
 *
 * @param data — array of claims to compute from
 * @returns average processing days, or 0 if no processed claims exist
 */
export const computeAvgProcessingDays = (data: Claim[]): number => {
  const processed = data.filter(
    (c) => c.status !== "PENDING" && c.processed_date && c.submitted_date,
  );
  if (processed.length === 0) return 0;
  const total = processed.reduce(
    (s, c) => s + daysBetween(c.submitted_date, c.processed_date!),
    0,
  );
  return total / processed.length;
};

/**
 * Computes the total approved amount from all APPROVED claims.
 *
 * @param data — array of claims to compute from
 * @returns sum of approved_amount for APPROVED claims
 */
export const computeTotalApproved = (data: Claim[]): number =>
  data
    .filter((c) => c.status === "APPROVED")
    .reduce((s, c) => s + c.approved_amount, 0);

/**
 * Computes average submitted claim amount across all claims.
 *
 * @param data — array of claims to compute from
 * @returns average submitted_amount, or 0 if data is empty
 */
export const computeAvgAmount = (data: Claim[]): number => {
  if (data.length === 0) return 0;
  return data.reduce((s, c) => s + c.submitted_amount, 0) / data.length;
};
