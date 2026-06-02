import type { Claim, Rule, RuleContext, RuleResult } from "../types";

/** Maximum plausible claims a single provider can submit in one day. */
const MAX_DAILY_CLAIMS = 30;

/**
 * Detects providers submitting an implausibly high number of claims
 * in a single day — potential phantom billing for services not rendered.
 */
export const phantomBillingRule: Rule = {
  name: "Phantom Billing",
  severity: 5,

  detect(claim, _allClaims, ctx): RuleResult {
    const daily = ctx.providerDailyCounts.get(claim.provider_id);
    if (!daily) return { triggered: false, evidence: null };

    const count = daily.get(claim.claim_date) ?? 0;

    if (count > MAX_DAILY_CLAIMS) {
      return {
        triggered: true,
        evidence: `Provider ${claim.provider_name} (${claim.provider_id}) submitted ${count} claims on ${claim.claim_date} — exceeds daily maximum of ${MAX_DAILY_CLAIMS}`,
      };
    }

    return { triggered: false, evidence: null };
  },
};
