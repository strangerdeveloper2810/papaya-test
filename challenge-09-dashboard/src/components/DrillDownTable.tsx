import type { Claim } from "../types";
import { DRILL_DOWN_COLUMNS, DRILL_DOWN_MAX_ROWS } from "../constants";
import { formatCurrency } from "../helpers";
import Card from "./Card";

interface IDrillDownTableProps {
  diagnosis: string;
  count: number;
  data: Claim[];
  onClose: () => void;
}

/** Table showing all claims matching a selected diagnosis (drill-down). */
export default function DrillDownTable({ diagnosis, count, data, onClose }: IDrillDownTableProps) {
  return (
    <Card className="mb-6">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-sm font-semibold">
          Claims for Diagnosis: {diagnosis} ({count})
        </h3>
        <button onClick={onClose} className="text-sm text-blue-600 hover:underline">
          Close
        </button>
      </div>

      <div className="overflow-x-auto max-h-64">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              {DRILL_DOWN_COLUMNS.map((k) => (
                <th key={k} className="px-3 py-2 text-left">
                  {k.replace(/_/g, " ")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.slice(0, DRILL_DOWN_MAX_ROWS).map((c) => (
              <tr key={c.claim_id} className="border-t hover:bg-gray-50">
                <td className="px-3 py-1.5">{c.claim_id}</td>
                <td className="px-3 py-1.5">{c.member_name}</td>
                <td className="px-3 py-1.5">{c.claim_type}</td>
                <td className="px-3 py-1.5">{formatCurrency(c.submitted_amount)}</td>
                <td className="px-3 py-1.5">{c.status}</td>
                <td className="px-3 py-1.5">{c.submitted_date}</td>
                <td className="px-3 py-1.5">{c.insurer}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
