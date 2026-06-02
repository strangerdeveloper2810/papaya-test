import { describe, expect, it } from "vitest";
import type { Claim, RuleContext } from "../types";
import { duplicateRule } from "../rules/duplicate";
import { rapidResubmissionRule } from "../rules/rapid-resubmission";
import { upcodingRule } from "../rules/upcoding";
import { unbundlingRule } from "../rules/unbundling";
import { phantomBillingRule } from "../rules/phantom-billing";
import { weekendAnomalyRule } from "../rules/weekend-anomaly";
import { diagnosisMismatchRule } from "../rules/diagnosis-mismatch";
import { amountClusteringRule } from "../rules/amount-clustering";

/** Creates a minimal claim for rule testing. */
function c(overrides: Partial<Claim> = {}): Claim {
  const d = new Date("2024-06-15");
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
    is_weekend: d.getDay() === 0 || d.getDay() === 6,
    ...overrides,
  };
}

const emptyCtx: RuleContext = {
  providerDailyCounts: new Map(),
  providerWeekendRates: new Map(),
};

// ═══ Duplicate ═══
describe("duplicateRule", () => {
  it("detects two claims with same key fields", () => {
    const base = c();
    const dup = c({ claim_id: "CLM-00002" });
    expect(duplicateRule.detect(dup, [base, dup], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger when key fields differ", () => {
    const base = c();
    const diff = c({ claim_id: "CLM-00002", member_id: "M9999" });
    expect(duplicateRule.detect(diff, [base, diff], emptyCtx).triggered).toBe(false);
  });

  it("does not self-trigger", () => {
    const claim = c();
    expect(duplicateRule.detect(claim, [claim], emptyCtx).triggered).toBe(false);
  });

  it("evidence includes matching claim IDs", () => {
    const base = c();
    const dup = c({ claim_id: "CLM-00002" });
    const result = duplicateRule.detect(dup, [base, dup], emptyCtx);
    expect(result.evidence).toContain("CLM-00001");
  });
});

// ═══ Rapid Re-submission ═══
describe("rapidResubmissionRule", () => {
  it("detects same member+diagnosis within 7 days", () => {
    const first = c({ claim_id: "CLM-00001", claim_date: "2024-06-01" });
    const second = c({ claim_id: "CLM-00002", claim_date: "2024-06-05" });
    expect(rapidResubmissionRule.detect(second, [first, second], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger after 7 days", () => {
    const first = c({ claim_id: "CLM-00001", claim_date: "2024-06-01" });
    const second = c({ claim_id: "CLM-00002", claim_date: "2024-06-10" });
    expect(rapidResubmissionRule.detect(second, [first, second], emptyCtx).triggered).toBe(false);
  });

  it("does not trigger for different diagnosis", () => {
    const first = c({ claim_id: "CLM-00001", diagnosis_code: "I10" });
    const second = c({ claim_id: "CLM-00002", diagnosis_code: "J06.9", claim_date: "2024-06-05" });
    expect(rapidResubmissionRule.detect(second, [first, second], emptyCtx).triggered).toBe(false);
  });
});

// ═══ Upcoding ═══
describe("upcodingRule", () => {
  it("detects amount > 2.5× expected max", () => {
    const claim = c({ procedure_codes: ["99213"], submitted_amount: 15_000 });
    // Expected max for 99213 = 4000, 2.5× = 10000, 15000 > 10000 → fraud
    expect(upcodingRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger for normal amounts", () => {
    const claim = c({ procedure_codes: ["99213"], submitted_amount: 2_500 });
    expect(upcodingRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });

  it("skips unknown procedure codes", () => {
    const claim = c({ procedure_codes: ["XXXXX"], submitted_amount: 999_999 });
    expect(upcodingRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });
});

// ═══ Unbundling ═══
describe("unbundlingRule", () => {
  it("detects component codes that should be bundled", () => {
    const claim = c({ procedure_codes: ["85025", "84443"], submitted_amount: 8_000 });
    expect(unbundlingRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger for single procedures", () => {
    const claim = c({ procedure_codes: ["85025"] });
    expect(unbundlingRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });

  it("does not trigger for unrelated procedure pairs", () => {
    const claim = c({ procedure_codes: ["99213", "D0120"] });
    expect(unbundlingRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });

  it("evidence mentions the correct bundled code", () => {
    const claim = c({ procedure_codes: ["85025", "84443"] });
    const result = unbundlingRule.detect(claim, [], emptyCtx);
    expect(result.evidence).toContain("80053");
  });
});

// ═══ Phantom Billing ═══
describe("phantomBillingRule", () => {
  function ctxWithCount(providerId: string, date: string, count: number): RuleContext {
    const daily = new Map<string, Map<string, number>>();
    const inner = new Map<string, number>();
    inner.set(date, count);
    daily.set(providerId, inner);
    return { providerDailyCounts: daily, providerWeekendRates: new Map() };
  }

  it("detects provider with >30 claims in one day", () => {
    const claim = c({ provider_id: "P001", claim_date: "2024-06-15" });
    const ctx = ctxWithCount("P001", "2024-06-15", 35);
    expect(phantomBillingRule.detect(claim, [], ctx).triggered).toBe(true);
  });

  it("does not trigger at exactly 30", () => {
    const claim = c({ provider_id: "P001", claim_date: "2024-06-15" });
    const ctx = ctxWithCount("P001", "2024-06-15", 30);
    expect(phantomBillingRule.detect(claim, [], ctx).triggered).toBe(false);
  });

  it("does not trigger when provider not in context", () => {
    const claim = c();
    expect(phantomBillingRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });
});

// ═══ Weekend Anomaly ═══
describe("weekendAnomalyRule", () => {
  function ctxWithWeekendRate(providerId: string, rate: number): RuleContext {
    const rates = new Map<string, number>();
    rates.set(providerId, rate);
    return { providerDailyCounts: new Map(), providerWeekendRates: rates };
  }

  const surgicalCode = "47562";

  it("detects surgical procedure on weekend from low-weekend provider", () => {
    const saturday = "2024-06-08"; // Saturday
    const claim = c({ claim_date: saturday, is_weekend: true, procedure_codes: [surgicalCode], provider_id: "P001" });
    const ctx = ctxWithWeekendRate("P001", 0.03); // 3%
    expect(weekendAnomalyRule.detect(claim, [], ctx).triggered).toBe(true);
  });

  it("does not trigger on weekday", () => {
    const weekday = "2024-06-12"; // Wednesday
    const claim = c({ claim_date: weekday, is_weekend: false, procedure_codes: [surgicalCode] });
    const ctx = ctxWithWeekendRate("P001", 0.03);
    expect(weekendAnomalyRule.detect(claim, [], ctx).triggered).toBe(false);
  });

  it("does not trigger for non-surgical procedures", () => {
    const saturday = "2024-06-08";
    const claim = c({ claim_date: saturday, is_weekend: true, procedure_codes: ["99213"], provider_id: "P001" });
    const ctx = ctxWithWeekendRate("P001", 0.03);
    expect(weekendAnomalyRule.detect(claim, [], ctx).triggered).toBe(false);
  });

  it("does not trigger if provider has high weekend rate", () => {
    const saturday = "2024-06-08";
    const claim = c({ claim_date: saturday, is_weekend: true, procedure_codes: [surgicalCode], provider_id: "P001" });
    const ctx = ctxWithWeekendRate("P001", 0.20); // 20%
    expect(weekendAnomalyRule.detect(claim, [], ctx).triggered).toBe(false);
  });
});

// ═══ Diagnosis-Procedure Mismatch ═══
describe("diagnosisMismatchRule", () => {
  it("detects non-existent procedure codes", () => {
    const claim = c({ procedure_codes: ["99999"] });
    expect(diagnosisMismatchRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger for valid procedure codes", () => {
    const claim = c({ procedure_codes: ["99213"] });
    expect(diagnosisMismatchRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });

  it("detects mix of valid and invalid codes", () => {
    const claim = c({ procedure_codes: ["99213", "88888"] });
    expect(diagnosisMismatchRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });
});

// ═══ Amount Clustering ═══
describe("amountClusteringRule", () => {
  it("detects amount just below auto-approval threshold", () => {
    const claim = c({ submitted_amount: 49_000 });
    expect(amountClusteringRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });

  it("detects amount at lower bound of clustering zone", () => {
    const claim = c({ submitted_amount: 47_500 });
    expect(amountClusteringRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger at threshold or above", () => {
    const claim = c({ submitted_amount: 50_000 });
    expect(amountClusteringRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });

  it("does not trigger well below clustering zone", () => {
    const claim = c({ submitted_amount: 25_000 });
    expect(amountClusteringRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });
});

// ═══════════════════════════════════════════════
// EDGE CASES
// ═══════════════════════════════════════════════

describe("duplicateRule — edge cases", () => {
  it("detects 3+ claims with same key", () => {
    const base = c();
    const dup2 = c({ claim_id: "CLM-00002" });
    const dup3 = c({ claim_id: "CLM-00003" });
    const all = [base, dup2, dup3];
    const result = duplicateRule.detect(dup3, all, emptyCtx);
    expect(result.triggered).toBe(true);
    expect(result.evidence).toContain("2 duplicate(s)");
  });
});

describe("rapidResubmissionRule — edge cases", () => {
  it("triggers at exactly 7 days", () => {
    const first = c({ claim_id: "CLM-00001", claim_date: "2024-06-01" });
    const second = c({ claim_id: "CLM-00002", claim_date: "2024-06-08" }); // +7d
    expect(rapidResubmissionRule.detect(second, [first, second], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger for different member", () => {
    const first = c({ claim_id: "CLM-00001", member_id: "M0001" });
    const second = c({ claim_id: "CLM-00002", member_id: "M0002", claim_date: "2024-06-05" });
    expect(rapidResubmissionRule.detect(second, [first, second], emptyCtx).triggered).toBe(false);
  });
});

describe("upcodingRule — edge cases", () => {
  it("triggers on exactly 2.5× threshold", () => {
    // Expected max for 99213 = 4000, 2.5× = 10000
    const claim = c({ procedure_codes: ["99213"], submitted_amount: 10_000.01 });
    expect(upcodingRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger at exactly 2.5× (boundary)", () => {
    const claim = c({ procedure_codes: ["99213"], submitted_amount: 10_000 });
    expect(upcodingRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });

  it("handles multiple procedure codes, first valid second upcoded", () => {
    const claim = c({ procedure_codes: ["99213", "47562"], submitted_amount: 150_000 });
    // 99213 max=4000, 2.5×=10000. 47562 max=45000, 2.5×=112500. 150000 > 112500 → trigger
    expect(upcodingRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });
});

describe("unbundlingRule — edge cases", () => {
  it("detects 3-component bundle", () => {
    // 3 components from bundle: 85025+84443 should be 80053
    const claim = c({ procedure_codes: ["85025", "84443", "99213"] });
    expect(unbundlingRule.detect(claim, [], emptyCtx).triggered).toBe(true);
  });

  it("single component from a bundle does not trigger", () => {
    const claim = c({ procedure_codes: ["85025"] });
    expect(unbundlingRule.detect(claim, [], emptyCtx).triggered).toBe(false);
  });
});

describe("phantomBillingRule — edge cases", () => {
  function ctxWithCount(pid: string, date: string, count: number): RuleContext {
    const daily = new Map<string, Map<string, number>>();
    const inner = new Map<string, number>();
    inner.set(date, count);
    daily.set(pid, inner);
    return { providerDailyCounts: daily, providerWeekendRates: new Map() };
  }

  it("triggers at 31 claims", () => {
    const claim = c({ provider_id: "P001", claim_date: "2024-06-15" });
    expect(phantomBillingRule.detect(claim, [], ctxWithCount("P001", "2024-06-15", 31)).triggered).toBe(true);
  });

  it("handles provider with claims on multiple dates", () => {
    const daily = new Map<string, Map<string, number>>();
    const inner = new Map<string, number>();
    inner.set("2024-06-15", 35);
    inner.set("2024-06-16", 5);
    daily.set("P001", inner);
    const ctx: RuleContext = { providerDailyCounts: daily, providerWeekendRates: new Map() };
    const claim = c({ provider_id: "P001", claim_date: "2024-06-15" });
    expect(phantomBillingRule.detect(claim, [], ctx).triggered).toBe(true);
  });
});

describe("weekendAnomalyRule — edge cases", () => {
  function ctxWithRate(pid: string, rate: number): RuleContext {
    const rates = new Map<string, number>();
    rates.set(pid, rate);
    return { providerDailyCounts: new Map(), providerWeekendRates: rates };
  }

  it("triggers at exactly 0% weekend rate", () => {
    const sat = "2024-06-08";
    const claim = c({ claim_date: sat, is_weekend: true, procedure_codes: ["47562"], provider_id: "P001" });
    expect(weekendAnomalyRule.detect(claim, [], ctxWithRate("P001", 0)).triggered).toBe(true);
  });

  it("does not trigger at exactly 10% (boundary)", () => {
    const sat = "2024-06-08";
    const claim = c({ claim_date: sat, is_weekend: true, procedure_codes: ["47562"], provider_id: "P001" });
    expect(weekendAnomalyRule.detect(claim, [], ctxWithRate("P001", 0.10)).triggered).toBe(false);
  });
});

describe("diagnosisMismatchRule — edge cases", () => {
  it("triggers when all codes are invalid", () => {
    const claim = c({ procedure_codes: ["99999", "88888"] });
    const result = diagnosisMismatchRule.detect(claim, [], emptyCtx);
    expect(result.triggered).toBe(true);
    expect(result.evidence).toContain("99999");
    expect(result.evidence).toContain("88888");
  });
});

describe("amountClusteringRule — edge cases", () => {
  it("triggers at exactly 47,500 (lower bound)", () => {
    expect(amountClusteringRule.detect(c({ submitted_amount: 47_500 }), [], emptyCtx).triggered).toBe(true);
  });

  it("triggers at exactly 49,999 (upper bound)", () => {
    expect(amountClusteringRule.detect(c({ submitted_amount: 49_999 }), [], emptyCtx).triggered).toBe(true);
  });

  it("does not trigger at exactly 47,499", () => {
    expect(amountClusteringRule.detect(c({ submitted_amount: 47_499 }), [], emptyCtx).triggered).toBe(false);
  });

  it("does not trigger at exactly 50,000", () => {
    expect(amountClusteringRule.detect(c({ submitted_amount: 50_000 }), [], emptyCtx).triggered).toBe(false);
  });
});
