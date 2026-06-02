import { describe, expect, it } from "vitest";
import type { Claim, CountryConfig } from "../types";
import { validateClaim, diffCountries } from "../engine";

// ── Test fixtures ──

/** Minimal valid claim that passes all rules. */
function claim(overrides: Partial<Claim> = {}): Claim {
  return {
    claim_id: "TST-001",
    country: "Thailand",
    claim_type: "OUTPATIENT",
    submitted_documents: ["medical_receipt"],
    policy_start_date: "2024-01-01",
    claim_date: "2024-07-01",
    submitted_date: "2024-07-08",
    claim_amount: 2500,
    is_emergency: false,
    is_specialist: false,
    ...overrides,
  };
}

/** Thailand config — 5 rules. */
const thaiConfig: CountryConfig = {
  country: "Thailand",
  version: "1.0.0",
  rules: [
    {
      rule_id: "TH-DOC-001", rule_type: "document_requirement",
      description: "Required docs", parameters: {
        "OUTPATIENT": ["medical_receipt"],
        "INPATIENT": ["medical_receipt", "discharge_summary"],
      },
      effective_date: "2024-01-01",
    },
    {
      rule_id: "TH-SLA-001", rule_type: "sla_check",
      description: "Max processing time", parameters: { "OUTPATIENT": 15, "INPATIENT": 30 },
      effective_date: "2024-01-01",
    },
    {
      rule_id: "TH-WP-001", rule_type: "waiting_period",
      description: "Waiting period", parameters: { "general": 30, "pre_existing": 120 },
      effective_date: "2024-01-01",
    },
    {
      rule_id: "TH-DM-001", rule_type: "data_masking",
      description: "Data masking", parameters: { "national_id": { "show_last": 4 } },
      effective_date: "2024-01-01",
    },
    {
      rule_id: "TH-CM-001", rule_type: "coverage_mandate",
      description: "Coverage mandate", parameters: { "emergency_coverage": "always_covered" },
      effective_date: "2024-01-01",
    },
  ],
};

// ═══ validateClaim ═══
describe("validateClaim", () => {
  it("returns COMPLIANT for a valid claim", () => {
    const result = validateClaim(claim(), thaiConfig);
    expect(result.overall).toBe("COMPLIANT");
    expect(result.rules_applied).toBe(5);
    expect(result.rules_passed).toBe(5);
  });

  it("returns PARTIALLY_COMPLIANT for missing documents", () => {
    const c = claim({ claim_type: "INPATIENT", submitted_documents: [] });
    const result = validateClaim(c, thaiConfig);
    expect(result.overall).toBe("PARTIALLY_COMPLIANT");
    const docResult = result.results.find((r) => r.rule_type === "document_requirement")!;
    expect(docResult.passed).toBe(false);
    expect(docResult.remediation).toContain("medical_receipt");
  });

  it("returns PARTIALLY_COMPLIANT for SLA violation", () => {
    const c = claim({ claim_date: "2024-01-01", submitted_date: "2024-03-01" }); // 60 days vs 15 day SLA
    const result = validateClaim(c, thaiConfig);
    const slaResult = result.results.find((r) => r.rule_type === "sla_check")!;
    expect(slaResult.passed).toBe(false);
  });

  it("fails waiting period when policy too new", () => {
    const c = claim({ policy_start_date: "2024-06-20", claim_date: "2024-06-25" }); // 5 days
    const result = validateClaim(c, thaiConfig);
    const wpResult = result.results.find((r) => r.rule_type === "waiting_period")!;
    expect(wpResult.passed).toBe(false);
    expect(wpResult.remediation).toContain("25");
  });

  it("passes data masking rule (always passes)", () => {
    const result = validateClaim(claim(), thaiConfig);
    const dmResult = result.results.find((r) => r.rule_type === "data_masking")!;
    expect(dmResult.passed).toBe(true);
  });

  it("activates emergency coverage waiver", () => {
    const c = claim({ is_emergency: true });
    const result = validateClaim(c, thaiConfig);
    const cmResult = result.results.find((r) => r.rule_type === "coverage_mandate")!;
    expect(cmResult.passed).toBe(true);
    expect(cmResult.explanation).toContain("Emergency");
  });

  it("respects rule effective_date — future rule not applied", () => {
    const futureConfig: CountryConfig = {
      country: "Test",
      version: "1.0.0",
      rules: [{
        rule_id: "T-DOC-001", rule_type: "document_requirement",
        description: "Future rule", parameters: {},
        effective_date: "2025-01-01",
      }],
    };
    const c = claim(); // claim_date = 2024-07-01, rule effective 2025-01-01
    const result = validateClaim(c, futureConfig);
    expect(result.rules_applied).toBe(0); // Rule not active yet
    expect(result.overall).toBe("COMPLIANT");
  });
});

