import type { Claim, Rule, RuleResult } from "../types";

const MAX_DAYS = 7;

/**
 * Detects when the same member submits a claim for the same diagnosis
 * within 7 days of a prior claim — potential duplicate billing.
 */
export const rapidResubmissionRule: Rule = {
  name: "Rapid Re-submission",
  severity: 4,

  detect(claim, allClaims): RuleResult {
    const claimTs = new Date(claim.claim_date).getTime();

    const recent = allClaims.find((c) => {
      if (c.claim_id === claim.claim_id) return false;
      if (c.member_id !== claim.member_id) return false;
      if (c.diagnosis_code !== claim.diagnosis_code) return false;
      const diffDays = (claimTs - new Date(c.claim_date).getTime()) / 86_400_000;
      return diffDays > 0 && diffDays <= MAX_DAYS;
    });

    if (!recent) {
      return { triggered: false, evidence: null };
    }

    const diff = Math.round(
      (claimTs - new Date(recent.claim_date).getTime()) / 86_400_000,
    );

    return {
      triggered: true,
      evidence: `Same member (${claim.member_id}) re-submitted diagnosis ${claim.diagnosis_code} within ${diff} day(s) of claim ${recent.claim_id}`,
    };
  },
};
