/**
 * Fraud data generator.
 * Produces exactly 2,000 claims with ~200 fraudulent (~10%) across 8 patterns.
 * Counts claims precisely — no trimming needed.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Claim } from "../types";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Constants ──
const N = 2_000;
const PER_PATTERN = 25; // 8 × 25 = 200 fraud
const AUTO_THRESHOLD = 50_000;
const CLUSTER_MIN = 47_500;

const DIAG = ["J06.9","I10","E11","K21.9","M54.5","F41.9","R51","L30.9","J45","K29.7","S93.4","H52.1","N39.0","A09","J18.9"];
const TYPES = ["OUTPATIENT","INPATIENT","DENTAL"] as const;

type Cat = "GEN" | "SPC" | "SUR" | "LAB" | "IMG" | "DEN";

const PROCS: Record<Cat, { codes: string[]; lo: number; hi: number }> = {
  GEN: { codes: ["99213","99214","99203"], lo: 500, hi: 4_000 },
  SPC: { codes: ["99244","99245"], lo: 1_500, hi: 10_000 },
  SUR: { codes: ["47562","49505","43239"], lo: 8_000, hi: 45_000 },
  LAB: { codes: ["85025","80053","84443"], lo: 200, hi: 2_000 },
  IMG: { codes: ["71045","74177","72148"], lo: 1_000, hi: 8_000 },
  DEN: { codes: ["D0120","D1110","D2751"], lo: 500, hi: 6_000 },
};

const SURGICAL = new Set(["47562","49505","43239"]);
const BUNDLES: [string[], string][] = [
  [["85025","84443"],"80053"], [["99213","71045"],"99204"],
  [["D0120","D1110"],"D0150"], [["99214","85025"],"99215"], [["43239","47562"],"43240"],
];
const FAKE_CODES = ["99999","88888","77777"];

const PROVIDERS = Array.from({ length: 50 }, (_, i) => ({ id: `P${String(i+1).padStart(3,"0")}`, n: `Provider ${i+1}` }));
const MEMBERS = Array.from({ length: 500 }, (_, i) => `M${String(i+1).padStart(4,"0")}`);

// ── Helpers ──
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const rn = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);
const ri = (lo: number, hi: number): number => Math.floor(rn(lo, hi + 1));
const rd = (): Date => new Date(+new Date("2024-01-01") + Math.random() * (+new Date("2024-12-31") - +new Date("2024-01-01")));
const fd = (d: Date): string => d.toISOString().slice(0, 10);
const isWeekend = (d: Date): boolean => [0, 6].includes(d.getDay());

let idCounter = 0;
const nextId = (): string => `CLM-${String(++idCounter).padStart(5, "0")}`;

/** Creates a single non-fraudulent claim. */
function makeNormal(): Claim {
  const ct = pick(TYPES);
  let cat: Cat;
  if (ct === "DENTAL") cat = "DEN";
  else if (ct === "INPATIENT") cat = pick(["SUR","SPC"]) as Cat;
  else cat = pick(["GEN","LAB","IMG"]) as Cat;

  const pr = PROCS[cat];
  const d = rd();
  const pv = pick(PROVIDERS);

  return {
    claim_id: nextId(),
    member_id: pick(MEMBERS),
    provider_id: pv.id,
    provider_name: pv.n,
    claim_date: fd(d),
    claim_type: ct,
    diagnosis_code: pick(DIAG),
    procedure_codes: [pick(pr.codes)],
    submitted_amount: +Math.max(100, rn(pr.lo, pr.hi)).toFixed(2),
    is_weekend: isWeekend(d),
  };
}

// ── Shared context for inter-claim fraud patterns ──
interface DupSpec { member: string; provider: string; providerName: string; date: string; diag: string }
interface RapidSpec { member: string; diag: string; date1: string; date2: string }
interface PhantomSpec { provider: { id: string; n: string }; date: string }

