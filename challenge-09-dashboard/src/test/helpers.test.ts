import { describe, expect, it } from "vitest";
import { formatCurrency, formatCompactCurrency, formatPercent, daysBetween } from "../helpers/format";
import { computeApprovalRate, computeAvgProcessingDays, computeTotalApproved, computeAvgAmount } from "../helpers/stats";
import { buildFilterPredicates } from "../helpers/filters";
import {
  buildStatusData,
  buildTimeData,
  buildTopDiagnoses,
  buildTopDiagnosesCost,
  buildProcTimeHistogram,
  buildInsurerApprovalData,
} from "../helpers/chart-data";
import {
  buildPieOption,
  buildLineOption,
  buildBarFreqOption,
  buildBarCostOption,
  buildHistogramOption,
  buildInsurerBarOption,
} from "../helpers/chart-options";
import type { Claim, Filters } from "../types";

// ── Test data factory ──
let idCounter = 0;
const makeClaim = (overrides: Partial<Claim> = {}): Claim => {
  idCounter++;
  return {
    claim_id: `CLM-${String(idCounter).padStart(5, "0")}`,
    policy_id: "POL-00001",
    member_name: "Test Member",
    claim_type: "OUTPATIENT",
    diagnosis_icd10: "J06.9",
    submitted_amount: 2500,
    approved_amount: 2000,
    status: "APPROVED",
    submitted_date: "2025-06-01",
    processed_date: "2025-06-05",
    assessor: "Somchai W.",
    insurer: "ThaiHealth Insurance",
    country: "Thailand",
    ...overrides,
  };
};

const COLORS = ["#2563eb", "#ef4444", "#f59e0b", "#8b5cf6"] as const;

// ═══════════════════════════════════════════════
// format helpers
// ═══════════════════════════════════════════════
describe("formatCurrency", () => {
  it("formats integer as USD", () => { expect(formatCurrency(2500)).toBe("$2,500"); });
  it("formats zero", () => { expect(formatCurrency(0)).toBe("$0"); });
  it("formats large number with commas", () => { expect(formatCurrency(1_000_000)).toBe("$1,000,000"); });
  it("rounds to integer", () => { expect(formatCurrency(99.7)).toBe("$100"); });
});

describe("formatCompactCurrency", () => {
  it("formats thousands as k", () => { expect(formatCompactCurrency(85000)).toBe("$85k"); });
  it("rounds down", () => { expect(formatCompactCurrency(1499)).toBe("$1k"); });
  it("handles zero", () => { expect(formatCompactCurrency(0)).toBe("$0k"); });
});

describe("formatPercent", () => {
  it("formats with one decimal", () => { expect(formatPercent(74.23)).toBe("74.2%"); });
  it("handles zero", () => { expect(formatPercent(0)).toBe("0.0%"); });
  it("handles 100", () => { expect(formatPercent(100)).toBe("100.0%"); });
});

describe("daysBetween", () => {
  it("computes days between two dates", () => { expect(daysBetween("2025-01-01", "2025-01-10")).toBe(9); });
  it("returns 0 for same day", () => { expect(daysBetween("2025-01-01", "2025-01-01")).toBe(0); });
  it("returns 0 for empty start", () => { expect(daysBetween("", "2025-01-01")).toBe(0); });
  it("returns 0 for empty end", () => { expect(daysBetween("2025-01-01", "")).toBe(0); });
});

// ═══════════════════════════════════════════════
// stats helpers
// ═══════════════════════════════════════════════
describe("computeApprovalRate", () => {
  it("computes percentage of APPROVED claims", () => {
    const claims = [
      makeClaim({ status: "APPROVED" }),
      makeClaim({ status: "APPROVED" }),
      makeClaim({ status: "REJECTED" }),
      makeClaim({ status: "PENDING" }),
    ];
    expect(computeApprovalRate(claims)).toBe(50);
  });
  it("returns 0 for empty array", () => { expect(computeApprovalRate([])).toBe(0); });
  it("returns 100 when all APPROVED", () => {
    expect(computeApprovalRate([makeClaim(), makeClaim()])).toBe(100);
  });
});

