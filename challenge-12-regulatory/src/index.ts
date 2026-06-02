import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CountryConfig, Claim } from "./types";
import { validateClaim, diffCountries } from "./engine";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_DIR = path.resolve(__dirname, "../config");
const TEST_DATA = path.resolve(__dirname, "../test-data/test-claims.json");

/** Maps user-friendly country names to config files. */
const COUNTRY_FILES: Record<string, string> = {
  thailand: "thailand.json",
  vietnam: "vietnam.json",
  hongkong: "hongkong.json",
  singapore: "singapore.json",
};

/**
 * Loads a country's regulatory rule configuration from JSON.
 *
 * @param name — country name (case-insensitive, supports "Hong Kong", "HK", etc.)
 * @returns parsed CountryConfig
 * @throws if country config file not found
 */
function loadConfig(name: string): CountryConfig {
  const normalized = name.toLowerCase().replace(/[\s-]/g, "");
  const key = Object.keys(COUNTRY_FILES).find(
    (k) => k === normalized || normalized.includes(k),
  );

  if (!key) {
    throw new Error(
      `Unknown country: ${name}. Available: ${Object.keys(COUNTRY_FILES).filter((k) => k !== "singapore").join(", ")}`,
    );
  }

  return JSON.parse(
    fs.readFileSync(path.resolve(CONFIG_DIR, COUNTRY_FILES[key]), "utf-8"),
  );
}

/** Pretty-prints a validation report to the console. */
function printReport(report: ReturnType<typeof validateClaim>): void {
  const icon =
    report.overall === "COMPLIANT" ? "✅"
    : report.overall === "NON_COMPLIANT" ? "❌"
    : "⚠️";

  console.log(
    `\n${icon} ${report.claim_id} — ${report.country} — ${report.overall} (${report.rules_passed}/${report.rules_applied})`,
  );

  for (const r of report.results) {
    const mark = r.passed ? "✓" : "✗";
    console.log(`  ${mark} [${r.rule_type}] ${r.explanation}`);
    if (r.remediation) console.log(`    → ${r.remediation}`);
  }
}

// ── CLI ──
const cmd = process.argv[2];

switch (cmd) {
  case "validate": {
    const country = process.argv[3];
    if (!country) { console.log("Usage: validate <thailand|vietnam|hongkong>"); break; }

    const config = loadConfig(country);
    const claims: Claim[] = JSON.parse(fs.readFileSync(TEST_DATA, "utf-8"));
    const filtered = claims.filter((c) => {
      const cn = c.country.toLowerCase().replace(/[\s-]/g, "");
      const tn = country.toLowerCase().replace(/[\s-]/g, "");
      return cn.includes(tn) || tn.includes(cn);
    });

    console.log(`\n═══ ${config.country} — v${config.version} — ${filtered.length} claims ═══`);
    filtered.forEach((c) => printReport(validateClaim(c, config)));
    break;
  }

  case "rules": {
    const country = process.argv[3];
    const configs = country ? [loadConfig(country)] : ["thailand", "vietnam", "hongkong"].map(loadConfig);
    for (const cfg of configs) {
      console.log(`\n═══ ${cfg.country} v${cfg.version} ═══`);
      cfg.rules.forEach((r) =>
        console.log(`  ${r.rule_id} [${r.rule_type}] ${r.description} (since ${r.effective_date})`),
      );
    }
    break;
  }

  case "diff": {
    const a = loadConfig(process.argv[3] || "thailand");
    const b = loadConfig(process.argv[4] || "vietnam");
    console.log(`\n═══ ${a.country} vs ${b.country} ═══`);
    diffCountries(a, b).forEach((d) => console.log(`  ${d}`));
    break;
  }

  case "test": {
    const claims: Claim[] = JSON.parse(fs.readFileSync(TEST_DATA, "utf-8"));
    let compliant = 0, partial = 0, non = 0;

    for (const claim of claims) {
      const config = loadConfig(claim.country);
      const report = validateClaim(claim, config);
      printReport(report);
      if (report.overall === "COMPLIANT") compliant++;
      else if (report.overall === "PARTIALLY_COMPLIANT") partial++;
      else non++;
    }

    console.log(
      `\n═══ Summary: ${compliant} COMPLIANT | ${partial} PARTIALLY | ${non} NON-COMPLIANT ═══`,
    );
    break;
  }

  case "demo": {
    const sg: CountryConfig = {
      country: "Singapore",
      version: "1.0.0",
      rules: [
        {
          rule_id: "SG-DOC-001", rule_type: "document_requirement",
          description: "Required documents by claim type",
          parameters: { "OUTPATIENT": ["medical_receipt", "gp_referral"], "INPATIENT": ["medical_receipt", "discharge_summary"] },
          effective_date: "2024-06-01",
        },
        {
          rule_id: "SG-SLA-001", rule_type: "sla_check",
          description: "Maximum processing time",
          parameters: { "OUTPATIENT": 7, "INPATIENT": 14 },
          effective_date: "2024-06-01",
        },
        {
          rule_id: "SG-WP-001", rule_type: "waiting_period",
          description: "Waiting period before coverage",
          parameters: { "general": 14, "pre_existing": 90 },
          effective_date: "2024-06-01",
        },
      ],
    };

    const outPath = path.resolve(CONFIG_DIR, "singapore.json");
    fs.writeFileSync(outPath, JSON.stringify(sg, null, 2));
    console.log(`✅ Added 4th country: ${outPath}`);
    console.log("No code changes required. Run: tsx src/index.ts rules singapore");
    break;
  }

  default: {
    console.log(`
╔══════════════════════════════════════════╗
║   Regulatory Rule Engine                ║
╠══════════════════════════════════════════╣
║  validate <country>   Validate claims   ║
║  rules [country]      Show rules        ║
║  diff <a> <b>         Compare countries ║
║  test                 Run all 15 claims ║
║  demo                 Add 4th country   ║
╚══════════════════════════════════════════╝
`);
  }
}
