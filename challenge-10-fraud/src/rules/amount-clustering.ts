import type { Claim, Rule, RuleResult } from "../types";

/** Auto-approval threshold — claims below this are not manually reviewed. */
const AUTO_APPROVAL_THRESHOLD = 50_000;
/** 5% below threshold — clustering zone. */
const CLUSTER_LOWER = 47_500;

/**
 * Detects claim amounts clustered just below the auto-approval threshold.
 * This pattern suggests providers intentionally pricing to avoid manual review.
 */
export const amountClusteringRule: Rule = {
  name: "Amount Clustering",
  severity: 2,

  detect(claim): RuleResult {
    if (
      claim.submitted_amount >= CLUSTER_LOWER &&
      claim.submitted_amount < AUTO_APPROVAL_THRESHOLD
    ) {
      return {
        triggered: true,
        evidence: `Amount ${claim.submitted_amount.toLocaleString()} falls within ${((1 - CLUSTER_LOWER / AUTO_APPROVAL_THRESHOLD) * 100).toFixed(0)}% below auto-approval threshold (${AUTO_APPROVAL_THRESHOLD.toLocaleString()}) — potential avoidance of manual review`,
      };
    }

    return { triggered: false, evidence: null };
  },
};