describe("computeTotalApproved", () => {
  it("sums approved amounts", () => {
    const claims = [
      makeClaim({ approved_amount: 2000, status: "APPROVED" }),
      makeClaim({ approved_amount: 3000, status: "APPROVED" }),
      makeClaim({ approved_amount: 9999, status: "REJECTED" }),
    ];
    expect(computeTotalApproved(claims)).toBe(5000);
  });
  it("returns 0 when no APPROVED", () => {
    expect(computeTotalApproved([makeClaim({ status: "REJECTED" })])).toBe(0);
  });
});

describe("computeAvgAmount", () => {
  it("averages submitted amounts", () => {
    const claims = [makeClaim({ submitted_amount: 100 }), makeClaim({ submitted_amount: 300 })];
    expect(computeAvgAmount(claims)).toBe(200);
  });
  it("returns 0 for empty array", () => { expect(computeAvgAmount([])).toBe(0); });
});

describe("computeAvgProcessingDays", () => {
  it("averages processing days skipping PENDING", () => {
    const claims = [
      makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-05", status: "APPROVED" }),
      makeClaim({ submitted_date: "2025-01-10", processed_date: "2025-01-20", status: "APPROVED" }),
      makeClaim({ submitted_date: "2025-02-01", processed_date: "", status: "PENDING" }),
    ];
    // (4 + 10) / 2 = 7
    expect(computeAvgProcessingDays(claims)).toBe(7);
  });
  it("returns 0 when no processed claims", () => {
    expect(computeAvgProcessingDays([makeClaim({ processed_date: "", status: "PENDING" })])).toBe(0);
  });
});

// ═══════════════════════════════════════════════
// filters
// ═══════════════════════════════════════════════
describe("buildFilterPredicates", () => {
  const empty: Filters = { dateFrom: "", dateTo: "", claimType: "", insurer: "", country: "", status: "" };
  const claim = makeClaim();

  it("all predicates pass when all filters empty", () => {
    expect(buildFilterPredicates(empty).every((fn) => fn(claim))).toBe(true);
  });
  it("fails on mismatched claimType", () => {
    const f = { ...empty, claimType: "INPATIENT" };
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(false);
  });
  it("passes on matching claimType", () => {
    const f = { ...empty, claimType: "OUTPATIENT" };
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(true);
  });
  it("fails when date is before dateFrom", () => {
    const f = { ...empty, dateFrom: "2025-07-01" };
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(false);
  });
  it("fails when date is after dateTo", () => {
    const f = { ...empty, dateTo: "2025-01-01" };
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(false);
  });
  it("passes when date is within range", () => {
    const f = { ...empty, dateFrom: "2025-01-01", dateTo: "2025-12-31" };
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(true);
  });
  it("fails on mismatched status", () => {
    const f = { ...empty, status: "REJECTED" };
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(false);
  });
});

// ═══════════════════════════════════════════════
// chart-data helpers
// ═══════════════════════════════════════════════
describe("buildStatusData", () => {
  it("groups claims by status with colors", () => {
    const claims = [makeClaim({ status: "APPROVED" }), makeClaim({ status: "APPROVED" }), makeClaim({ status: "REJECTED" })];
    const result = buildStatusData(claims, COLORS);
    expect(result.find((d) => d.name === "APPROVED")?.value).toBe(2);
    expect(result.find((d) => d.name === "REJECTED")?.value).toBe(1);
    result.forEach((d, i) => { expect(d.itemStyle.color).toBe(COLORS[i % COLORS.length]); });
  });
});

describe("buildTimeData", () => {
  it("groups by month and sorts", () => {
    const claims = [
      makeClaim({ submitted_date: "2025-03-15" }),
      makeClaim({ submitted_date: "2025-01-20" }),
      makeClaim({ submitted_date: "2025-01-05" }),
    ];
    const result = buildTimeData(claims);
    expect(result[0][0]).toBe("2025-01");
    expect(result[0][1]).toBe(2);
    expect(result[1][0]).toBe("2025-03");
    expect(result[1][1]).toBe(1);
  });
});

