/**
 * Generates 5,000 synthetic insurance claims for the Claims Analytics Dashboard.
 * Run: npx tsx scripts/generate-data.ts
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT = path.resolve(__dirname, "../public/claims.csv");
const COUNT = 5_000;

const STATUSES = ["APPROVED", "REJECTED", "PENDING", "IN_REVIEW"] as const;
const CLAIM_TYPES = ["OUTPATIENT", "INPATIENT", "DENTAL", "MATERNITY"] as const;
const COUNTRIES = ["Thailand", "Vietnam", "Hong Kong"] as const;
const ASSESSORS = ["Somchai W.", "Linh Nguyen", "Ken Wong", "Priya Patel", "Akira Tanaka"];
const INSURERS = ["ThaiHealth Insurance", "BaoViet Insurance", "HK Premier Health"];

const ICD10_CODES = [
  { code: "J06.9", desc: "Acute upper respiratory infection" },
  { code: "I10", desc: "Essential hypertension" },
  { code: "E11", desc: "Type 2 diabetes mellitus" },
  { code: "K21.9", desc: "Gastro-esophageal reflux disease" },
  { code: "M54.5", desc: "Low back pain" },
  { code: "F41.9", desc: "Anxiety disorder" },
  { code: "R51", desc: "Headache" },
  { code: "L30.9", desc: "Dermatitis" },
  { code: "J45", desc: "Asthma" },
  { code: "K29.7", desc: "Gastritis" },
  { code: "O80", desc: "Normal delivery" },
  { code: "K02.9", desc: "Dental caries" },
  { code: "S93.4", desc: "Sprained ankle" },
  { code: "H52.1", desc: "Myopia" },
  { code: "N39.0", desc: "Urinary tract infection" },
  { code: "A09", desc: "Gastroenteritis" },
  { code: "J18.9", desc: "Pneumonia" },
  { code: "E78.5", desc: "Dyslipidemia" },
  { code: "I25.1", desc: "Coronary artery disease" },
  { code: "M17.9", desc: "Osteoarthritis of knee" },
];

const VIETNAMESE_NAMES = [
  "Nguyen Van Minh", "Tran Thi Lan", "Le Hoang Anh", "Pham Quoc Bao",
  "Hoang Ngoc Diep", "Nguyen Thanh Tung", "Do Thi Ha", "Bui Van Khoa",
  "Truong Thi Mai", "Ly Van Phuc", "Dang Minh Quan", "Vo Ngoc Tram",
  "Huynh Tuan Anh", "Ngo Thi Ngoc", "Phan Van Thai",
];

const THAI_NAMES = [
  "Somchai Prasert", "Narongchai Somsri", "Pranee Wattana", "Kriangkrai Boonmee",
  "Siriporn Suwan", "Chaiwat Rattana", "Malee Thongdee", "Anong Srisai",
];

const HK_NAMES = [
  "Chan Tai Man", "Wong Siu Ming", "Lee Ka Yan", "Cheung Wai Lam",
  "Ng Hiu Tung", "Lam Chi Ho", "Ho Ka Yee", "Lau Chun Kit",
];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number): number {
  return +(Math.random() * (max - min) + min).toFixed(2);
}

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

function getMemberInfo(idx: number): { name: string; country: string; insurer: string } {
  // Distribute countries: ~40% Thailand, ~35% Vietnam, ~25% Hong Kong
  const r = Math.random();
  if (r < 0.40) return { name: pick(THAI_NAMES), country: "Thailand", insurer: "ThaiHealth Insurance" };
  if (r < 0.75) return { name: pick(VIETNAMESE_NAMES), country: "Vietnam", insurer: "BaoViet Insurance" };
  return { name: pick(HK_NAMES), country: "Hong Kong", insurer: "HK Premier Health" };
}

// --- MAIN ---

const rows: string[] = [];
rows.push("claim_id,policy_id,member_name,claim_type,diagnosis_icd10,submitted_amount,approved_amount,status,submitted_date,processed_date,assessor,insurer,country");

for (let i = 0; i < COUNT; i++) {
  const claimId = `CLM-${String(i + 1).padStart(5, "0")}`;
  const policyId = `POL-${String(randInt(1, 5000)).padStart(5, "0")}`;
  const member = getMemberInfo(i);
  const claimType = pick(CLAIM_TYPES);
  const diagnosis = pick(ICD10_CODES);
  const status = pick(STATUSES);

  // Amount distribution: skewed toward small claims
  let submittedAmount: number;
  if (claimType === "INPATIENT") submittedAmount = randFloat(10000, 2_000_000);
  else if (claimType === "MATERNITY") submittedAmount = randFloat(5000, 500_000);
  else if (claimType === "DENTAL") submittedAmount = randFloat(500, 50_000);
  else submittedAmount = randFloat(500, 50_000);

  // Approved amount: 0 if REJECTED, otherwise ~85-100% of submitted
  let approvedAmount = 0;
  if (status === "APPROVED") approvedAmount = +(submittedAmount * (0.85 + Math.random() * 0.15)).toFixed(2);
  else if (status === "IN_REVIEW" || status === "PENDING") approvedAmount = 0;

  // Dates
  const submittedDate = randomDate(new Date("2025-01-01"), new Date("2026-06-01"));
  const processedDate =
    status === "PENDING"
      ? ""
      : formatDate(new Date(submittedDate.getTime() + randInt(1, 30) * 86400000));

  const assessor = status === "PENDING" ? "" : pick(ASSESSORS);

  rows.push(
    `${claimId},${policyId},${member.name},${claimType},${diagnosis.code},${submittedAmount},${approvedAmount},${status},${formatDate(submittedDate)},${processedDate},${assessor},${member.insurer},${member.country}`,
  );
}

fs.writeFileSync(OUTPUT, rows.join("\n"), "utf-8");
console.log(`✅ Generated ${COUNT} claims → ${OUTPUT}`);
