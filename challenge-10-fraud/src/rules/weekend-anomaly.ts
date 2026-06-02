import type { Claim, Rule, RuleContext, RuleResult } from "../types";

/** Procedure codes classified as surgical. */
const SURGICAL_CODES = new Set(["47562", "49505", "43239"]);

/**
 * If a provider has very low historical weekend volume (< 10%),
 * any surgical procedure on a weekend is anomalous.
 */
const LOW_WEEKEND_THRESHOLD = 0.10;

/**
 * Detects surgical procedures performed on weekends by providers
 * who rarely work weekends — unusual pattern suggesting potential fraud.
 */
export const weekendAnomalyRule: Rule = {
  name: "Weekend Anomaly",
  severity: 3,

  detect(claim, _allClaims, ctx): RuleResult {
    if (!claim.is_weekend) return { triggered: false, evidence: null };

    const isSurgical = claim.procedure_codes.some((c) => SURGICAL_CODES.has(c));
    if (!isSurgical) return { triggered: false, evidence: null };

    const rate = ctx.providerWeekendRates.get(claim.provider_id) ?? 0;

    if (rate < LOW_WEEKEND_THRESHOLD) {
      return {
        triggered: true,
        evidence: `Provider ${claim.provider_name} has ${(rate * 100).toFixed(1)}% weekend volume (< ${LOW_WEEKEND_THRESHOLD * 100}%), yet performed surgical procedure on ${claim.claim_date} (weekend)`,
      };
    }

    return { triggered: false, evidence: null };
  },
};
