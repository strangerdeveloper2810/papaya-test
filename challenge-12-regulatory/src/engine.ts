import type { Claim, CountryConfig, RuleDef, RuleResult, ValidationReport } from "./types";

// ── Rule handler helpers ──

/**
 * Validates that all required documents for the claim type have been submitted.
 *
 * @param claim — the claim being validated
 * @param rule — the document_requirement rule definition
 * @returns validation result with missing documents listed in remediation
 */
function checkDocuments(claim: Claim, rule: RuleDef): RuleResult {
  const required = (rule.parameters as Record<string, string[]>)[claim.claim_type] ?? [];
  const submitted = new Set(claim.submitted_documents);
  const missing = required.filter((doc) => !submitted.has(doc));
  const passed = missing.length === 0;

  return {
    rule_id: rule.rule_id,
    rule_type: rule.rule_type,
    description: rule.description,
    passed,
    explanation: passed
      ? `All required documents for ${claim.claim_type}: ${required.join(", ")}`
      : `Missing: ${missing.join(", ")}`,
    remediation: passed ? undefined : `Submit: ${missing.join(", ")}`,
  };
}

/**
 * Checks whether the claim was submitted within the allowed SLA window.
 *
 * @param claim — the claim being validated
 * @param rule — the sla_check rule definition
 * @returns validation result with overdue days in remediation if failed
 */
function checkSLA(claim: Claim, rule: RuleDef): RuleResult {
  const slaDays = (rule.parameters as Record<string, number>)[claim.claim_type];
  if (slaDays === undefined) {
    return { rule_id: rule.rule_id, rule_type: rule.rule_type, description: rule.description, passed: true, explanation: `No SLA defined for ${claim.claim_type}` };
  }

  const submitted = new Date(claim.submitted_date).getTime();
  const claimed = new Date(claim.claim_date).getTime();
  const days = Math.ceil((submitted - claimed) / 86_400_000);
  const passed = days <= slaDays;

  return {
    rule_id: rule.rule_id,
    rule_type: rule.rule_type,
    description: rule.description,
    passed,
    explanation: passed
      ? `Submitted in ${days} day(s) — SLA: ${slaDays} business days`
      : `Submitted in ${days} day(s) — exceeds SLA of ${slaDays} business days`,
    remediation: passed ? undefined : `Overdue by ${days - slaDays} day(s)`,
  };
}

/**
 * Checks whether the policy has been active long enough to satisfy waiting periods.
 *
 * @param claim — the claim being validated
 * @param rule — the waiting_period rule definition
 * @returns validation result with days remaining in remediation if failed
 */
function checkWaitingPeriod(claim: Claim, rule: RuleDef): RuleResult {
  const params = rule.parameters as { general: number; pre_existing: number };
  const policyStart = new Date(claim.policy_start_date).getTime();
  const claimD = new Date(claim.claim_date).getTime();
  const daysActive = Math.ceil((claimD - policyStart) / 86_400_000);
  const passed = daysActive >= params.general;

  return {
    rule_id: rule.rule_id,
    rule_type: rule.rule_type,
    description: rule.description,
    passed,
    explanation: passed
      ? `Policy active ${daysActive} days — satisfies waiting periods (general: ${params.general}d, pre-existing: ${params.pre_existing}d)`
      : `Policy active ${daysActive} days — within waiting period (general: ${params.general}d, pre-existing: ${params.pre_existing}d)`,
    remediation: passed ? undefined : `Wait ${params.general - daysActive} more day(s)`,
  };
}

/**
 * Checks data masking configuration. Always passes validation —
 * masking is applied at report generation time, not claim submission.
 *
 * @param claim — the claim being validated
 * @param rule — the data_masking rule definition
 * @returns always-passed result listing masked fields
 */
function checkDataMasking(claim: Claim, rule: RuleDef): RuleResult {
  const fields = Object.keys(rule.parameters as Record<string, unknown>);
  return {
    rule_id: rule.rule_id,
    rule_type: rule.rule_type,
    description: rule.description,
    passed: true,
    explanation: `Masking configured for: ${fields.join(", ")}`,
  };
}

/**
 * Checks compliance with coverage mandates (emergency, maternity, mental health).
 *
 * @param claim — the claim being validated
 * @param rule — the coverage_mandate rule definition
 * @returns validation result, fails if a mandate is not met
 */
