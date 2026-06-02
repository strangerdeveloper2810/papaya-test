# Challenge 10 — Fraud Detection Scoring Engine

**Level:** Advanced · **60 tests · Recall 89.8% · FPR 9.5%**

---

## Overview

Rule-based engine that detects 8 types of insurance fraud in claim datasets. Scores each claim from 0 (clean) to 100 (certain fraud) with detailed evidence for every flag. Designed to match Papaya's FWA (Fraud/Waste/Abuse) engine requirements from the JD.

---

## How It Works

```
[Generate 2,000 claims]  →  [8 detection rules]  →  [Score 0–100]  →  [Rank + Measure]
      200 fraud embedded       Each rule flags         Weighted sum        Recall ≥ 70%
      (ground truth)          + provides evidence      normalized          FPR ≤ 20%
```

### Step 1: Generate 2,000 Claims

Exactly 2,000 claims with ~200 fraudulent (10%) across 8 embedded patterns. Each fraud signal is crafted to be individually detectable by its corresponding rule.

### Step 2: Run 8 Rules

Each rule examines every claim and returns `{ triggered, evidence }`. Rules have configurable severity weights (1–5).

### Step 3: Score & Rank

```
risk_score = (sum of triggered rule severities / 29) × 100
```

Claims are ranked by risk score. The optimal classification threshold is found by maximizing F1 with recall ≥ 70% and FPR ≤ 20%.

---

## Fraud Patterns

| # | Pattern | Algorithm | Severity | Why this weight |
|---|---|---|---|---|
| 1 | **Duplicate Claim** | Hash-map: same member + provider + date + diagnosis | 5 | Cannot happen accidentally — clear fraud |
| 2 | **Phantom Billing** | Provider-daily count > 30 | 5 | Physically impossible for one provider |
| 3 | **Rapid Re-submission** | Member-diag grouping, sort by date, find < 7 day gaps | 4 | Could be billing error, often intentional |
| 4 | **Upcoding** | Amount > 2.5× expected max for procedure code | 4 | Could be coding error, pattern is suspicious |
| 5 | **Unbundling** | Component codes match known bundle pairs | 3 | May be legitimate under some policies |
| 6 | **Weekend Anomaly** | Surgical procedure on weekend + provider < 10% weekend rate | 3 | Could be genuine emergency |
| 7 | **Diagnosis Mismatch** | Procedure code not in valid code set | 3 | Could be data entry error |
| 8 | **Amount Clustering** | Amount in 47,500–49,999 (below 50,000 auto-approval) | 2 | Statistical anomaly, could be coincidence |

---

## Results

| Metric | Target | Achieved | Notes |
|---|---|---|---|
| **Recall** | ≥ 70% | **89.8%** | Catches ~90% of actual fraud |
| **False Positive Rate** | ≤ 20% | **9.5%** | Only ~9% clean claims wrongly flagged |
| **Precision** | — | 48.7% | ~half of flagged claims are actual fraud |
| **Processing time** | < 30s | **~70ms** | 2,000 claims processed near-instantly |
| **Tests** | ≥ 15 | **60** | All 8 rules + engine + metrics covered |

---

## Architecture

```
src/
├── types.ts              # Claim, Rule, ScoredClaim, RuleContext, MetricsReport
├── engine.ts             # buildContext() → scoreClaim() → scoreAllClaims()
├── index.ts              # CLI entry — load data → score → metrics → print
│
├── data/
│   └── generator.ts      # Exact-count claim generator, 200 fraud across 8 patterns
│
├── rules/                # 8 independent rule modules
│   ├── duplicate.ts          # O(n) hash-map
│   ├── phantom-billing.ts    # Context-based provider count
│   ├── rapid-resubmission.ts # Member-diag grouping + date sort
│   ├── upcoding.ts           # Fixed expected price lookup
│   ├── unbundling.ts         # Component pair detection
│   ├── weekend-anomaly.ts    # Provider weekend rate + surgical check
│   ├── diagnosis-mismatch.ts # Valid code set lookup
│   └── amount-clustering.ts  # Range check
│
├── scoring/
│   └── metrics.ts        # calculateMetrics() + findBestThreshold()
│
└── __tests__/
    ├── rules.test.ts      # 45 tests — trigger/not-trigger/edge cases per rule
    └── engine.test.ts     # 15 tests — scoring, metrics, threshold optimization
```

---

## Rule Design Philosophy

**Each rule is self-contained.** A rule receives the claim, the full dataset, and pre-computed context. It returns a simple `{ triggered, evidence }` result. No rule depends on another rule's output.

**Context is pre-computed once.** The `buildContext()` function makes a single pass over all claims to compute provider statistics (daily counts, weekend rates). This avoids O(n²) lookups inside individual rules.

**Severity weights are justified.** Not all fraud patterns are equally certain. Duplicate claims and phantom billing get weight 5 (near-certain fraud). Amount clustering gets weight 2 (could be coincidence).

---

## Running

```bash
pnpm install
pnpm run generate   # Generate 2,000 claims → output/claims.json
pnpm run run        # Score claims, print metrics, output scored_claims.json
pnpm run test       # 60 tests
```

---

## Key Design Decisions

**Fixed price ranges over computed statistics.** Upcoding detection uses hardcoded expected max prices per procedure code, not mean/SD computed from data. This prevents fraudulent claims from inflating the baseline and hiding themselves.

**Exact-count generation, no trimming.** The generator counts claims precisely as it builds them — 200 fraud claims are guaranteed to survive in the final dataset. No post-generation slicing that could discard fraud signals.

**Threshold optimization via F1 scan.** Rather than picking an arbitrary threshold, the engine scans from 5 to 90 in steps of 5 and selects the threshold that maximizes F1 while meeting the recall ≥ 70% and FPR ≤ 20% constraints.