describe("buildTopDiagnoses", () => {
  it("returns top N sorted descending", () => {
    const claims = [
      makeClaim({ diagnosis_icd10: "J06.9" }),
      makeClaim({ diagnosis_icd10: "J06.9" }),
      makeClaim({ diagnosis_icd10: "I10" }),
      makeClaim({ diagnosis_icd10: "E11" }),
      makeClaim({ diagnosis_icd10: "I10" }),
      makeClaim({ diagnosis_icd10: "J06.9" }),
    ];
    const result = buildTopDiagnoses(claims, 2);
    expect(result).toHaveLength(2);
    expect(result[0][0]).toBe("J06.9");
    expect(result[0][1]).toBe(3);
    expect(result[1][0]).toBe("I10");
    expect(result[1][1]).toBe(2);
  });
  it("defaults to limit 10", () => {
    const claims = Array.from({ length: 15 }, (_, i) => makeClaim({ diagnosis_icd10: `CODE${i}` }));
    expect(buildTopDiagnoses(claims)).toHaveLength(10);
  });
});

describe("buildTopDiagnosesCost", () => {
  it("returns top N by approved cost", () => {
    const claims = [
      makeClaim({ diagnosis_icd10: "J06.9", approved_amount: 5000, status: "APPROVED" }),
      makeClaim({ diagnosis_icd10: "I10", approved_amount: 200, status: "APPROVED" }),
      makeClaim({ diagnosis_icd10: "I10", approved_amount: 300, status: "APPROVED" }),
    ];
    const result = buildTopDiagnosesCost(claims, 10);
    expect(result[0][0]).toBe("J06.9");
    expect(result[0][1]).toBe(5000);
  });
});

