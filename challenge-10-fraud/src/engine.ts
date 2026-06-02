import type { Claim, Rule, RuleContext, ScoredClaim } from "./types";
import { duplicateRule } from "./rules/duplicate";
import { rapidResubmissionRule } from "./rules/rapid-resubmission";
import { upcodingRule } from "./rules/upcoding";
import { unbundlingRule } from "./rules/unbundling";
import { phantomBillingRule } from "./rules/phantom-billing";
import { weekendAnomalyRule } from "./rules/weekend-anomaly";
import { diagnosisMismatchRule } from "./rules/diagnosis-mismatch";
import { amountClusteringRule } from "./rules/amount-clustering";

/** All detection rules, ordered by severity. */
const RULES: Rule[] = [
  duplicateRule,
  phantomBillingRule,
  rapidResubmissionRule,
  upcodingRule,
  unbundlingRule,
  weekendAnomalyRule,
  diagnosisMismatchRule,
  amountClusteringRule,
];

/** Maximum possible severity sum — used for score normalization. */
const MAX_POSSIBLE = RULES.reduce((s, r) => s + r.severity, 0);

/**
 * Builds the shared RuleContext from the full claims dataset.
 * Pre-computes provider statistics to avoid O(n²) lookups per rule.
 *
 * @param claims — all claims in the dataset
 * @returns context object with provider daily counts and weekend rates
 */
function buildContext(claims: Claim[]): RuleContext {
  // Provider daily counts: provider_id → date → count
  const providerDailyCounts = new Map<string, Map<string, number>>();
  // Provider weekend stats: provider_id → { total, weekend }
  const providerWeekend = new Map<string, { total: number; weekend: number }>();

  for (const c of claims) {
    // Daily counts
    if (!providerDailyCounts.has(c.provider_id)) {
      providerDailyCounts.set(c.provider_id, new Map());
    }
    const daily = providerDailyCounts.get(c.provider_id)!;
    daily.set(c.claim_date, (daily.get(c.claim_date) ?? 0) + 1);

    // Weekend stats
    if (!providerWeekend.has(c.provider_id)) {
      providerWeekend.set(c.provider_id, { total: 0, weekend: 0 });
    }
    const stats = providerWeekend.get(c.provider_id)!;
    stats.total++;
    if (c.is_weekend) stats.weekend++;
  }

  // Compute weekend rates
  const providerWeekendRates = new Map<string, number>();
  for (const [id, stats] of providerWeekend) {
    providerWeekendRates.set(
      id,
      stats.total > 0 ? stats.weekend / stats.total : 0,
    );
  }

  return { providerDailyCounts, providerWeekendRates };
}

/**
 * Scores a single claim against all 8 fraud detection rules.
 *
 * @param claim — the claim to score
 * @param allClaims — full claims dataset (for context-dependent rules)
 * @param ctx — pre-computed rule context
 * @param isFraudulent — ground-truth label from data generation
 * @returns scored claim with risk score, flags, and ground-truth label
 */
export function scoreClaim(
  claim: Claim,
  allClaims: Claim[],
  ctx: RuleContext,
  isFraudulent: boolean,
): ScoredClaim {
  const flags = [];
  let weightedSum = 0;

  for (const rule of RULES) {
    const result = rule.detect(claim, allClaims, ctx);
    if (result.triggered) {
      flags.push({
        rule: rule.name,
        severity: rule.severity,
        evidence: result.evidence!,
      });
      weightedSum += rule.severity;
    }
  }

  const riskScore = +(weightedSum / MAX_POSSIBLE * 100).toFixed(1);

  return {
    claim_id: claim.claim_id,
    risk_score: riskScore,
    flags,
    is_fraudulent: isFraudulent,
  };
}

/**
 * Scores all claims against all fraud detection rules.
 *
 * @param claims — all claims to score
 * @param fraudulentIds — Set of claim IDs known to be fraudulent (ground truth)
 * @returns array of scored claims, NOT sorted
 */
export function scoreAllClaims(
  claims: Claim[],
  fraudulentIds: Set<string>,
): ScoredClaim[] {
  const ctx = buildContext(claims);
  return claims.map((c) =>
    scoreClaim(c, claims, ctx, fraudulentIds.has(c.claim_id)),
  );
}
