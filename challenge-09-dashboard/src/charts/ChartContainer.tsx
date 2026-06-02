import { useRef } from "react";
import { useECharts } from "./useECharts";
import type { EChartsCoreOption } from "echarts/core";
import { CHART_HEIGHT } from "../constants";
import Card from "../components/Card";

interface IChartContainerProps {
  title: string;
  height?: number;
  option: EChartsCoreOption | null;
  onClick?: (params: { name?: string; value?: unknown }) => void;
}

/** Generic chart wrapper — renders a titled card with an ECharts instance. */
export default function ChartContainer({ title, height = CHART_HEIGHT, option, onClick }: IChartContainerProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  useECharts(chartRef, option, onClick ? { click: onClick } : undefined);

  return (
    <Card>
      <h3 className="text-sm font-semibold mb-3">{title}</h3>
      <div ref={chartRef} style={{ height }} />
    </Card>
  );
}