// ── Phantom billing: 5 provider-dates, each gets 31+ claims to exceed threshold ──
const PHANTOM_SPECS: PhantomSpec[] = [
  { provider: PROVIDERS[0], date: fd(rd()) },
  { provider: PROVIDERS[0], date: fd(rd()) },
  { provider: PROVIDERS[1], date: fd(rd()) },
  { provider: PROVIDERS[2], date: fd(rd()) },
  { provider: PROVIDERS[3], date: fd(rd()) },
];

/**
 * Generates exactly 2,000 claims with ~200 fraud claims.
 * Uses precise counting — no post-generation trimming.
 */
export function generateClaims(): Claim[] {
  idCounter = 0;
  const claims: Claim[] = [];
  let fraudCount = 0;
  let normalCount = 0;

  // Pre-build duplicate pairs (25 pairs = 50 claims, both marked fraud)
  const dupSpecs: DupSpec[] = [];
  for (let i = 0; i < PER_PATTERN; i++) {
    dupSpecs.push({
      member: pick(MEMBERS),
      provider: pick(PROVIDERS).id,
      providerName: pick(PROVIDERS).n,
      date: fd(rd()),
      diag: pick(DIAG),
    });
  }

  // Pre-build rapid re-submission pairs (25 pairs)
  const rapidSpecs: RapidSpec[] = [];
  for (let i = 0; i < PER_PATTERN; i++) {
    const d1 = rd();
    const d2 = new Date(+d1 + ri(1, 6) * 86_400_000);
    rapidSpecs.push({
      member: pick(MEMBERS),
      diag: pick(DIAG),
      date1: fd(d1),
      date2: fd(d2),
    });
  }

  // ── Pattern 1: Duplicate claims (25 pairs = 50 fraud claims) ──
  for (const spec of dupSpecs) {
    // First occurrence
    const c1 = makeNormal();
    c1.member_id = spec.member;
    c1.provider_id = spec.provider;
    c1.provider_name = spec.providerName;
    c1.claim_date = spec.date;
    c1.diagnosis_code = spec.diag;
    (c1 as Claim)._fraud = "duplicate";
    claims.push(c1);

    // Second occurrence — duplicate
    const c2 = makeNormal();
    c2.member_id = spec.member;
    c2.provider_id = spec.provider;
    c2.provider_name = spec.providerName;
    c2.claim_date = spec.date;
    c2.diagnosis_code = spec.diag;
    (c2 as Claim)._fraud = "duplicate";
    claims.push(c2);

    fraudCount += 2;
  }

  // ── Pattern 2: Rapid re-submission (25 pairs = 25 normal + 25 fraud) ──
  for (const spec of rapidSpecs) {
    // First claim (normal — legitimate submission)
    const c1 = makeNormal();
    c1.member_id = spec.member;
    c1.diagnosis_code = spec.diag;
    c1.claim_date = spec.date1;
    claims.push(c1);
    normalCount++;

    // Second claim (fraud — re-submitted within 7 days)
    const c2 = makeNormal();
    c2.member_id = spec.member;
    c2.diagnosis_code = spec.diag;
    c2.claim_date = spec.date2;
    (c2 as Claim)._fraud = "rapid_resubmission";
    claims.push(c2);
    fraudCount++;
  }

  // ── Patterns 3-8: 6 × 25 = 150 fraud claims ──
  for (let i = 0; i < PER_PATTERN; i++) {
    // Pattern 3: Upcoding
    const cat = pick(["GEN","SPC","SUR"]) as Cat;
    const pr = PROCS[cat];
    const uc = makeNormal();
    uc.procedure_codes = [pick(pr.codes)];
    uc.submitted_amount = +(pr.hi * 3 + rn(5_000, 20_000)).toFixed(2);
    (uc as Claim)._fraud = "upcoding";
    claims.push(uc);
    fraudCount++;

    // Pattern 4: Unbundling
    const bundle = pick(BUNDLES);
    const ub = makeNormal();
    ub.procedure_codes = [...bundle[0]];
    ub.submitted_amount = +(bundle[0].length * 2_500 + rn(500, 3_000)).toFixed(2);
    (ub as Claim)._fraud = "unbundling";
    claims.push(ub);
    fraudCount++;

    // Pattern 5: Phantom billing
    const ps = PHANTOM_SPECS[i % PHANTOM_SPECS.length];
    const pb = makeNormal();
    pb.provider_id = ps.provider.id;
    pb.provider_name = ps.provider.n;
    pb.claim_date = ps.date;
    (pb as Claim)._fraud = "phantom_billing";
    claims.push(pb);
    fraudCount++;

    // Pattern 6: Weekend surgical anomaly
    const sat = new Date("2024-01-06");
    sat.setDate(sat.getDate() + ri(0, 51) * 7);
    const wa = makeNormal();
    wa.claim_date = fd(sat);
    wa.is_weekend = true;
    wa.claim_type = "INPATIENT";
    wa.procedure_codes = [pick([...SURGICAL])];
    wa.submitted_amount = +rn(15_000, 50_000).toFixed(2);
    wa.provider_id = PROVIDERS[ri(40, 49)].id;
    wa.provider_name = PROVIDERS[ri(40, 49)].n;
    (wa as Claim)._fraud = "weekend_anomaly";
    claims.push(wa);
    fraudCount++;

    // Pattern 7: Diagnosis-procedure mismatch
    const dm = makeNormal();
    dm.procedure_codes = [pick(FAKE_CODES)];
    (dm as Claim)._fraud = "diagnosis_mismatch";
    claims.push(dm);
    fraudCount++;

    // Pattern 8: Amount clustering
    const ac = makeNormal();
    ac.submitted_amount = +rn(CLUSTER_MIN, AUTO_THRESHOLD - 1).toFixed(2);
    (ac as Claim)._fraud = "amount_clustering";
    claims.push(ac);
    fraudCount++;
  }

  // ── Phantom billing bulk: 30 extra claims per provider-date ──
  for (const spec of PHANTOM_SPECS) {
    for (let j = 0; j < 30; j++) {
      const c = makeNormal();
      c.provider_id = spec.provider.id;
      c.provider_name = spec.provider.n;
      c.claim_date = spec.date;
      claims.push(c);
      normalCount += 1;
    }
  }

  // ── Fill remaining slots with normal claims ──
  const remaining = N - claims.length;
  for (let i = 0; i < remaining; i++) {
    claims.push(makeNormal());
    normalCount++;
  }

  console.log(`Total: ${claims.length} | Fraud: ${fraudCount} | Normal: ${normalCount}`);

  return claims;
}

// ── Run directly ──
const claims = generateClaims();
const fc = claims.filter((c) => c._fraud).length;
const dist: Record<string, number> = {};
claims.forEach((c) => { if (c._fraud) dist[c._fraud] = (dist[c._fraud] ?? 0) + 1; });
console.log("Distribution:", dist);

// Verify phantom: any provider-date >30?
const pdc = new Map<string, number>();
claims.forEach((c) => { const k = `${c.provider_id}|${c.claim_date}`; pdc.set(k, (pdc.get(k) ?? 0) + 1); });
console.log(`Provider-dates >30: ${[...pdc.values()].filter((v) => v > 30).length}`);

// Verify duplicates: how many share same key?
const seen = new Map<string, number>();
claims.forEach((c) => {
  const k = `${c.member_id}|${c.provider_id}|${c.claim_date}|${c.diagnosis_code}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
});
console.log(`Keys with >1 claim: ${[...seen.values()].filter((v) => v > 1).length}`);

const outDir = path.resolve(__dirname, "../../output");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.resolve(outDir, "claims.json"), JSON.stringify(claims, null, 2));
console.log("→ output/claims.json");
