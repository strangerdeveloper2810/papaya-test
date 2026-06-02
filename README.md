# Papaya Full-Stack Engineer — Technical Assessment

**Candidate:** Nguyễn Hải Trinh  
**Date:** June 2026  
**Contact:** n.haitrinh2810@gmail.com

---

## Structure

```
papaya-test/
├── logical-questions/            # Logical reasoning (9 questions, 3 levels)
├── challenge-09-dashboard/       # Interactive claims analytics dashboard
├── challenge-10-fraud/           # Fraud detection scoring engine
├── challenge-12-regulatory/      # Multi-country regulatory rule engine
└── README.md
```

---

## Logical Questions

Answered 9 questions across 3 levels: Khởi động (Q1, Q2, Q10, Q11), Trung cấp (Q6, Q7), Chuyên sâu (Q12, Q14, Q15). Q9 skipped — requires live verbal answer at interview.

See: [logical-questions/answers.md](logical-questions/answers.md)

---

## Challenge 09 — Claims Analytics Dashboard

**Level:** Intermediate · **Live:** *(deploy pending)*

### What it does

Interactive dashboard for insurance operations to monitor 5,000 claims across 3 SEA countries.

### Technical highlights

- **React 19 + TypeScript + Vite** — App Router pattern with Suspense data loading
- **ECharts 6** — Tree-shakeable via `echarts/core`, 6 chart types (donut, line, horizontal bar ×2, histogram, grouped bar)
- **5 KPI cards** — Total claims, approval rate, avg processing time, total approved, avg amount
- **Global filters** — Date range, claim type, insurer, country, status — synchronized across all visuals
- **Drill-down** — Click diagnosis bar → table with matching claims
- **Sortable data table** — Paginated, CSV export, debounced search across 5 fields
- **Responsive** — Desktop + tablet, mobile-friendly stacking
- **Loading UX** — Skeleton UI with Suspense fallback

### Architecture

```
src/
├── constants/      # No magic values — color palette, chart config, filter defaults
├── helpers/        # Pure functions + JSDoc — format, stats, chart-data, chart-options, filters
├── charts/         # ECharts wrapper — setup, useECharts hook, ChartContainer
├── components/     # Card, ChartRow, PageTitle, Filters, KPICards, DataTable, DrillDownTable, LoadingFallback
├── hooks/          # useDebounce
├── App.tsx         # Orchestration only — 120 lines
└── test/           # 58 tests — helpers (35), components (23)
```

### Run

```bash
cd challenge-09-dashboard
pnpm install
pnpm run dev        # http://localhost:5173
pnpm run test       # 58 tests
pnpm run generate   # Regenerate claims.csv
```

---

## Challenge 10 — Fraud Detection Scoring Engine

**Level:** Advanced · **60 tests · Recall 89.8% · FPR 9.5%**

### What it does

Rule-based engine that scores 2,000 insurance claims for fraud risk (0–100). Designed to match Papaya's FWA (Fraud/Waste/Abuse) requirements.

### 8 Fraud Patterns Detected

| # | Pattern | Detection Algorithm | Severity |
|---|---|---|---|
| 1 | Duplicate claims | Hash-map O(n) — same member + provider + date + diagnosis | 5 |
| 2 | Rapid re-submission | Member-diag grouping + date sort — within 7 days | 4 |
| 3 | Upcoding | Fixed expected price ranges — amount > 2.5× threshold | 4 |
| 4 | Unbundling | Component pair detection — known bundle mappings | 3 |
| 5 | Phantom billing | Provider-daily count — >30 claims/day | 5 |
| 6 | Weekend surgical anomaly | Provider weekend rate < 10% + surgical procedure | 3 |
| 7 | Diagnosis-procedure mismatch | Valid code set lookup — non-existent codes | 3 |
| 8 | Amount clustering | Range check — 47,500–49,999 (below auto-approval) | 2 |

### Scoring

```
risk_score = (sum of triggered rule severities / 29) × 100
```

Threshold optimization via F1 maximization with recall ≥ 70% and FPR ≤ 20% constraints.

### Results

| Metric | Target | Achieved |
|---|---|---|
| Recall | ≥ 70% | **89.8%** |
| False Positive Rate | ≤ 20% | **9.5%** |
| Precision | — | 48.7% |
| Processing time | < 30s | **~70ms** |

### Architecture

```
src/
├── types.ts              # Claim, Rule, ScoredClaim, MetricsReport
├── engine.ts             # Context builder + claim scorer
├── data/generator.ts     # Exact-count claim generator (200 fraud in 2,000 claims)
├── rules/                # 8 independent rule modules
├── scoring/metrics.ts    # calculateMetrics + findBestThreshold
└── __tests__/
    ├── rules.test.ts     # 45 tests — all 8 rules + comprehensive edge cases
    └── engine.test.ts    # 15 tests — scoring, metrics, thresholds
```

### Run

```bash
cd challenge-10-fraud
pnpm install
pnpm run generate   # Generate 2,000 claims
pnpm run run        # Score claims + print metrics
pnpm run test       # 60 tests
```

---

## Challenge 12 — Multi-Country Regulatory Rule Engine

**Level:** Advanced · **17 tests**

### What it does

Config-driven engine validating claims against country-specific insurance regulations. Rules are JSON configuration — adding a 4th country requires zero code changes.

### Countries & Rule Types

| Country | Document Requirements | SLA | Waiting Period | Data Masking | Coverage Mandate |
|---|---|---|---|---|---|
| **Thailand** | Receipt (outpatient), +discharge (inpatient) | 15d OP / 30d IP | 30d gen / 120d pre-ex | National ID — last 4 digits | Emergency always covered |
| **Vietnam** | +ID card copy for all types | 10d all types | 30d gen / 365d pre-ex | Full name — initials only | Maternity after 12 months |
| **Hong Kong** | +Referral letter (specialist) | 20d all types | 60d gen / 180d pre-ex | HKID — first letter + last digit | Mental health parity |

### Key Features

- **5 rule types** — document_requirement, sla_check, waiting_period, data_masking, coverage_mandate
- **Rule versioning** — effective_date + expiry_date, engine applies only active rules
- **Country diff** — Compare any two countries' regulations side-by-side
- **15 test claims** — 5 per country, covering COMPLIANT, PARTIALLY_COMPLIANT, and NON_COMPLIANT
- **Zero-code 4th country** — Demo: Singapore added as config file only

### Architecture

```
src/
├── types.ts          # CountryConfig, Claim, RuleResult, ValidationReport
├── engine.ts         # 5 rule handlers + validateClaim + diffCountries
└── __tests__/
    └── engine.test.ts  # 17 tests — all rule types + versioning + edge cases
config/
├── thailand.json     # 5 rules
├── vietnam.json      # 5 rules
├── hongkong.json     # 5 rules
└── singapore.json    # Demo 4th country
test-data/
└── test-claims.json  # 15 claims
```

### Run

```bash
cd challenge-12-regulatory
pnpm install
pnpm run test       # 17 tests
pnpm run run        # Validate all 15 claims
```

---

## About the Approach

**3 challenges, 3 dimensions:**

- **09 Dashboard** → Frontend craftsmanship, data visualization, UX
- **10 Fraud Engine** → Backend algorithm, rule-based detection, metrics optimization
- **12 Regulatory Engine** → Architecture design, config-driven systems, multi-tenant thinking

Together they demonstrate the full-stack capability required for Papaya's role: TypeScript across frontend and backend, domain understanding of insurance, and the ability to build production-ready systems with AI assistance (Claude Code).

**AI tools used:** Claude Code throughout all 3 challenges for code generation, architecture, testing, and debugging.
