import type { Filters } from "../types";

export const DEFAULT_FILTERS: Filters = {
  dateFrom: "2025-01-01",
  dateTo: "2026-06-01",
  claimType: "",
  insurer: "",
  country: "",
  status: "",
};

export const CLAIM_STATUSES = [
  "APPROVED",
  "REJECTED",
  "PENDING",
  "IN_REVIEW",
] as const;

export const FILTER_FIELDS: {
  fKey: keyof Filters;
  cKey: "claim_type" | "insurer" | "country";
  label: string;
}[] = [
  { fKey: "claimType", cKey: "claim_type", label: "Claim Type" },
  { fKey: "insurer", cKey: "insurer", label: "Insurer" },
  { fKey: "country", cKey: "country", label: "Country" },
];
