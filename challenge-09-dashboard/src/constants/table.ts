/** Rows shown per page in the data table */
export const ROWS_PER_PAGE = 20;

/** Max rows shown in drill-down table before truncation */
export const DRILL_DOWN_MAX_ROWS = 100;

/** Columns displayed in the main data table */
export const TABLE_COLUMNS = [
  "claim_id",
  "member_name",
  "claim_type",
  "diagnosis_icd10",
  "submitted_amount",
  "approved_amount",
  "status",
  "submitted_date",
  "processed_date",
  "insurer",
  "country",
] as const;

/** Columns displayed in the drill-down table */
export const DRILL_DOWN_COLUMNS = [
  "claim_id",
  "member_name",
  "claim_type",
  "submitted_amount",
  "status",
  "submitted_date",
  "insurer",
] as const;

/** Status → Tailwind badge class mapping */
export const STATUS_BADGE: Record<string, string> = {
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  PENDING: "bg-gray-100 text-gray-600",
  IN_REVIEW: "bg-yellow-100 text-yellow-700",
};
