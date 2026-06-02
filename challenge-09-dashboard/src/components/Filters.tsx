import type { Claim, Filters } from "../types";
import { FILTER_FIELDS, CLAIM_STATUSES } from "../constants";
import Card from "./Card";

interface IFiltersProps {
  claims: Claim[];
  filters: Filters;
  onChange: (f: Filters) => void;
  onReset: () => void;
}

/** Global filter bar — all filters apply to KPIs and charts simultaneously. */
export default function Filters({ claims, filters, onChange, onReset }: IFiltersProps) {
  const unique = (key: "claim_type" | "insurer" | "country") =>
    [...new Set(claims.map((c) => c[key] as string))].sort();

  const inputClass =
    "border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white min-w-35 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2220%22%20height%3D%2220%22%20fill%3D%22none%22%20stroke%3D%22%236b7280%22%20stroke-width%3D%221.5%22%3E%3Cpath%20d%3D%22m6%208%204%204%204-4%22%2F%3E%3C%2Fsvg%3E')] bg-[length:20px] bg-[right_4px_center] bg-no-repeat pr-8";

  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-end gap-3">
        {FILTER_FIELDS.map(({ fKey, cKey, label }) => (
          <select
            key={fKey}
            value={filters[fKey]}
            onChange={(e) => onChange({ ...filters, [fKey]: e.target.value })}
            className={inputClass}
          >
            <option value="">All {label}s</option>
            {unique(cKey).map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        ))}

        <select
          value={filters.status}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
          className={inputClass}
        >
          <option value="">All Statuses</option>
          {CLAIM_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white min-w-35 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow"
        />

        <span className="text-gray-400 text-sm py-2">–</span>

        <input
          type="date"
          value={filters.dateTo}
          onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white min-w-35 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow"
        />

        <button
          onClick={onReset}
          className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Reset
        </button>
      </div>
    </Card>
  );
}
