import { useMemo, useState } from "react";
import Papa from "papaparse";
import type { Claim } from "../types";
import { ROWS_PER_PAGE, TABLE_COLUMNS, STATUS_BADGE } from "../constants";
import { formatCurrency } from "../helpers";
import { useDebounce } from "../hooks/useDebounce";
import Card from "./Card";

interface IDataTableProps {
  data: Claim[];
}

/** Fields searchable via the text input. */
const SEARCH_FIELDS: (keyof Claim)[] = [
  "claim_id",
  "member_name",
  "claim_type",
  "diagnosis_icd10",
  "insurer",
];

/** Sortable, paginated data table with search and CSV export. */
export default function DataTable({ data }: IDataTableProps) {
  const [sortKey, setSortKey] = useState<keyof Claim>("submitted_date");
  const [asc, setAsc] = useState(false);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const handleSort = (key: keyof Claim) => {
    if (key === sortKey) setAsc(!asc);
    else { setSortKey(key); setAsc(true); }
    setPage(0);
  };

  const filtered = useMemo(() => {
    if (!debouncedSearch.trim()) return data;
    const q = debouncedSearch.toLowerCase().trim();

    /** Check if query looks like a claim ID fragment (digits only, or CLM- prefix). */
    const idFragment = q.replace(/^clm[-]?/i, "");

    return data.filter((c) =>
      SEARCH_FIELDS.some((field) => {
        const val = String(c[field]).toLowerCase();

        // For claim_id: also match against the numeric part (CLM-00435 → "00435")
        if (field === "claim_id") {
          const numericPart = val.replace(/^clm[-]?/i, "");
          return numericPart.includes(idFragment) || val.includes(q);
        }

        return val.includes(q);
      }),
    );
  }, [data, debouncedSearch]);

  const sorted = useMemo(() => {
    const d = [...filtered];
    d.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      if (typeof va === "number" && typeof vb === "number") return asc ? va - vb : vb - va;
      return asc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
    return d;
  }, [filtered, sortKey, asc]);

  const paged = useMemo(
    () => sorted.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE),
    [sorted, page],
  );

  const totalPages = Math.ceil(sorted.length / ROWS_PER_PAGE);

  const exportCSV = () => {
    const csv = Papa.unparse(sorted);
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "claims_export.csv";
    a.click();
  };

  return (
    <Card>
      <div className="flex justify-between items-center mb-3 gap-4">
        <h3 className="text-sm font-semibold whitespace-nowrap">
          Claims Data ({filtered.length.toLocaleString()} rows)
        </h3>
        <input
          type="text"
          placeholder="Search by ID, name, type, diagnosis, insurer..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          className="flex-1 max-w-xs border rounded px-3 py-1.5 text-sm"
        />
        <button
          onClick={exportCSV}
          className="px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 whitespace-nowrap"
        >
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto" style={{ minHeight: 400 }}>
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-gray-400 text-sm">
            No results found for "{search}"
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-gray-50">
              <tr>
                {TABLE_COLUMNS.map((k) => (
                  <th
                    key={k}
                    onClick={() => handleSort(k)}
                    className="px-2 py-2 text-left cursor-pointer hover:bg-gray-200 select-none whitespace-nowrap"
                  >
                    {k.replace(/_/g, " ")} {sortKey === k ? (asc ? "▲" : "▼") : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paged.map((c) => (
                <tr key={c.claim_id} className="border-t hover:bg-gray-50">
                  <td className="px-2 py-1.5">{c.claim_id}</td>
                  <td className="px-2 py-1.5">{c.member_name}</td>
                  <td className="px-2 py-1.5">{c.claim_type}</td>
                  <td className="px-2 py-1.5">{c.diagnosis_icd10}</td>
                  <td className="px-2 py-1.5">{formatCurrency(c.submitted_amount)}</td>
                  <td className="px-2 py-1.5">{formatCurrency(c.approved_amount)}</td>
                  <td className="px-2 py-1.5">
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[c.status] ?? ""}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-2 py-1.5">{c.submitted_date}</td>
                  <td className="px-2 py-1.5">{c.processed_date || "-"}</td>
                  <td className="px-2 py-1.5">{c.insurer}</td>
                  <td className="px-2 py-1.5">{c.country}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {filtered.length > 0 && (
        <div className="flex justify-between items-center mt-3 text-sm">
          <span>
            Page {page + 1} of {totalPages || 1}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="px-3 py-1 border rounded disabled:opacity-30"
            >
              Prev
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
              disabled={page >= totalPages - 1}
              className="px-3 py-1 border rounded disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
