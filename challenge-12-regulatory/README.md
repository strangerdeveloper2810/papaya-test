# Challenge 12 — Multi-Country Regulatory Rule Engine

**Level:** Advanced · **17 tests**

---

## Overview

Config-driven engine that validates insurance claims against country-specific regulations. Rules are JSON configuration files — adding a new country requires **zero code changes**.

Papaya operates across SEA (Thailand, Vietnam, Hong Kong), and each country has different insurance regulations. The same claim might be valid in Thailand but rejected in Vietnam due to different document requirements, waiting periods, or coverage mandates.

---

## How It Works

```
Claim → validateClaim(claim, countryConfig)
           ├── Document check: Are all required docs submitted?
           ├── SLA check: Was the claim submitted within the time limit?
           ├── Waiting period: Has the policy been active long enough?
           ├── Data masking: Are privacy rules configured? (always passes)
           └── Coverage mandate: Emergency? Maternity? Mental health?
           ↓
        ValidationReport { COMPLIANT | PARTIALLY_COMPLIANT | NON_COMPLIANT }
```

---

## 5 Rule Types

| Rule Type | What it validates | Example |
|---|---|---|
| `document_requirement` | Required documents per claim type | Vietnam: outpatient needs `medical_receipt` + `id_card_copy`. Thailand: just `medical_receipt` |
| `sla_check` | Maximum processing time in business days | Vietnam: 10 days for all types. Thailand: 15 outpatient / 30 inpatient |
| `waiting_period` | Days policy must be active before claiming | Hong Kong: 60 days general, 180 days pre-existing. Thailand: 30/120 |
| `data_masking` | Privacy rules for reports (always passes validation) | Thailand: mask national ID, show last 4 digits. Vietnam: mask full name, show initials |
| `coverage_mandate` | Mandatory coverage rules | Thailand: emergency always covered. Vietnam: maternity after 12 months. Hong Kong: mental health parity |

---

## Country Rules

| | Thailand | Vietnam | Hong Kong |
|---|---|---|---|
| **Documents** | Receipt (all), +discharge (IP) | Receipt + ID card (all), +hospital cert (IP) | Receipt (all), +discharge (IP), +referral (specialist) |
| **SLA** | 15d OP / 30d IP | 10d all types | 20d all types |
| **Waiting period** | 30d general / 120d pre-ex | 30d general / 365d pre-ex | 60d general / 180d pre-ex |
| **Data masking** | National ID → last 4 digits | Full name → initials | HKID → first letter + last digit |
| **Coverage mandate** | Emergency always covered | Maternity after 12 months | Mental health parity |

---

## Architecture

```
src/
├── types.ts          # CountryConfig, RuleDef, Claim, RuleResult, ValidationReport
├── engine.ts         # 5 rule handler functions + validateClaim() + diffCountries()
│                    # checkDocuments, checkSLA, checkWaitingPeriod, checkDataMasking, checkCoverageMandate
├── index.ts          # CLI — validate, rules, diff, test, demo
└── __tests__/
    └── engine.test.ts  # 17 tests — all rule types + versioning + edge cases

config/
├── thailand.json     # 5 rules
├── vietnam.json      # 5 rules
├── hongkong.json     # 5 rules
└── singapore.json    # Demo — 4th country added with zero code changes

test-data/
└── test-claims.json  # 15 claims — 5 per country, covering COMPLIANT, PARTIALLY_COMPLIANT, NON_COMPLIANT
```

---

## Key Features

### Rule Versioning

Every rule has `effective_date` and optional `expiry_date`. The engine only applies rules active on the claim's date:

```
claim_date = 2024-06-15
├── rule effective 2024-01-01 → ✅ applied
├── rule effective 2025-01-01 → ❌ skipped (not yet active)
└── rule expired 2024-03-01 → ❌ skipped (expired)
```

### Zero-Code Country Addition

Adding Singapore required only a JSON config file — no TypeScript changes:

```bash
pnpm run demo    # Creates config/singapore.json
```

### Cross-Country Diff

Compare regulations between any two countries:

```bash
pnpm run diff thailand vietnam
```

Output:
```
[document_requirement] DIFFER between Thailand and Vietnam
[sla_check] DIFFER between Thailand and Vietnam
[data_masking] DIFFER between Thailand and Vietnam
...
```

### 15 Test Claims

5 claims per country, exercising every rule type:
- **TH-001, VN-001, VN-002, HK-001, HK-002:** All rules pass → COMPLIANT
- **TH-003, TH-004, VN-003, HK-005:** Single rule fail → PARTIALLY_COMPLIANT
- **TH-002, TH-005, VN-004, VN-005, HK-003, HK-004:** Multiple rule fail → PARTIALLY_COMPLIANT
- **VN-003:** Coverage mandate fail → maternity denied (policy < 12 months)

---

## Running

```bash
pnpm install
pnpm run test       # 17 tests
pnpm run run        # Validate all 15 test claims

# CLI commands
pnpm tsx src/index.ts validate thailand    # Validate claims for Thailand
pnpm tsx src/index.ts rules               # Show all countries' rules
pnpm tsx src/index.ts diff thai vietnam   # Compare two countries
pnpm tsx src/index.ts demo                # Create 4th country config
```

---

## Key Design Decisions

**Rules as data, not code.** The 5 rule types cover the domain. Adding a new country means adding a JSON file, not writing new TypeScript. An operations team member could onboard a new country without engineering support.

**Each rule handler is a pure function.** `checkDocuments(claim, rule)` → `RuleResult`. Easy to test, easy to extend. Adding a new rule type means adding a new handler function and a case in the switch statement — no refactoring of existing rules.

**Regulatory diff for transparency.** The `diffCountries()` function makes it easy to see exactly how two countries differ. This is useful for product managers, compliance teams, and engineers onboarding new markets.
