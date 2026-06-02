import type { Claim, Rule, RuleResult } from "../types";

/**
 * Known procedure bundles that should be billed as a single code
 * rather than individual components.
 */
const BUNDLES: ReadonlyArray<readonly [readonly string[], string]> = [
  [["85025", "84443"], "80053"],
  [["99213", "71045"], "99204"],
  [["D0120", "D1110"], "D0150"],
  [["99214", "85025"], "99215"],
  [["43239", "47562"], "43240"],
] as const;

/**
 * Detects when multiple procedure components are billed individually
 * instead of as a single bundled code — inflates total reimbursement.
 */
export const unbundlingRule: Rule = {
  name: "Unbundling",
  severity: 3,

  detect(claim): RuleResult {
    const codes = new Set(claim.procedure_codes);

    for (const [components, bundled] of BUNDLES) {
      const matched = components.filter((c) => codes.has(c));
      if (matched.length >= 2) {
        return {
          triggered: true,
          evidence: `Procedures ${matched.join(" + ")} should be billed as single bundled code ${bundled}`,
        };
      }
    }

    return { triggered: false, evidence: null };
  },
};
