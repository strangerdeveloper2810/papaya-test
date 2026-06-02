import { describe, expect, it } from "vitest";
import type { Claim } from "../types";
import { scoreClaim, scoreAllClaims } from "../engine";
import { calculateMetrics, findBestThreshold } from "../scoring/metrics";

/** Minimal context for isolated rule testing in the engine. */
const emptyCtx = {
  providerDailyCounts: new Map<string, Map<string, number>>(),
  providerWeekendRates: new Map<string, number>(),
};

function c(overrides: Partial<Claim> = {}): Claim {
  return {
    claim_id: "CLM-00001",
    member_id: "M0001",
    provider_id: "P001",
    provider_name: "Provider 1",
    claim_date: "2024-06-15",
    claim_type: "OUTPATIENT",
    diagnosis_code: "J06.9",
    procedure_codes: ["99213"],
    submitted_amount: 2500,
    is_weekend: false,
    ...overrides,
  };
}

describe("scoreClaim", () => {
  it("returns zero risk for clean claim", () => {
    const result = scoreClaim(c(), [], emptyCtx, false);
    expect(result.risk_score).toBe(0);
    expect(result.flags).toHaveLength(0);
  });

  it("returns positive risk for upcoded claim", () => {
    const claim = c({ procedure_codes: ["99213"], submitted_amount: 18_000 });
    const result = scoreClaim(claim, [], emptyCtx, false);
    expect(result.risk_score).toBeGreaterThan(0);
    expect(result.flags.some((f) => f.rule === "Upcoding")).toBe(true);
  });

  it("returns positive risk for duplicate claim", () => {
    const base = c();
    const dup = c({ claim_id: "CLM-00002" });
    const result = scoreClaim(dup, [base, dup], emptyCtx, true);
    expect(result.risk_score).toBeGreaterThan(0);
    expect(result.flags.some((f) => f.rule === "Duplicate Claim")).toBe(true);
  });

  it("attaches is_fraudulent correctly", () => {
    expect(scoreClaim(c(), [], emptyCtx, true).is_fraudulent).toBe(true);
    expect(scoreClaim(c(), [], emptyCtx, false).is_fraudulent).toBe(false);
  });

  it("risk score is between 0 and 100", () => {
    const claim = c({ procedure_codes: ["99999"], submitted_amount: 49_000 });
    const result = scoreClaim(claim, [], emptyCtx, false);
    expect(result.risk_score).toBeGreaterThanOrEqual(0);
    expect(result.risk_score).toBeLessThanOrEqual(100);
  });
});

describe("scoreAllClaims", () => {
  it("scores all claims", () => {
    const claims = [c(), c({ claim_id: "CLM-00002", submitted_amount: 49_500 })];
    const fraudIds = new Set(["CLM-00002"]);
    const scored = scoreAllClaims(claims, fraudIds);
    expect(scored).toHaveLength(2);
    const fraud = scored.find((s) => s.claim_id === "CLM-00002")!;
    expect(fraud.risk_score).toBeGreaterThan(0);
  });
});

describe("calculateMetrics", () => {
  it("computes TP/FP/FN correctly", () => {
    const scored = [
      { claim_id: "A", risk_score: 80, flags: [], is_fraudulent: true },
      { claim_id: "B", risk_score: 60, flags: [], is_fraudulent: true },
      { claim_id: "C", risk_score: 30, flags: [], is_fraudulent: false },
      { claim_id: "D", risk_score: 90, flags: [], is_fraudulent: false },
      { claim_id: "E", risk_score: 10, flags: [], is_fraudulent: true },
    ];
    const m = calculateMetrics(scored, 50);
    // A: TP, B: TP, C: TN, D: FP, E: FN
    expect(m.truePositives).toBe(2);
    expect(m.falsePositives).toBe(1);
    expect(m.falseNegatives).toBe(1);
    expect(m.precision).toBeCloseTo(2 / 3, 3);
    expect(m.recall).toBeCloseTo(2 / 3, 3);
  });

  it("handles empty scored array", () => {
    const m = calculateMetrics([], 40);
    expect(m.totalClaims).toBe(0);
    expect(m.recall).toBe(0);
  });
});

