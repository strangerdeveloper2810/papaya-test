// ── Core types for regulatory rule engine ──

export interface CountryConfig {
  country: string;
  version: string;
  rules: RuleDef[];
}

export interface RuleDef {
  rule_id: string;
  rule_type: RuleType;
  description: string;
  parameters: Record<string, unknown>;
  /** Rule takes effect on this date (ISO YYYY-MM-DD). */
  effective_date: string;
  /** Optional expiry. Rule is inactive after this date. */
  expiry_date?: string;
}

export type RuleType =
  | "document_requirement"
  | "sla_check"
  | "waiting_period"
  | "data_masking"
  | "coverage_mandate";

export interface Claim {
  claim_id: string;
  country: string;
  claim_type: string;
  submitted_documents: string[];
  policy_start_date: string;
  claim_date: string;
  submitted_date: string;
  claim_amount: number;
  is_emergency: boolean;
  is_specialist: boolean;
  member_name?: string;
  national_id?: string;
  hkid?: string;
}

export interface RuleResult {
  rule_id: string;
  rule_type: string;
  description: string;
  passed: boolean;
  explanation: string;
  remediation?: string;
}

export interface ValidationReport {
  claim_id: string;
  country: string;
  rules_applied: number;
  rules_passed: number;
  overall: "COMPLIANT" | "NON_COMPLIANT" | "PARTIALLY_COMPLIANT";
  results: RuleResult[];
}
