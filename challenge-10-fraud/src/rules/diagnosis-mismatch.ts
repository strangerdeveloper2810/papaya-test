import type { Claim, Rule, RuleResult } from "../types";

/**
 * All valid procedure codes known to the system.
 * Any code NOT in this set is considered mismatched/non-existent.
 */
const VALID_CODES = new Set([
  "99213", "99214", "99203", "99244", "99245",
  "47562", "49505", "43239",
  "85025", "80053", "84443",
  "71045", "74177", "72148",
  "D0120", "D1110", "D2751",
]);

/**
 * Detects claims with procedure codes that don't exist in the standard
 * coding system — either data entry errors or intentional fabrication.
 */
export const diagnosisMismatchRule: Rule = {
  name: "Diagnosis-Procedure Mismatch",
  severity: 3,

  detect(claim): RuleResult {
    const invalid = claim.procedure_codes.filter((c) => !VALID_CODES.has(c));

    if (invalid.length > 0) {
      return {
        triggered: true,
        evidence: `Procedure code(s) ${invalid.join(", ")} are not recognized in the standard coding system`,
      };
    }

    return { triggered: false, evidence: null };
  },
};
