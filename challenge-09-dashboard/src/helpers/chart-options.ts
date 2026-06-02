import type { EChartsCoreOption } from "echarts/core";
import { CHART_COLORS } from "../constants";
import {
  PIE_RADIUS,
  PIE_CENTER,
  GRID_STANDARD,
  GRID_LINE,
  GRID_COMPACT,
  GRID_INSURER,
  BAR_MAX_WIDTH,
  BAR_MAX_WIDTH_INSURER,
  LINE_AREA_COLOR,
} from "../constants/charts";
import { formatCurrency, formatCompactCurrency } from "./format";

const C = CHART_COLORS as unknown as string[];

/**
 * Builds donut chart option for claims by status distribution.
 *
 * @param data — array of { name, value, itemStyle } from buildStatusData()
 * @returns ECharts option object with donut series, tooltip, and legend
 */
export const buildPieOption = (
  data: { name: string; value: number; itemStyle: { color: string } }[],
): EChartsCoreOption => ({
  tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
  legend: { bottom: 0 },
  series: [{
    type: "pie", radius: PIE_RADIUS, center: PIE_CENTER,
    label: { formatter: "{b}\n{c}" },
    data,
  }],
});

/**
 * Builds line chart option for claims over time (monthly aggregation).
 *
 * @param data — sorted [month, count] tuples from buildTimeData()
 * @returns ECharts option object with smooth line, area fill, and rotated axis labels
 */
export const buildLineOption = (
  data: [string, number][],
): EChartsCoreOption => ({
  tooltip: { trigger: "axis" },
  grid: GRID_LINE,
  xAxis: {
    type: "category",
    data: data.map((d) => d[0]),
    axisLabel: { rotate: 45, fontSize: 10 },
  },
  yAxis: { type: "value", minInterval: 1 },
  series: [{
    type: "line",
    data: data.map((d) => d[1]),
    smooth: true,
    lineStyle: { color: C[0], width: 2 },
    itemStyle: { color: C[0] },
    areaStyle: { color: LINE_AREA_COLOR },
  }],
});

/**
 * Builds horizontal bar chart option for top diagnoses by frequency.
 * Supports click interaction for drill-down via ChartContainer onClick.
 *
 * @param data — sorted [code, count] tuples (descending) from buildTopDiagnoses()
 * @returns ECharts option object with horizontal bars and pointer cursor
 */
export const buildBarFreqOption = (
  data: [string, number][],
): EChartsCoreOption => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
  grid: GRID_STANDARD,
  xAxis: { type: "value", minInterval: 1 },
  yAxis: {
    type: "category",
    data: data.map((d) => d[0]).reverse(),
    axisLabel: { fontSize: 11 },
  },
  series: [{
    type: "bar",
    data: data.map((d) => ({ value: d[1], itemStyle: { color: C[0] } })).reverse(),
    cursor: "pointer" as const,
  }],
});

/**
 * Builds horizontal bar chart option for top diagnoses by total cost.
 *
 * @param data — sorted [code, cost] tuples (descending) from buildTopDiagnosesCost()
 * @returns ECharts option object with currency-formatted axis and tooltip
 */
export const buildBarCostOption = (
  data: [string, number][],
): EChartsCoreOption => ({
  tooltip: {
    trigger: "axis",
    axisPointer: { type: "shadow" },
    formatter: (p: { value: number }[]) => formatCurrency(p[0]?.value ?? 0),
  },
  grid: GRID_STANDARD,
  xAxis: {
    type: "value",
    axisLabel: { formatter: (v: number) => formatCompactCurrency(v) },
  },
  yAxis: {
    type: "category",
    data: data.map((d) => d[0]).reverse(),
    axisLabel: { fontSize: 11 },
  },
  series: [{
    type: "bar",
    data: data.map((d) => d[1]).reverse(),
    itemStyle: { color: C[1] },
  }],
});

/**
 * Builds histogram chart option for processing time distribution.
 *
 * @param data — array of { range, count } from buildProcTimeHistogram()
 * @returns ECharts option object with vertical bars and fixed bar width
 */
export const buildHistogramOption = (
  data: { range: string; count: number }[],
): EChartsCoreOption => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
  grid: GRID_COMPACT,
  xAxis: { type: "category", data: data.map((d) => d.range) },
  yAxis: { type: "value", minInterval: 1 },
  series: [{
    type: "bar",
    data: data.map((d) => d.count),
    itemStyle: { color: C[3] },
    barMaxWidth: BAR_MAX_WIDTH,
  }],
});

/**
 * Builds grouped bar chart option for approval rate by insurer.
 *
 * @param data — array of { insurer, rate } from buildInsurerApprovalData()
 * @returns ECharts option object with percentage axis and value labels on bars
 */
export const buildInsurerBarOption = (
  data: { insurer: string; rate: number }[],
): EChartsCoreOption => ({
  tooltip: {
    trigger: "axis",
    axisPointer: { type: "shadow" },
    formatter: (p: { value: number }[]) => `${p[0]?.value}%`,
  },
  grid: GRID_INSURER,
  xAxis: {
    type: "category",
    data: data.map((d) => d.insurer),
    axisLabel: { rotate: 30, fontSize: 10, interval: 0 },
  },
  yAxis: { type: "value", max: 100, axisLabel: { formatter: "{value}%" } },
  series: [{
    type: "bar",
    data: data.map((d) => d.rate),
    itemStyle: { color: C[4] },
    barMaxWidth: BAR_MAX_WIDTH_INSURER,
    label: { show: true, position: "top", formatter: "{c}%" },
  }],
});
