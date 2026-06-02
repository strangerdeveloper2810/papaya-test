import type { Claim, Rule, RuleResult } from "../types";

/**
 * Expected maximum prices per procedure code (THB).
 * Any amount exceeding 2.5× the expected max is flagged as upcoding.
 */
const EXPECTED_MAX: Readonly<Record<string, number>> = {
  "99213": 4_000, "99214": 4_500, "99203": 3_500,
  "99244": 10_000, "99245": 12_000,
  "47562": 45_000, "49505": 50_000, "43239": 42_000,
  "85025": 2_000, "80053": 2_500, "84443": 1_800,
  "71045": 8_000, "74177": 9_000, "72148": 7_500,
  "D0120": 3_000, "D1110": 4_000, "D2751": 6_000,
};

const MULTIPLIER = 2.5;

/**
 * Detects claims with inflated amounts relative to the expected range
 * for the billed procedure code — a common fraud tactic.
 */
export const upcodingRule: Rule = {
  name: "Upcoding",
  severity: 4,

  detect(claim): RuleResult {
    for (const code of claim.procedure_codes) {
      const expectedMax = EXPECTED_MAX[code];
      if (!expectedMax) continue;

      const threshold = expectedMax * MULTIPLIER;

      if (claim.submitted_amount > threshold) {
        return {
          triggered: true,
          evidence: `Amount ${claim.submitted_amount.toLocaleString()} exceeds ${MULTIPLIER}× expected max (${expectedMax.toLocaleString()}) for procedure ${code} (threshold: ${threshold.toLocaleString()})`,
        };
      }
    }

    return { triggered: false, evidence: null };
  },
};