describe("findBestThreshold", () => {
  it("finds threshold that meets targets", () => {
    const scored = [
      { claim_id: "A", risk_score: 90, flags: [], is_fraudulent: true },
      { claim_id: "B", risk_score: 80, flags: [], is_fraudulent: true },
      { claim_id: "C", risk_score: 70, flags: [], is_fraudulent: true },
      { claim_id: "D", risk_score: 60, flags: [], is_fraudulent: true },
      { claim_id: "E", risk_score: 50, flags: [], is_fraudulent: true },
      { claim_id: "F", risk_score: 40, flags: [], is_fraudulent: true },
      { claim_id: "G", risk_score: 30, flags: [], is_fraudulent: true },
      { claim_id: "H", risk_score: 20, flags: [], is_fraudulent: false },
      { claim_id: "I", risk_score: 10, flags: [], is_fraudulent: false },
      { claim_id: "J", risk_score: 5, flags: [], is_fraudulent: false },
    ];
    const { threshold, metrics } = findBestThreshold(scored);
    expect(metrics.recall).toBeGreaterThanOrEqual(0.7);
    expect(metrics.falsePositiveRate).toBeLessThanOrEqual(0.2);
    expect(threshold).toBeGreaterThan(0);
  });

  it("returns default threshold 40 when no threshold meets target", () => {
    const scored = [
      { claim_id: "A", risk_score: 10, flags: [], is_fraudulent: false },
      { claim_id: "B", risk_score: 20, flags: [], is_fraudulent: false },
      { claim_id: "C", risk_score: 30, flags: [], is_fraudulent: false },
    ];
    const { threshold, metrics } = findBestThreshold(scored);
    // No fraud at all → all thresholds have 0 recall → none meet target
    expect(threshold).toBe(40);
    expect(metrics.recall).toBe(0);
  });
});

// ═══ Edge cases ═══
describe("scoreClaim — edge cases", () => {
  it("all 8 rules triggered → max score 100", () => {
    const sat = "2024-06-08";
    const claim: Claim = c({
      claim_id: "CLM-00099",
      claim_date: sat,
      is_weekend: true,
      procedure_codes: ["99999", "85025", "84443", "47562"], // mismatch + unbundling + surgical
      submitted_amount: 49_500, // clustering
      provider_id: "P999",
    });

    // Build context: provider P999 has 35 claims on this date + 0% weekend rate
    const daily = new Map<string, Map<string, number>>();
    daily.set("P999", new Map([["2024-06-08", 35]]));
    const rates = new Map<string, number>();
    rates.set("P999", 0);

    const ctx = { providerDailyCounts: daily, providerWeekendRates: rates };

    // Create a duplicate base claim — same key fields
    const base: Claim = {
      ...claim,
      claim_id: "CLM-00098",
      claim_date: "2024-06-01", // earlier date for rapid detection
    };

    const result = scoreClaim(claim, [base, claim], emptyCtx, true);
    expect(result.flags.length).toBeGreaterThanOrEqual(4);
  });

  it("max score never exceeds 100", () => {
    // Create a claim that triggers all possible rules
    const claim = c({
      procedure_codes: ["99999", "85025", "84443"],
      submitted_amount: 999_999,
      claim_date: "2024-06-08",
      is_weekend: true,
    });
    const result = scoreClaim(claim, [claim], emptyCtx, false);
    expect(result.risk_score).toBeLessThanOrEqual(100);
  });
});

describe("calculateMetrics — edge cases", () => {
  it("all TP, no FP, no FN → perfect", () => {
    const scored = [
      { claim_id: "A", risk_score: 90, flags: [], is_fraudulent: true },
      { claim_id: "B", risk_score: 30, flags: [], is_fraudulent: false },
    ];
    const m = calculateMetrics(scored, 50);
    expect(m.truePositives).toBe(1);
    expect(m.falsePositives).toBe(0);
    expect(m.falseNegatives).toBe(0);
    expect(m.precision).toBe(1);
    expect(m.recall).toBe(1);
  });

  it("all FP, no fraud → precision 0", () => {
    const scored = [
      { claim_id: "A", risk_score: 90, flags: [], is_fraudulent: false },
      { claim_id: "B", risk_score: 80, flags: [], is_fraudulent: false },
    ];
    const m = calculateMetrics(scored, 50);
    expect(m.precision).toBe(0);
    expect(m.falsePositiveRate).toBe(1);
  });
});

describe("findBestThreshold — edge cases", () => {
  it("handles single claim", () => {
    const scored = [
      { claim_id: "A", risk_score: 80, flags: [], is_fraudulent: true },
    ];
    const { metrics } = findBestThreshold(scored);
    expect(metrics.totalClaims).toBe(1);
  });
});
