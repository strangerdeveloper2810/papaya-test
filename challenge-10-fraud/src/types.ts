// ── Core domain types ──

export interface Claim {
  claim_id: string;
  member_id: string;
  provider_id: string;
  provider_name: string;
  claim_date: string;
  claim_type: "OUTPATIENT" | "INPATIENT" | "DENTAL";
  diagnosis_code: string;
  procedure_codes: string[];
  submitted_amount: number;
  is_weekend: boolean;
  /** Ground-truth fraud label — embedded during generation. */
  _fraud?: string;
}

export interface FraudFlag {
  rule: string;
  severity: number;
  evidence: string;
}

export interface ScoredClaim {
  claim_id: string;
  risk_score: number;
  flags: FraudFlag[];
  is_fraudulent: boolean;
}

export interface RuleResult {
  triggered: boolean;
  evidence: string | null;
}

/** Pre-computed shared context for all rules. */
export interface RuleContext {
  /** Count of claims per provider per date: provider_id → date → count */
  providerDailyCounts: Map<string, Map<string, number>>;
  /** Weekend rate per provider: provider_id → ratio (0-1) */
  providerWeekendRates: Map<string, number>;
}

export interface Rule {
  name: string;
  severity: number;
  detect(claim: Claim, allClaims: Claim[], ctx: RuleContext): RuleResult;
}

export interface MetricsReport {
  totalClaims: number;
  actualFraud: number;
  detectedFraud: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  falsePositiveRate: number;
  threshold: number;
}