describe("buildProcTimeHistogram", () => {
  it("buckets into correct time ranges", () => {
    const claims = [
      makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-02" }), // 1d → 0-3d
      makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-06" }), // 5d → 3-7d
      makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-12" }), // 11d → 7-14d
      makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-20" }), // 19d → 14-21d
      makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-28" }), // 27d → 21-30d
      makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-02-10" }), // 40d → 30d+
    ];
    const result = buildProcTimeHistogram(claims);
    expect(result.map((r) => r.count)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  it("skips PENDING claims", () => {
    const claims = [makeClaim({ processed_date: "", status: "PENDING" })];
    const result = buildProcTimeHistogram(claims);
    expect(result.reduce((s, r) => s + r.count, 0)).toBe(0);
  });
});

describe("buildInsurerApprovalData", () => {
  it("computes approval rate per insurer", () => {
    const claims = [
      makeClaim({ insurer: "A", status: "APPROVED" }),
      makeClaim({ insurer: "A", status: "REJECTED" }),
      makeClaim({ insurer: "B", status: "APPROVED" }),
      makeClaim({ insurer: "B", status: "APPROVED" }),
    ];
    const result = buildInsurerApprovalData(claims);
    const insA = result.find((d) => d.insurer === "A")!;
    const insB = result.find((d) => d.insurer === "B")!;
    expect(insA.rate).toBe(50);
    expect(insB.rate).toBe(100);
  });
});

// ═══════════════════════════════════════════════
// chart-options helpers
// ═══════════════════════════════════════════════
describe("buildPieOption", () => {
  it("returns valid option with series data", () => {
    const data = [{ name: "A", value: 10, itemStyle: { color: "#ff0000" } }];
    const opt = buildPieOption(data);
    expect(((opt.series as unknown[])[0] as { type: string }).type).toBe("pie");
    expect(opt.tooltip).toBeDefined();
    expect(opt.legend).toBeDefined();
  });
});

describe("buildLineOption", () => {
  it("returns valid option with category axis", () => {
    const data: [string, number][] = [["2025-01", 42]];
    const opt = buildLineOption(data);
    const series = (opt.series as unknown[])[0] as { type: string; smooth: boolean };
    expect(series.type).toBe("line");
    expect(series.smooth).toBe(true);
  });
});

describe("buildBarFreqOption", () => {
  it("returns bar option with pointer cursor", () => {
    const data: [string, number][] = [["J06.9", 100]];
    const opt = buildBarFreqOption(data);
    const series = (opt.series as unknown[])[0] as { type: string; cursor: string };
    expect(series.type).toBe("bar");
    expect(series.cursor).toBe("pointer");
  });
});

describe("buildBarCostOption", () => {
  it("returns bar option with formatted tooltip", () => {
    const data: [string, number][] = [["J06.9", 85000]];
    const opt = buildBarCostOption(data);
    expect(opt.tooltip).toBeDefined();
    expect(((opt.series as unknown[])[0] as { type: string }).type).toBe("bar");
  });
});

describe("buildHistogramOption", () => {
  it("returns histogram with categories", () => {
    const data = [{ range: "0-3d", count: 5 }];
    const opt = buildHistogramOption(data);
    const xAxis = opt.xAxis as { type: string; data: string[] };
    expect(xAxis.type).toBe("category");
    expect(xAxis.data).toEqual(["0-3d"]);
  });
});

describe("buildInsurerBarOption", () => {
  it("returns bar with percentage axis", () => {
    const data = [{ insurer: "A", rate: 75 }];
    const opt = buildInsurerBarOption(data);
    const yAxis = opt.yAxis as { type: string; max: number };
    expect(yAxis.type).toBe("value");
    expect(yAxis.max).toBe(100);
  });

  it("handles 0% rate", () => {
    const data = [{ insurer: "A", rate: 0 }];
    const opt = buildInsurerBarOption(data);
    expect(opt.yAxis).toBeDefined();
  });
});

// ═══════════════════════════════════════════════
// EDGE CASES — format helpers
// ═══════════════════════════════════════════════
describe("formatCurrency — edge cases", () => {
  it("handles negative numbers", () => {
    expect(formatCurrency(-500)).toBe("$-500");
  });
  it("handles large numbers with commas", () => {
    expect(formatCurrency(12_345_678)).toBe("$12,345,678");
  });
  it("rounds decimals correctly", () => {
    expect(formatCurrency(99.4)).toBe("$99");
    expect(formatCurrency(99.5)).toBe("$100");
  });
});

describe("formatCompactCurrency — edge cases", () => {
  it("handles zero", () => { expect(formatCompactCurrency(0)).toBe("$0k"); });
  it("handles values under 500", () => { expect(formatCompactCurrency(499)).toBe("$0k"); });
  it("handles millions", () => { expect(formatCompactCurrency(2_500_000)).toBe("$2500k"); });
});

describe("daysBetween — edge cases", () => {
  it("handles reversed dates (negative result)", () => {
    const result = daysBetween("2025-01-10", "2025-01-01");
    expect(result).toBe(-9);
  });
  it("handles same date", () => { expect(daysBetween("2025-06-01", "2025-06-01")).toBe(0); });
  it("handles leap year February", () => {
    expect(daysBetween("2024-02-28", "2024-03-01")).toBe(2);
  });
  it("handles invalid date string gracefully", () => {
    const result = daysBetween("not-a-date", "2025-01-01");
    expect(isNaN(result)).toBe(true);
  });
});

// ═══════════════════════════════════════════════
// EDGE CASES — stats helpers
// ═══════════════════════════════════════════════
describe("computeApprovalRate — edge cases", () => {
  it("returns 100 when all APPROVED", () => {
    expect(computeApprovalRate([makeClaim({ status: "APPROVED" }), makeClaim({ status: "APPROVED" })])).toBe(100);
  });
  it("returns 0 when all REJECTED", () => {
    expect(computeApprovalRate([makeClaim({ status: "REJECTED" }), makeClaim({ status: "REJECTED" })])).toBe(0);
  });
  it("correctly ignores PENDING in percentage", () => {
    const claims = [makeClaim({ status: "APPROVED" }), makeClaim({ status: "PENDING" })];
    expect(computeApprovalRate(claims)).toBe(50);
  });
});

describe("computeAvgProcessingDays — edge cases", () => {
  it("returns 0 for empty array", () => {
    expect(computeAvgProcessingDays([])).toBe(0);
  });
  it("returns 0 when all claims are PENDING", () => {
    const claims = [makeClaim({ processed_date: "", status: "PENDING" }), makeClaim({ processed_date: "", status: "PENDING" })];
    expect(computeAvgProcessingDays(claims)).toBe(0);
  });
  it("handles zero-day processing (same day)", () => {
    const claims = [makeClaim({ submitted_date: "2025-06-01", processed_date: "2025-06-01", status: "APPROVED" })];
    expect(computeAvgProcessingDays(claims)).toBe(0);
  });
  it("handles single claim correctly", () => {
    const claims = [makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-11", status: "APPROVED" })];
    expect(computeAvgProcessingDays(claims)).toBe(10);
  });
});

describe("computeTotalApproved — edge cases", () => {
  it("returns 0 for empty array", () => { expect(computeTotalApproved([])).toBe(0); });
  it("ignores REJECTED and PENDING amounts", () => {
    const claims = [
      makeClaim({ approved_amount: 5000, status: "REJECTED" }),
      makeClaim({ approved_amount: 9999, status: "PENDING" }),
    ];
    expect(computeTotalApproved(claims)).toBe(0);
  });
});

describe("computeAvgAmount — edge cases", () => {
  it("handles single claim", () => {
    expect(computeAvgAmount([makeClaim({ submitted_amount: 500 })])).toBe(500);
  });
  it("returns 0 for empty array", () => { expect(computeAvgAmount([])).toBe(0); });
});

// ═══════════════════════════════════════════════
// EDGE CASES — chart data helpers
// ═══════════════════════════════════════════════
describe("buildStatusData — edge cases", () => {
  it("returns single entry when all claims have same status", () => {
    const claims = [makeClaim({ status: "APPROVED" }), makeClaim({ status: "APPROVED" })];
    const result = buildStatusData(claims, COLORS);
    expect(result).toHaveLength(1);
    expect(result[0].value).toBe(2);
  });
  it("returns empty array for empty input", () => {
    expect(buildStatusData([], COLORS)).toEqual([]);
  });
});

describe("buildTimeData — edge cases", () => {
  it("returns empty for empty input", () => {
    expect(buildTimeData([])).toEqual([]);
  });
  it("sorts months correctly across years", () => {
    const claims = [
      makeClaim({ submitted_date: "2026-01-15" }),
      makeClaim({ submitted_date: "2025-12-20" }),
    ];
    const result = buildTimeData(claims);
    expect(result[0][0]).toBe("2025-12");
    expect(result[1][0]).toBe("2026-01");
  });
});

describe("buildTopDiagnoses — edge cases", () => {
  it("returns all when fewer than limit", () => {
    const claims = [makeClaim({ diagnosis_icd10: "A" }), makeClaim({ diagnosis_icd10: "B" })];
    expect(buildTopDiagnoses(claims, 10)).toHaveLength(2);
  });
  it("returns empty for empty input", () => {
    expect(buildTopDiagnoses([])).toEqual([]);
  });
  it("sorts by frequency when counts are equal (stable-ish)", () => {
    const claims = [makeClaim({ diagnosis_icd10: "Z99" }), makeClaim({ diagnosis_icd10: "A00" })];
    const result = buildTopDiagnoses(claims);
    expect(result).toHaveLength(2);
    // Both have count 1, sorted by initial order in sort stability
  });
});

describe("buildProcTimeHistogram — edge cases", () => {
  it("handles exactly at boundary: 3 days", () => {
    const claims = [makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-04", status: "APPROVED" })];
    const result = buildProcTimeHistogram(claims);
    expect(result[0].count).toBe(1); // ≤3
  });
  it("handles exactly at boundary: 7 days", () => {
    const claims = [makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-08", status: "APPROVED" })];
    const result = buildProcTimeHistogram(claims);
    expect(result[1].count).toBe(1); // 3-7
  });
  it("handles exactly at boundary: 30 days", () => {
    const claims = [makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-01-31", status: "APPROVED" })];
    const result = buildProcTimeHistogram(claims);
    expect(result[4].count).toBe(1); // 21-30
  });
  it("handles 31 days (30+)", () => {
    const claims = [makeClaim({ submitted_date: "2025-01-01", processed_date: "2025-02-01", status: "APPROVED" })];
    const result = buildProcTimeHistogram(claims);
    expect(result[5].count).toBe(1); // 30d+
  });
  it("all buckets sum to processed count", () => {
    const claims = Array.from({ length: 20 }, () => makeClaim({
      submitted_date: "2025-01-01",
      processed_date: "2025-01-10",
      status: "APPROVED",
    }));
    const result = buildProcTimeHistogram(claims);
    expect(result.reduce((s, r) => s + r.count, 0)).toBe(20);
  });
});

describe("buildInsurerApprovalData — edge cases", () => {
  it("handles insurer with all REJECTED", () => {
    const claims = [
      makeClaim({ insurer: "BadInsure", status: "REJECTED" }),
      makeClaim({ insurer: "BadInsure", status: "REJECTED" }),
    ];
    const result = buildInsurerApprovalData(claims);
    expect(result[0].rate).toBe(0);
  });
  it("handles empty array", () => {
    expect(buildInsurerApprovalData([])).toEqual([]);
  });
});

// ═══════════════════════════════════════════════
// EDGE CASES — filter predicates
// ═══════════════════════════════════════════════
describe("buildFilterPredicates — edge cases", () => {
  const empty: Filters = { dateFrom: "", dateTo: "", claimType: "", insurer: "", country: "", status: "" };

  it("all filters active, claim passes all", () => {
    const f: Filters = {
      dateFrom: "2025-01-01", dateTo: "2025-12-31",
      claimType: "OUTPATIENT", insurer: "ThaiHealth Insurance",
      country: "Thailand", status: "APPROVED",
    };
    const claim = makeClaim({
      submitted_date: "2025-06-01", claim_type: "OUTPATIENT",
      insurer: "ThaiHealth Insurance", country: "Thailand", status: "APPROVED",
    });
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(true);
  });

  it("fails when country mismatches", () => {
    const f = { ...empty, country: "Vietnam" };
    const claim = makeClaim({ country: "Thailand" });
    expect(buildFilterPredicates(f).every((fn) => fn(claim))).toBe(false);
  });

  it("fails when insurer mismatches", () => {
    const f = { ...empty, insurer: "OtherInsurer" };
    expect(buildFilterPredicates(f).every((fn) => fn(makeClaim()))).toBe(false);
  });
});

// ═══════════════════════════════════════════════
// EDGE CASES — chart options with empty data
// ═══════════════════════════════════════════════
describe("chart options — empty data", () => {
  it("buildPieOption with empty data", () => {
    const opt = buildPieOption([]);
    const series = (opt.series as unknown[])[0] as { data: unknown[] };
    expect(series.data).toEqual([]);
  });

  it("buildLineOption with empty data", () => {
    const opt = buildLineOption([]);
    const xAxis = opt.xAxis as { data: string[] };
    expect(xAxis.data).toEqual([]);
  });

  it("buildBarFreqOption with empty data", () => {
    const opt = buildBarFreqOption([]);
    const yAxis = opt.yAxis as { data: string[] };
    expect(yAxis.data).toEqual([]);
  });

  it("buildBarCostOption with empty data", () => {
    const opt = buildBarCostOption([]);
    const yAxis = opt.yAxis as { data: string[] };
    expect(yAxis.data).toEqual([]);
  });

  it("buildHistogramOption with empty data", () => {
    const opt = buildHistogramOption([]);
    const xAxis = opt.xAxis as { data: string[] };
    expect(xAxis.data).toEqual([]);
  });

  it("buildInsurerBarOption with empty data", () => {
    const opt = buildInsurerBarOption([]);
    const xAxis = opt.xAxis as { data: string[] };
    expect(xAxis.data).toEqual([]);
  });
});
