import type { ScoredClaim, MetricsReport } from "../types";

/**
 * Calculates precision, recall, and FPR at a given risk-score threshold.
 *
 * @param scored — array of scored claims with ground-truth labels
 * @param threshold — risk score above which a claim is classified as fraud (0–100)
 * @returns metrics report with TP, FP, FN counts and derived rates
 */
export function calculateMetrics(
  scored: ScoredClaim[],
  threshold = 40,
): MetricsReport {
  const actualFraud = scored.filter((c) => c.is_fraudulent);
  const detectedAsFraud = scored.filter((c) => c.risk_score >= threshold);

  const tp = detectedAsFraud.filter((c) => c.is_fraudulent).length;
  const fp = detectedAsFraud.filter((c) => !c.is_fraudulent).length;
  const fn = actualFraud.filter((c) => c.risk_score < threshold).length;
  const negatives = scored.length - actualFraud.length;

  return {
    totalClaims: scored.length,
    actualFraud: actualFraud.length,
    detectedFraud: detectedAsFraud.length,
    truePositives: tp,
    falsePositives: fp,
    falseNegatives: fn,
    precision: tp + fp > 0 ? +(tp / (tp + fp)).toFixed(4) : 0,
    recall: actualFraud.length > 0 ? +(tp / actualFraud.length).toFixed(4) : 0,
    falsePositiveRate: negatives > 0 ? +(fp / negatives).toFixed(4) : 0,
    threshold,
  };
}

/**
 * Searches for the optimal risk-score threshold that maximizes F1
 * while satisfying recall ≥ 70% and FPR ≤ 20%.
 *
 * @param scored — array of scored claims
 * @returns the best threshold and its corresponding metrics
 */
export function findBestThreshold(scored: ScoredClaim[]): {
  threshold: number;
  metrics: MetricsReport;
} {
  let bestT = 40;
  let bestM = calculateMetrics(scored, bestT);

  const f1 = (m: MetricsReport) =>
    m.precision + m.recall > 0
      ? (2 * m.precision * m.recall) / (m.precision + m.recall)
      : 0;

  for (let t = 5; t <= 90; t += 5) {
    const m = calculateMetrics(scored, t);
    if (m.recall >= 0.7 && m.falsePositiveRate <= 0.2 && f1(m) > f1(bestM)) {
      bestT = t;
      bestM = m;
    }
  }

  return { threshold: bestT, metrics: bestM };
}