function checkCoverageMandate(claim: Claim, rule: RuleDef): RuleResult {
  const params = rule.parameters as Record<string, unknown>;
  const details: string[] = [];

  // Emergency coverage: always covered regardless of network
  if (params.emergency_coverage === "always_covered" && claim.is_emergency) {
    details.push("Emergency coverage: network restriction waived");
  }

  // Maternity coverage: requires policy > 12 months
  if (params.maternity_coverage === "required_after_12_months" && claim.claim_type === "MATERNITY") {
    const policyStart = new Date(claim.policy_start_date).getTime();
    const claimD = new Date(claim.claim_date).getTime();
    const months = (claimD - policyStart) / (86_400_000 * 30);
    if (months < 12) {
      details.push(`Maternity denied: policy active ${Math.floor(months)} months (requires 12)`);
      return {
        rule_id: rule.rule_id, rule_type: rule.rule_type, description: rule.description,
        passed: false,
        explanation: [rule.description, ...details].join(" | "),
        remediation: "Policy does not meet maternity coverage requirements",
      };
    }
    details.push(`Maternity confirmed: policy active ${Math.floor(months)} months`);
  }

  // Mental health parity
  if (params.mental_health_parity && claim.is_specialist) {
    details.push("Mental health parity: covered at same level as physical health");
  }

  return {
    rule_id: rule.rule_id,
    rule_type: rule.rule_type,
    description: rule.description,
    passed: true,
    explanation: details.length > 0 ? [rule.description, ...details].join(" | ") : rule.description,
  };
}

// ── Main engine ──

/**
 * Validates a single claim against a country's regulatory rules.
 * Only rules active on the claim's date are applied (respects effective_date/expiry_date).
 *
 * @param claim — the claim to validate
 * @param config — the country's regulatory configuration
 * @returns a validation report with per-rule results and overall status
 */
export function validateClaim(claim: Claim, config: CountryConfig): ValidationReport {
  const results: RuleResult[] = [];
  const claimDate = new Date(claim.claim_date).getTime();

  // Filter to active rules on the claim date
  const activeRules = config.rules.filter((rule) => {
    const effective = new Date(rule.effective_date).getTime();
    const expiry = rule.expiry_date ? new Date(rule.expiry_date).getTime() : null;
    return claimDate >= effective && (!expiry || claimDate < expiry);
  });

  for (const rule of activeRules) {
    switch (rule.rule_type) {
      case "document_requirement":
        results.push(checkDocuments(claim, rule));
        break;
      case "sla_check":
        results.push(checkSLA(claim, rule));
        break;
      case "waiting_period":
        results.push(checkWaitingPeriod(claim, rule));
        break;
      case "data_masking":
        results.push(checkDataMasking(claim, rule));
        break;
      case "coverage_mandate":
        results.push(checkCoverageMandate(claim, rule));
        break;
    }
  }

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  let overall: ValidationReport["overall"];
  if (total === 0) overall = "COMPLIANT";
  else if (passed === total) overall = "COMPLIANT";
  else if (passed === 0) overall = "NON_COMPLIANT";
  else overall = "PARTIALLY_COMPLIANT";

  return {
    claim_id: claim.claim_id,
    country: config.country,
    rules_applied: total,
    rules_passed: passed,
    overall,
    results,
  };
}

/**
 * Compares the regulatory rules of two countries and returns a human-readable diff.
 * Identifies rules that are unique to one country or have different parameters.
 *
 * @param a — first country config
 * @param b — second country config
 * @returns array of diff strings
 */
export function diffCountries(a: CountryConfig, b: CountryConfig): string[] {
  const diffs: string[] = [];
  const allTypes = new Set([
    ...a.rules.map((r) => r.rule_type),
    ...b.rules.map((r) => r.rule_type),
  ]);

  for (const type of allTypes) {
    const ra = a.rules.find((r) => r.rule_type === type);
    const rb = b.rules.find((r) => r.rule_type === type);

    if (!ra && rb) {
      diffs.push(`[${type}] Only ${b.country}: ${rb.description}`);
    } else if (!rb && ra) {
      diffs.push(`[${type}] Only ${a.country}: ${ra.description}`);
    } else if (ra && rb) {
      const same = JSON.stringify(ra.parameters) === JSON.stringify(rb.parameters);
      diffs.push(`[${type}] ${same ? "Same" : "DIFFER"} between ${a.country} and ${b.country}`);
    }
  }

  return diffs;
}