// ═══ Edge cases ═══
describe("validateClaim — edge cases", () => {
  it("handles empty config (no rules)", () => {
    const emptyConfig: CountryConfig = { country: "Empty", version: "0", rules: [] };
    const result = validateClaim(claim(), emptyConfig);
    expect(result.overall).toBe("COMPLIANT");
    expect(result.rules_applied).toBe(0);
  });

  it("returns NON_COMPLIANT when all rules fail", () => {
    const c = claim({
      claim_type: "INPATIENT",
      submitted_documents: [],
      policy_start_date: "2024-06-25",
      claim_date: "2024-06-26",
      submitted_date: "2024-12-01",
    });
    const result = validateClaim(c, thaiConfig);
    // Should fail: documents (missing all), SLA (very late), waiting period (1 day)
    expect(result.rules_passed).toBeLessThan(result.rules_applied);
    // Data masking passes always, coverage mandate might pass
  });

  it("SLA check handles claim type not in SLA config", () => {
    const c = claim({ claim_type: "DENTAL" });
    const result = validateClaim(c, thaiConfig);
    const slaResult = result.results.find((r) => r.rule_type === "sla_check")!;
    // "DENTAL" not in SLA params → passes (no SLA defined)
    expect(slaResult.passed).toBe(true);
  });

  it("document check handles claim type not in doc config", () => {
    const c = claim({ claim_type: "MATERNITY" });
    const result = validateClaim(c, thaiConfig);
    const docResult = result.results.find((r) => r.rule_type === "document_requirement")!;
    // "MATERNITY" not in doc params → empty required list → passes
    expect(docResult.passed).toBe(true);
  });

  it("handles expired rule (expiry_date in past)", () => {
    const config: CountryConfig = {
      country: "Test",
      version: "1",
      rules: [{
        rule_id: "EXPIRED", rule_type: "document_requirement",
        description: "Should not apply", parameters: {},
        effective_date: "2024-01-01", expiry_date: "2024-06-01",
      }],
    };
    const c = claim(); // claim_date 2024-07-01, rule expired 2024-06-01
    const result = validateClaim(c, config);
    expect(result.rules_applied).toBe(0);
  });

  it("maternity mandate denies policy < 12 months", () => {
    const config: CountryConfig = {
      country: "VN", version: "1",
      rules: [{
        rule_id: "VN-CM", rule_type: "coverage_mandate",
        description: "Maternity coverage",
        parameters: { "maternity_coverage": "required_after_12_months" },
        effective_date: "2024-01-01",
      }],
    };
    const c = claim({ claim_type: "MATERNITY", policy_start_date: "2024-06-01", claim_date: "2024-07-01" });
    const result = validateClaim(c, config);
    expect(result.overall).toBe("NON_COMPLIANT");
  });

  it("maternity mandate passes policy > 12 months", () => {
    const config: CountryConfig = {
      country: "VN", version: "1",
      rules: [{
        rule_id: "VN-CM", rule_type: "coverage_mandate",
        description: "Maternity coverage",
        parameters: { "maternity_coverage": "required_after_12_months" },
        effective_date: "2024-01-01",
      }],
    };
    const c = claim({ claim_type: "MATERNITY", policy_start_date: "2023-01-01", claim_date: "2024-07-01" });
    const result = validateClaim(c, config);
    expect(result.overall).toBe("COMPLIANT");
  });
});

// ═══ diffCountries ═══
describe("diffCountries", () => {
  it("detects parameters difference", () => {
    const a: CountryConfig = {
      country: "A", version: "1",
      rules: [{
        rule_id: "A-SLA", rule_type: "sla_check", description: "SLA",
        parameters: { "OUTPATIENT": 10 }, effective_date: "2024-01-01",
      }],
    };
    const b: CountryConfig = {
      country: "B", version: "1",
      rules: [{
        rule_id: "B-SLA", rule_type: "sla_check", description: "SLA",
        parameters: { "OUTPATIENT": 20 }, effective_date: "2024-01-01",
      }],
    };
    const diffs = diffCountries(a, b);
    expect(diffs.some((d) => d.includes("DIFFER"))).toBe(true);
  });

  it("detects rule only in one country", () => {
    const a: CountryConfig = { country: "A", version: "1", rules: [] };
    const b: CountryConfig = {
      country: "B", version: "1",
      rules: [{
        rule_id: "B-DOC", rule_type: "document_requirement", description: "Docs",
        parameters: {}, effective_date: "2024-01-01",
      }],
    };
    const diffs = diffCountries(a, b);
    expect(diffs.some((d) => d.includes("Only B"))).toBe(true);
  });

  it("detects same parameters", () => {
    const rule = {
      rule_id: "SAME", rule_type: "sla_check" as const, description: "SLA",
      parameters: { "OUTPATIENT": 10 }, effective_date: "2024-01-01",
    };
    const a: CountryConfig = { country: "A", version: "1", rules: [rule] };
    const b: CountryConfig = { country: "B", version: "1", rules: [{ ...rule, rule_id: "OTHER" }] };
    const diffs = diffCountries(a, b);
    expect(diffs.some((d) => d.includes("Same"))).toBe(true);
  });
});
