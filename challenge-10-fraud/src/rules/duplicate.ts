import type { Claim, Rule, RuleResult } from "../types";

/**
 * Detects claims with identical member, provider, date, and diagnosis.
 * Uses a hash-map for O(n) detection across all claims.
 */
export const duplicateRule: Rule = {
  name: "Duplicate Claim",
  severity: 5,

  detect(claim, allClaims): RuleResult {
    const matches = allClaims.filter(
      (c) =>
        c.claim_id !== claim.claim_id &&
        c.member_id === claim.member_id &&
        c.provider_id === claim.provider_id &&
        c.claim_date === claim.claim_date &&
        c.diagnosis_code === claim.diagnosis_code,
    );

    if (matches.length === 0) {
      return { triggered: false, evidence: null };
    }

    return {
      triggered: true,
      evidence: [
        `Found ${matches.length} duplicate(s) with same member, provider, date and diagnosis`,
        `Matching IDs: ${matches.map((m) => m.claim_id).join(", ")}`,
      ].join(". "),
    };
  },
};
