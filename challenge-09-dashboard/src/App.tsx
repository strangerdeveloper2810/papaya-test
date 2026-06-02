import { use, useMemo, useState } from "react";
import Papa from "papaparse";
import ChartContainer from "./charts/ChartContainer";
import Filters from "./components/Filters";
import KPICards from "./components/KPICards";
import PageTitle from "./components/PageTitle";
import ChartRow from "./components/ChartRow";
import DataTable from "./components/DataTable";
import DrillDownTable from "./components/DrillDownTable";
import type { Claim } from "./types";
import { CHART_COLORS, DEFAULT_FILTERS, CHART_HEIGHT, CHART_HEIGHT_TALL } from "./constants";
import {
  formatCurrency,
  formatPercent,
  computeApprovalRate,
  computeAvgProcessingDays,
  computeTotalApproved,
  computeAvgAmount,
  buildFilterPredicates,
  buildStatusData,
  buildTimeData,
  buildTopDiagnoses,
  buildTopDiagnosesCost,
  buildProcTimeHistogram,
  buildInsurerApprovalData,
  buildPieOption,
  buildLineOption,
  buildBarFreqOption,
  buildBarCostOption,
  buildHistogramOption,
  buildInsurerBarOption,
} from "./helpers";

const COLORS = CHART_COLORS as unknown as string[];

/** Fetches and parses claims CSV. Throws the promise so Suspense can catch it. */
const claimsPromise = fetch("/claims.csv")
  .then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  })
  .then((text) => {
    const parsed = Papa.parse<Claim>(text, { header: true, dynamicTyping: true, skipEmptyLines: true });
    return parsed.data.filter((c: Claim) => c.claim_id);
  });

export default function App() {
  // React 19 use() — suspends component until promise resolves
  const claims = use(claimsPromise);

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const predicates = buildFilterPredicates(filters);
    return claims.filter((c) => predicates.every((fn) => fn(c)));
  }, [claims, filters]);

  const kpis = useMemo(
    () => [
      { label: "Total Claims", value: filtered.length.toLocaleString() },
      { label: "Approval Rate", value: formatPercent(computeApprovalRate(filtered)) },
      { label: "Avg Processing (days)", value: computeAvgProcessingDays(filtered).toFixed(1) },
      { label: "Total Approved", value: formatCurrency(computeTotalApproved(filtered)) },
      { label: "Avg Claim Amount", value: formatCurrency(computeAvgAmount(filtered)) },
    ],
    [filtered],
  );

  const statusData = useMemo(() => buildStatusData(filtered, COLORS), [filtered]);
  const timeData = useMemo(() => buildTimeData(filtered), [filtered]);
  const topDiag = useMemo(() => buildTopDiagnoses(filtered), [filtered]);
  const topDiagCost = useMemo(() => buildTopDiagnosesCost(filtered), [filtered]);
  const procHist = useMemo(() => buildProcTimeHistogram(filtered), [filtered]);
  const insurerData = useMemo(() => buildInsurerApprovalData(filtered), [filtered]);

  const drillData = selectedDiagnosis
    ? filtered.filter((c) => c.diagnosis_icd10 === selectedDiagnosis)
    : [];

  const handleReset = () => {
    setFilters(DEFAULT_FILTERS);
    setSelectedDiagnosis(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <PageTitle>Claims Analytics Dashboard</PageTitle>

      <Filters claims={claims} filters={filters} onChange={setFilters} onReset={handleReset} />
      <KPICards items={kpis} />

      <ChartRow>
        <ChartContainer title="Claims by Status" option={buildPieOption(statusData)} />
        <ChartContainer title="Claims Over Time" option={buildLineOption(timeData)} />
      </ChartRow>

      <ChartRow>
        <ChartContainer
          title="Top 10 Diagnoses by Frequency (click to drill down)"
          height={CHART_HEIGHT_TALL}
          option={buildBarFreqOption(topDiag)}
          onClick={(p) => { if (p.name) setSelectedDiagnosis(p.name); }}
        />
        <ChartContainer
          title="Top 10 Diagnoses by Total Cost"
          height={CHART_HEIGHT_TALL}
          option={buildBarCostOption(topDiagCost)}
        />
      </ChartRow>

      <ChartRow>
        <ChartContainer title="Processing Time Distribution" height={CHART_HEIGHT} option={buildHistogramOption(procHist)} />
        <ChartContainer title="Approval Rate by Insurer" height={CHART_HEIGHT} option={buildInsurerBarOption(insurerData)} />
      </ChartRow>

      {selectedDiagnosis && (
        <DrillDownTable
          diagnosis={selectedDiagnosis}
          count={drillData.length}
          data={drillData}
          onClose={() => setSelectedDiagnosis(null)}
        />
      )}

      <DataTable data={filtered} />
    </div>
  );
}
