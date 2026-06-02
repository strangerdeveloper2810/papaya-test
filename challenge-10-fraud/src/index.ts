import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Claim } from "./types";
import { scoreAllClaims } from "./engine";
import { calculateMetrics, findBestThreshold } from "./scoring/metrics";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, "../output/claims.json");

/**
 * Prints a formatted metrics report to the console.
 */
const printMetrics = (m: ReturnType<typeof calculateMetrics>, label: string): void => {
  console.log(`\n── ${label} ──`);
  console.log(`  Total Claims:       ${m.totalClaims.toLocaleString()}`);
  console.log(`  Actual Fraud:       ${m.actualFraud.toLocaleString()}`);
  console.log(`  Detected as Fraud:  ${m.detectedFraud.toLocaleString()}`);
  console.log(`  True Positives:     ${m.truePositives}`);
  console.log(`  False Positives:    ${m.falsePositives}`);
  console.log(`  False Negatives:    ${m.falseNegatives}`);
  console.log(`  Precision:          ${(m.precision * 100).toFixed(1)}%`);
  console.log(`  Recall:             ${(m.recall * 100).toFixed(1)}%`);
  console.log(`  False Positive Rate: ${(m.falsePositiveRate * 100).toFixed(1)}%`);
};

async function main(): Promise<void> {
  console.log("═══ Fraud Detection Scoring Engine ═══\n");

  if (!fs.existsSync(DATA_PATH)) {
    console.error(`Claims data not found at ${DATA_PATH}`);
    console.error("Run: pnpm run generate");
    process.exit(1);
  }

  const claims: Claim[] = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  const fraudulentIds = new Set(
    claims.filter((c) => c._fraud).map((c) => c.claim_id),
  );

  console.log(`Loaded ${claims.length.toLocaleString()} claims (${fraudulentIds.size} known fraudulent)\n`);

  // Score all claims
  const start = performance.now();
  const scored = scoreAllClaims(claims, fraudulentIds);
  const elapsed = (performance.now() - start).toFixed(0);
  console.log(`Scored ${scored.length} claims in ${elapsed}ms`);

  // Sort by risk score descending
  scored.sort((a, b) => b.risk_score - a.risk_score);

  // Top 20
  console.log("\n── Top 20 High-Risk Claims ──");
  for (const c of scored.slice(0, 20)) {
    const fraud = c.is_fraudulent ? "FRAUD" : "clean";
    console.log(`  ${c.claim_id} | Score: ${c.risk_score} | ${fraud} | ${c.flags.map((f) => f.rule).join(", ") || "none"}`);
  }

  // Metrics
  const defaultM = calculateMetrics(scored, 40);
  printMetrics(defaultM, "Metrics at Threshold 40");

  const { threshold, metrics } = findBestThreshold(scored);
  console.log(`\n── Optimized Threshold: ${threshold} ──`);
  printMetrics(metrics, "Best Metrics");

  const targetMet = metrics.recall >= 0.7 && metrics.falsePositiveRate <= 0.2;
  console.log(`\n🎯 Target (≥70% recall, ≤20% FPR): ${targetMet ? "✅ MET" : "❌ NOT MET"}`);

  // Write output
  const outPath = path.resolve(__dirname, "../output/scored_claims.json");
  fs.writeFileSync(outPath, JSON.stringify(scored, null, 2));
  console.log(`\nScored claims → ${outPath}`);
}

main().catch(console.error);
