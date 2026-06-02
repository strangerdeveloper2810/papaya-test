import type { Claim } from "../types";

/**
 * Builds pie/donut chart data — counts claims grouped by status.
 * Each entry gets a color from the provided palette (cycled via index).
 *
 * @param data — array of claims to aggregate
 * @param colors — color palette array, cycled by index
 * @returns array of { name, value, itemStyle } for ECharts pie series
 */
export const buildStatusData = (
  data: Claim[],
  colors: readonly string[],
): { name: string; value: number; itemStyle: { color: string } }[] => {
  const map: Record<string, number> = {};
  for (const c of data) {
    map[c.status] = (map[c.status] ?? 0) + 1;
  }
  return Object.entries(map).map(([name, value], i) => ({
    name,
    value,
    itemStyle: { color: colors[i % colors.length] },
  }));
};

/**
 * Builds time-series data grouped by month (YYYY-MM).
 *
 * @param data — array of claims to aggregate
 * @returns sorted array of [month, count] tuples
 */
export const buildTimeData = (data: Claim[]): [string, number][] => {
  const map: Record<string, number> = {};
  for (const c of data) {
    const month = c.submitted_date.slice(0, 7);
    map[month] = (map[month] ?? 0) + 1;
  }
  return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
};

/**
 * Builds top-N diagnoses by claim frequency.
 *
 * @param data — array of claims to aggregate
 * @param limit — max number of diagnoses to return (default 10)
 * @returns sorted array of [diagnosis_code, count] tuples, descending
 */
export const buildTopDiagnoses = (
  data: Claim[],
  limit = 10,
): [string, number][] => {
  const map: Record<string, number> = {};
  for (const c of data) {
    map[c.diagnosis_icd10] = (map[c.diagnosis_icd10] ?? 0) + 1;
  }
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
};

/**
 * Builds top-N diagnoses by total approved cost.
 *
 * @param data — array of claims to aggregate
 * @param limit — max number of diagnoses to return (default 10)
 * @returns sorted array of [diagnosis_code, approved_cost] tuples, descending
 */
export const buildTopDiagnosesCost = (
  data: Claim[],
  limit = 10,
): [string, number][] => {
  const map: Record<string, number> = {};
  for (const c of data) {
    map[c.diagnosis_icd10] = (map[c.diagnosis_icd10] ?? 0) + c.approved_amount;
  }
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
};

/** Bucket labels for processing time histogram. */
const PROC_BUCKETS = [
  "0-3d",
  "3-7d",
  "7-14d",
  "14-21d",
  "21-30d",
  "30d+",
] as const;

/**
 * Builds processing time histogram data.
 * Buckets claims by days between submitted and processed date.
 * Excludes claims without a processed_date (PENDING).
 *
 * @param data — array of claims to aggregate
 * @returns array of { range, count } for each time bucket
 */
export const buildProcTimeHistogram = (
  data: Claim[],
): { range: string; count: number }[] => {
  const buckets = [0, 0, 0, 0, 0, 0];
  for (const c of data) {
    if (!c.processed_date || !c.submitted_date) continue;
    const days =
      (new Date(c.processed_date).getTime() -
        new Date(c.submitted_date).getTime()) /
      86_400_000;
    if (days <= 3) buckets[0]++;
    else if (days <= 7) buckets[1]++;
    else if (days <= 14) buckets[2]++;
    else if (days <= 21) buckets[3]++;
    else if (days <= 30) buckets[4]++;
    else buckets[5]++;
  }
  return PROC_BUCKETS.map((range, i) => ({ range, count: buckets[i] }));
};

/**
 * Builds approval-rate-by-insurer data.
 * Computes percentage of APPROVED claims per insurer.
 *
 * @param data — array of claims to aggregate
 * @returns array of { insurer, rate } where rate is 0–100
 */
export const buildInsurerApprovalData = (
  data: Claim[],
): { insurer: string; rate: number }[] => {
  const map: Record<string, { total: number; approved: number }> = {};
  for (const c of data) {
    if (!map[c.insurer]) map[c.insurer] = { total: 0, approved: 0 };
    map[c.insurer].total++;
    if (c.status === "APPROVED") map[c.insurer].approved++;
  }
  return Object.entries(map).map(([insurer, d]) => ({
    insurer,
    rate: d.total > 0 ? +((d.approved / d.total) * 100).toFixed(1) : 0,
  }));
};
